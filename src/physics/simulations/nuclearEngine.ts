import { CONST } from '../constants';
import { buildLabStand } from './apparatusParts';
import type {
  ExperimentRuntime,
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

/** 4.1 Atommodelle & Linienspektren (Wasserstoff E_n = -13.6 eV / n², Balmer-Serie) */
export function createBohrSpectrumRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params) {
      const nStart = Math.max(1, Math.min(6, Math.round(num(params, 'nUpper', 3))));
      const nEnd = Math.max(1, Math.min(6, Math.round(num(params, 'nLower', 2))));
      const modeSpec = str(params, 'transitionMode', 'emission') as 'emission' | 'absorption';

      const validTransition = modeSpec === 'emission' ? nStart > nEnd : nStart < nEnd;
      const nHigh = Math.max(nStart, nEnd);
      const nLow = Math.min(nStart, nEnd);
      const eStart = CONST.E1_H_eV / (nStart * nStart);
      const eEnd = CONST.E1_H_eV / (nEnd * nEnd);
      const deltaEEv = validTransition ? Math.abs(eStart - eEnd) : 0;
      const freqHz = validTransition ? (deltaEEv * CONST.e) / CONST.h : 0;
      const lambdaNm = validTransition && freqHz > 0 ? (CONST.c / freqHz) * 1e9 : 0;
      const seriesName = !validTransition
        ? 'kein Übergang'
        : nLow === 1
          ? 'Lyman (UV)'
          : nLow === 2
            ? 'Balmer (sichtbar)'
            : 'Paschen (IR)';

      const bodies: SceneBody3D[] = [
        // Central atomic pedestal + glowing hydrogen nucleus (proton)
        { id: 'h-base', kind: 'cylinder', position: [0, 0.08, 0], scale: [3.4, 0.16, 3.4], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'h-nucleus', kind: 'sphere', position: [0, 1.6, 0], scale: [0.24, 0.24, 0.24], material: 'glow:positive', layer: 'apparatus' },
        // Laboratory Hydrogen gas discharge tube + glass prism + Balmer spectrometer screen on rear optical rail!
        { id: 'spec-rail', kind: 'box', position: [0, 0.1, -3.55], scale: [7.6, 0.18, 0.85], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'spec-lamp-b', kind: 'cylinder', position: [-2.8, 0.45, -3.55], scale: [0.26, 0.56, 0.26], material: 'brass', layer: 'apparatus' },
        { id: 'spec-lamp-t', kind: 'cylinder', position: [-2.8, 1.48, -3.55], scale: [0.16, 1.5, 0.16], material: 'labGlass', layer: 'housing' },
        { id: 'spec-lamp-glow', kind: 'cylinder', position: [-2.8, 1.48, -3.55], scale: [0.08, 1.32, 0.08], material: 'glow:electric', spectralNm: validTransition ? lambdaNm : 550, layer: 'apparatus' },
        { id: 'spec-slit', kind: 'box', position: [-1.1, 1.48, -3.55], scale: [0.08, 1.15, 0.6], material: 'darkSteel', layer: 'apparatus' },
        { id: 'spec-prism', kind: 'cone', position: [0.6, 1.48, -3.55], rotation: [0, Math.PI / 6, 0], scale: [0.52, 0.95, 0.52], material: 'dielectricGlass', layer: 'housing' },
        { id: 'spec-screen', kind: 'box', position: [2.8, 1.48, -3.55], scale: [0.1, 1.3, 1.8], material: 'matteObsidian', layer: 'measuring' },
        { id: 'spec-line-halpha', kind: 'box', position: [2.72, 1.48, -4.08], scale: [0.04, 1.0, 0.06], material: 'glow:electric', spectralNm: 656, layer: 'measuring' },
        { id: 'spec-line-hbeta', kind: 'box', position: [2.72, 1.48, -3.65], scale: [0.04, 1.0, 0.06], material: 'glow:electric', spectralNm: 486, layer: 'measuring' },
        { id: 'spec-line-hgamma', kind: 'box', position: [2.72, 1.48, -3.28], scale: [0.04, 1.0, 0.06], material: 'glow:electric', spectralNm: 434, layer: 'measuring' },
        { id: 'spec-line-hdelta', kind: 'box', position: [2.72, 1.48, -3.02], scale: [0.04, 1.0, 0.06], material: 'glow:electric', spectralNm: 410, layer: 'measuring' },
      ];

      // Concentric shells n = 1..6
      for (let n = 1; n <= 6; n++) {
        const r = 0.55 + n * 0.42;
        const isActive = n === nStart || n === nEnd;
        bodies.push({
          id: `shell-${n}`,
          kind: 'torus',
          position: [0, 1.6, 0],
          rotation: [Math.PI / 2, 0, 0],
          scale: [r, r, isActive ? 0.16 : 0.08],
          material: n === nStart ? 'accent:electric' : n === nEnd ? 'accent:motion' : 'wireframeCage',
        });
      }

      // Electron jumping periodically: Emission (nStart -> nEnd downward + photon out) OR Absorption (photon in + nStart -> nEnd upward)!
      const cycle = (t * 0.55) % 1;
      const rStart = 0.55 + nStart * 0.42;
      const rEnd = 0.55 + nEnd * 0.42;
      const rNow = !validTransition
        ? rStart
        : cycle < 0.35
          ? rStart
          : cycle < 0.5
            ? rStart + ((cycle - 0.35) / 0.15) * (rEnd - rStart)
            : rEnd;
      const angle = t * (3.2 / Math.sqrt(rNow));
      const ex = rNow * Math.cos(angle);
      const ez = rNow * Math.sin(angle);

      bodies.push({
        id: 'bohr-electron',
        kind: 'sphere',
        position: [ex, 1.6, ez],
        scale: [0.14, 0.14, 0.14],
        material: 'glow:electron',
      });

      const trails: Trail3D[] = [];
      if (validTransition && modeSpec === 'emission' && cycle >= 0.45) {
        const pProg = (cycle - 0.45) / 0.55;
        const px = ex + pProg * 3.8;
        const py = 1.6 + Math.sin(pProg * Math.PI * 10) * 0.12;
        bodies.push({
          id: 'emitted-photon',
          kind: 'sphere',
          position: [px, py, ez],
          scale: [0.13, 0.13, 0.13],
          material: 'glow:electric',
          spectralNm: lambdaNm,
        });
        const wavePts: Vec3[] = [];
        for (let i = 0; i <= 24; i++) {
          const u = i / 24;
          wavePts.push([ex + u * pProg * 3.8, 1.6 + Math.sin(u * 20) * 0.11, ez]);
        }
        trails.push({ id: 'photon-wave', points: wavePts, accent: 'electric', spectralNm: lambdaNm });
      } else if (validTransition && modeSpec === 'absorption' && cycle < 0.42) {
        const pProg = cycle / 0.42;
        const px = ex + (1 - pProg) * 3.8;
        const py = 1.6 + Math.sin(pProg * Math.PI * 10) * 0.12;
        bodies.push({
          id: 'absorbed-photon',
          kind: 'sphere',
          position: [px, py, ez],
          scale: [0.13, 0.13, 0.13],
          material: 'glow:electric',
          spectralNm: lambdaNm,
        });
        const wavePts: Vec3[] = [];
        for (let i = 0; i <= 24; i++) {
          const u = i / 24;
          wavePts.push([px + u * 1.1, 1.6 + Math.sin(u * 18) * 0.11, ez]);
        }
        trails.push({ id: 'photon-wave', points: wavePts, accent: 'electric', spectralNm: lambdaNm });
      }

      // Spectral lines plot: Emission peaks OR continuous spectrum with dark Fraunhofer absorption lines!
      const specPts: Array<[number, number]> = [];
      const balmerNms = [3, 4, 5, 6].map((m) => {
        const dE = CONST.E1_H_eV * (1 / (m * m) - 1 / 4);
        return ((CONST.h * CONST.c) / (dE * CONST.e)) * 1e9;
      });
      for (let lam = 380; lam <= 720; lam += 2) {
        let peak = 0;
        for (const bNm of balmerNms) {
          peak += Math.exp(-Math.pow((lam - bNm) / 3.2, 2)) * 85;
        }
        if (validTransition && lambdaNm >= 380 && lambdaNm <= 720) {
          peak += Math.exp(-Math.pow((lam - lambdaNm) / 2.2, 2)) * 20;
        }
        const val = modeSpec === 'absorption' ? Math.max(6, 94 - Math.min(86, peak)) : Math.min(100, peak);
        specPts.push([lam, val]);
      }

      return {
        experimentId: 'nuc-bohr',
        time: t,
        bodies,
        vectors: validTransition
          ? [
              {
                id: 'bohr-photon-p',
                origin: [1.4, 1.85, 0],
                dir: [modeSpec === 'emission' ? 1 : -1, 0, 0],
                length: 1.25,
                accent: 'electric',
                label: modeSpec === 'emission' ? '\\gamma_{\\text{em}}\\;(h f = \\Delta E)' : '\\gamma_{\\text{abs}}\\;(h f = \\Delta E)',
                layer: 'kinematicVectors',
                formula: '\\Delta E = |E_m - E_n| = h \\cdot f = \\frac{h c}{\\lambda}',
                magnitudeText: `${deltaEEv.toFixed(2).replace('.', ',')} eV (${lambdaNm.toFixed(1).replace('.', ',')} nm)`,
                description:
                  modeSpec === 'emission'
                    ? 'Emittiertes Photon beim Herabfallen des Elektrons in ein tieferes Energieniveau.'
                    : 'Absorbiertes Photon, das exakt die Energiedifferenz ΔE besitzt und das Elektron nach oben anregt.',
              },
            ]
          : [],
        trails,
        annotations: [
          { id: 'ann-bohr-nuc', position: [0, 2.3, 0], title: 'Wasserstoffkern ($p^+$)', detail: 'Diskrete Bahnen $E_n = -13{,}6\\,\\text{eV}/n^2$ erklären Emissions- und dunkle Fraunhofer-Absorptionslinien.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.4, 4.8, 6.8], target: [0, 1.8, 0] },
          { id: 'top', label: 'Schalen-Draufsicht', position: [0, 7.2, 0.01], target: [0, 1.8, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Photonen-Richtung', yAxis: '+y: Höhe', zAxis: '+z: Schalenebene' },
        view2D: {
          kind: 'termScheme',
          title:
            modeSpec === 'absorption'
              ? '2D-Wasserstoff-Termschema (Absorption · Fraunhofer-Linien)'
              : '2D-Wasserstoff-Termschema (Emission · E_n = −13,6 eV / n²)',
          nUpper: nHigh,
          nLower: nLow,
          mode: modeSpec,
          lambdaNm,
          deltaEEv,
          ionized: !validTransition,
        },
        defaultView: '2d',
        statusBadge: !validTransition
          ? {
              label:
                nStart === nEnd
                  ? 'Kein Übergang (m = n)'
                  : modeSpec === 'emission'
                    ? 'Emission erfordert m > n'
                    : 'Absorption erfordert m < n',
              detail: modeSpec === 'emission' ? 'Zielniveau n < m wählen oder Absorption aktivieren' : 'Zielniveau n > m wählen oder Emission aktivieren',
              tone: 'warn',
            }
          : {
              label: `${modeSpec === 'absorption' ? 'Absorption' : 'Emission'}: n = ${nStart} → ${nEnd}`,
              detail: `${seriesName} · λ = ${lambdaNm.toFixed(1).replace('.', ',')} nm`,
              tone: 'ok',
            },
        validationError: !validTransition
          ? nStart === nEnd
            ? `Startniveau m = ${nStart} und Zielniveau n = ${nEnd} sind identisch (ΔE = 0 eV) — kein Quantensprung möglich.`
            : modeSpec === 'emission'
              ? `Für eine Emission muss das Startniveau höher sein als das Zielniveau (aktuell m = ${nStart} < n = ${nEnd}). Wähle oben „Absorption“ oder passe m, n an.`
              : `Für eine Absorption muss das Zielniveau höher sein als das Startniveau (aktuell m = ${nStart} > n = ${nEnd}). Wähle oben „Emission“ oder passe m, n an.`
          : undefined,
        plot: {
          title:
            modeSpec === 'absorption'
              ? 'Fraunhofer-Absorptionsspektrum (Balmer-Serie 380–720 nm)'
              : 'Wasserstoff-Linienspektrum (Balmer-Serie 380–720 nm)',
          xLabel: 'Wellenlänge λ [nm]',
          yLabel: modeSpec === 'absorption' ? 'Transmission [%]' : 'Emissionsintensität [%]',
          xMin: 380,
          xMax: 720,
          yMin: 0,
          yMax: 108,
          cursorX: validTransition && lambdaNm >= 380 && lambdaNm <= 720 ? lambdaNm : undefined,
          series: [
            {
              id: 'balmer',
              label: modeSpec === 'absorption' ? 'Kontinuum mit Absorptionslinien' : 'H-Emissionslinien',
              accent: 'electric',
              points: specPts,
            },
          ],
        },
        readouts: [
          { label: 'Übergang $\\Delta E$', value: validTransition ? deltaEEv.toFixed(2) : '0,00', unit: 'eV', accent: 'electric' },
          { label: 'Wellenlänge $\\lambda$', value: validTransition ? lambdaNm.toFixed(1) : '—', unit: validTransition ? 'nm' : '', accent: 'motion' },
          { label: 'Spektralserie', value: seriesName, unit: '', accent: 'magnetic' },
          { label: 'Niveaus $E_m \\to E_n$', value: `${eStart.toFixed(2)} → ${eEnd.toFixed(2)}`, unit: 'eV', accent: 'electron' },
        ],
        causalStepIndex: !validTransition ? 0 : cycle < 0.35 ? 1 : cycle < 0.55 ? 2 : 3,
        statusText: !validTransition
          ? nStart === nEnd
            ? `Kein Quantensprung für $m = n = ${nStart}$ ($\\Delta E = 0\\,\\text{eV}$).`
            : modeSpec === 'emission'
              ? `Emission nur von höherem zu tieferem Niveau ($m > n$) — wechsle auf Absorption oder senke $n$.`
              : `Absorption nur von tieferem zu höherem Niveau ($m < n$) — wechsle auf Emission oder erhöhe $n$.`
          : modeSpec === 'absorption'
            ? `Absorption $n = ${nStart} \\to ${nEnd}$: Elektron nimmt Photon mit $\\Delta E = ${deltaEEv.toFixed(2).replace('.', ',')}\\,\\text{eV}$ ($\\lambda = ${lambdaNm.toFixed(1).replace('.', ',')}\\,\\text{nm}$, ${seriesName}) auf → dunkle Fraunhofer-Linie!`
            : `Emission $n = ${nStart} \\to ${nEnd}$: Photon mit $\\Delta E = ${deltaEEv.toFixed(2).replace('.', ',')}\\,\\text{eV}$ ($\\lambda = ${lambdaNm.toFixed(1).replace('.', ',')}\\,\\text{nm}$, ${seriesName}).`,
        metrics: { deltaEEv, lambdaNm, nUpper: nStart, nLower: nEnd },
      };
    },
  };
}

/** 4.1 Franck-Hertz-Versuch (Hg 4,9 eV / Ne 18,7 eV) */
export function createFranckHertzRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params) {
      const gas = str(params, 'gas', 'Hg'); // 'Hg' (4.9 eV) | 'Ne' (18.7 eV)
      const uHeater = num(params, 'heaterV', 6.3);
      const beamActive = uHeater >= 2.2;
      const uAccel = num(params, 'uAccel', 12.5);
      const uRetard = num(params, 'uRetard', 1.5);
      const eExcite = gas === 'Hg' ? 4.9 : 18.7;
      const uMaxPlot = gas === 'Hg' ? 22 : 65;

      // Analytical Franck-Hertz I(U) model with sharp dips at k * eExcite
      const calcCurrent = (u: number): number => {
        if (!beamActive || u <= uRetard) return 0;
        const base = Math.min(1.0, (u - uRetard) / (eExcite * 0.9)) * (0.55 + (u / uMaxPlot) * 0.55);
        let dip = 1.0;
        for (let k = 1; k <= 4; k++) {
          const center = k * eExcite + 0.35;
          dip -= 0.58 * Math.exp(-Math.pow((u - center) / (eExcite * 0.16), 2));
        }
        return Math.max(0.05, base * dip) * 10;
      };

      const iNow = calcCurrent(uAccel);
      const numCollisions = beamActive ? Math.floor(uAccel / eExcite) : 0;
      const hot = uHeater >= 3.5;
      const warm = uHeater >= 1.5 && !hot;

      const bodies: SceneBody3D[] = [
        ...buildLabStand('fh-st-l', -2.4, 0, 0.36, 0.36),
        ...buildLabStand('fh-st-r', 2.4, 0, 0.36, 0.36),
        // Hollow evacuated/gas-filled glass envelope + glass rim rings (remains subtly visible on zoom)
        {
          id: 'fh-tube',
          kind: 'hollowCylinder',
          position: [0, 1.5, 0],
          rotation: [0, 0, Math.PI / 2],
          scale: [1.16, 6.2, 1.16],
          material: 'labGlass',
          geo: { innerRadius: 0.94 },
          layer: 'housing',
          autoFade: { focusPoint: [-2.4, 1.5, 0], nearDist: 1.8, farDist: 4.6, minOpacity: 0.14 },
        },
        {
          id: 'fh-tube-rim-l',
          kind: 'torus',
          position: [-2.95, 1.5, 0],
          rotation: [0, Math.PI / 2, 0],
          scale: [1.16, 1.16, 0.03],
          material: 'labGlassRim',
          castShadow: false,
          layer: 'housing',
        },
        {
          id: 'fh-tube-rim-r',
          kind: 'torus',
          position: [2.95, 1.5, 0],
          rotation: [0, Math.PI / 2, 0],
          scale: [1.16, 1.16, 0.03],
          material: 'labGlassRim',
          castShadow: false,
          layer: 'housing',
        },
        // Cutaway oven heater rings for Hg (180 °C vapor pressure chamber)
        ...(gas === 'Hg'
          ? [-1.6, 0, 1.6].map((ox, idx) => ({
              id: `fh-oven-ring-${idx}`,
              kind: 'torus' as const,
              position: [ox, 1.5, 0] as Vec3,
              rotation: [0, Math.PI / 2, 0] as Vec3,
              scale: [1.34, 1.34, 0.04] as Vec3,
              material: 'tungstenWarm' as const,
              layer: 'housing' as const,
              castShadow: false,
            }))
          : []),
        // Bakelite end caps sealing the tube + brass heater/grid feedthrough pins
        { id: 'fh-cap-l', kind: 'cylinder', position: [-3.12, 1.5, 0], rotation: [0, 0, Math.PI / 2], scale: [1.18, 0.14, 1.18], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'fh-cap-r', kind: 'cylinder', position: [3.12, 1.5, 0], rotation: [0, 0, Math.PI / 2], scale: [1.18, 0.14, 1.18], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'fh-lead-top', kind: 'cylinder', position: [-2.82, 1.62, 0], rotation: [0, 0, Math.PI / 2], scale: [0.025, 0.52, 0.025], material: 'brass', layer: 'apparatus' },
        { id: 'fh-lead-bot', kind: 'cylinder', position: [-2.82, 1.38, 0], rotation: [0, 0, Math.PI / 2], scale: [0.025, 0.52, 0.025], material: 'brass', layer: 'apparatus' },
        // Heated tungsten cathode helix (U_H) + ceramic base
        { id: 'fh-cathode-base', kind: 'cylinder', position: [-2.85, 1.5, 0], rotation: [0, 0, Math.PI / 2], scale: [0.32, 0.18, 0.32], material: 'ceramicWhite', layer: 'apparatus' },
        { id: 'fh-cathode-helix', kind: 'helix', position: [-2.55, 1.5, 0], rotation: [0, 0, Math.PI / 2], scale: [0.16, 0.42, 0.16], material: hot ? 'tungstenHot' : warm ? 'tungstenWarm' : 'darkSteel', geo: { turns: 8, tubeRadius: 0.09 }, layer: 'apparatus' },
        // Extraction grid G1 (Absauggitter, U_1)
        { id: 'fh-grid1', kind: 'apertureDisk', position: [-1.85, 1.5, 0], rotation: [0, 0, Math.PI / 2], scale: [0.85, 0.05, 0.85], material: 'brass', geo: { innerRadius: 0.65 }, layer: 'apparatus' },
        // Accelerating anode grid G2 (U_B)
        { id: 'fh-grid2', kind: 'apertureDisk', position: [1.65, 1.5, 0], rotation: [0, 0, Math.PI / 2], scale: [0.88, 0.06, 0.88], material: 'enamelSilver', geo: { innerRadius: 0.68 }, layer: 'apparatus' },
        { id: 'fh-grid2-mesh', kind: 'box', position: [1.65, 1.5, 0], scale: [0.05, 1.25, 1.25], material: 'wireframeCage', layer: 'apparatus' },
        // Collector Anode A (Auffänger, Gegenspannung U_G)
        { id: 'fh-anode', kind: 'cylinder', position: [2.65, 1.5, 0], rotation: [0, 0, Math.PI / 2], scale: [0.82, 0.14, 0.82], material: 'brushedAlu', layer: 'apparatus' },
      ];

      // Thermionic electron space-charge cloud boiling off the heated tungsten cathode (Glühelektrischer Effekt)
      if (beamActive) {
        for (let c = 0; c < 10; c++) {
          const ang = t * 2.1 + c * 1.37;
          const cyc = (t * 1.1 + c * 0.23) % 1;
          bodies.push({
            id: `fh-therm-${c}`,
            kind: 'sphere',
            position: [-2.55 + cyc * 0.65, 1.5 + Math.sin(ang) * 0.22, Math.cos(ang) * 0.22],
            scale: [0.028, 0.028, 0.028],
            material: 'glow:electron',
            castShadow: false,
            layer: 'micro',
          });
        }
      }

      // Luminous excitation bands + radially emitted relaxation photons (254 nm UV in Hg / 610 nm red-orange in Ne)
      for (let k = 1; k <= numCollisions; k++) {
        const frac = (k * eExcite) / Math.max(eExcite, uAccel);
        const xBand = -1.7 + frac * 3.25;
        bodies.push({
          id: `fh-band-${k}`,
          kind: 'cylinder',
          position: [xBand, 1.5, 0],
          rotation: [0, 0, Math.PI / 2],
          scale: [0.86, 0.22, 0.86],
          material: gas === 'Hg' ? 'translucent:magnetic' : 'translucent:lorentz',
          opacity: 0.42,
          castShadow: false,
          layer: 'micro',
        });
        for (let p = 0; p < 3; p++) {
          const ph = (t * 1.4 + k * 0.31 + p * 0.33) % 1;
          const a = p * ((Math.PI * 2) / 3) + k;
          const rPh = 0.25 + ph * 0.95;
          bodies.push({
            id: `fh-phot-${k}-${p}`,
            kind: 'sphere',
            position: [xBand, 1.5 + Math.sin(a) * rPh, Math.cos(a) * rPh],
            scale: [0.042, 0.042, 0.042],
            material: gas === 'Hg' ? 'glow:magnetic' : 'glow:lorentz',
            spectralNm: gas === 'Hg' ? 380 : 610,
            castShadow: false,
            layer: 'micro',
          });
        }
      }

      // Micro-electrons drifting & losing energy at each excitation zone
      if (beamActive) {
        for (let i = 0; i < 12; i++) {
          const phase = (t * 0.85 + i / 12) % 1;
          const ex = -2.4 + phase * 4.95;
          const ey = 1.5 + Math.sin(i * 1.9) * 0.36;
          const ez = Math.cos(i * 2.3) * 0.36;
          bodies.push({
            id: `fhe-${i}`,
            kind: 'sphere',
            position: [ex, ey, ez],
            scale: [0.048, 0.048, 0.048],
            material: 'glow:electron',
            castShadow: false,
            layer: 'micro',
          });
        }
      }

      const vectors: Vector3D[] = [
        { id: 'fh-eb', origin: [0.8, 2.28, 0], dir: [-1, 0, 0], length: 1.5, accent: 'electric', label: '\\vec{E}_{\\text{B}}', layer: 'fieldVectors', formula: 'E_{\\text{kin}} = e \\cdot U_{\\text{B}}', description: 'Beschleunigungsfeld zwischen Gitter 1 und Gitter 2.' },
        { id: 'fh-eg', origin: [1.82, 2.28, 0], dir: [1, 0, 0], length: 0.65, accent: 'lorentz', label: '\\vec{E}_{\\text{G}}', layer: 'fieldVectors', formula: 'E_{\\text{rest}} > e \\cdot U_{\\text{G}}', description: 'Gegenfeld zwischen Gitter 2 und Auffängeranode weist abgebremste Elektronen ab.' },
        { id: 'fh-fel', origin: [-0.4, 1.5, 0.62], dir: [1, 0, 0], length: 0.9, accent: 'forceEl', label: '\\vec{F}_{\\text{el}}', layer: 'forceVectors', description: 'Beschleunigende Kraft auf freie Elektronen Richtung Gitter 2.' },
      ];

      const curve: Array<[number, number]> = [];
      for (let u = 0; u <= uMaxPlot; u += uMaxPlot / 110) {
        curve.push([u, calcCurrent(u)]);
      }

      return {
        experimentId: 'nuc-franck-hertz',
        time: t,
        bodies,
        vectors,
        trails: [],
        annotations: [
          { id: 'fh-ann-k', position: [-2.55, 1.88, 0], title: `Glühkathode ($U_{\\text{H}} = ${uHeater.toFixed(1).replace('.', ',')}\\,\\text{V}$)`, detail: 'Glühelektrischer Effekt emittiert freie Elektronen; Gitter $G_1$ saugt die Raumladungswolke ab.', focusPresetId: 'cathode' },
          { id: 'fh-ann-g2', position: [1.32, 2.52, 0], title: 'Beschleunigungsgitter $G_2$ ($+U_{\\text{B}}$)', detail: `Zwischen $G_1$ und $G_2$ nehmen Elektronen $E_{\\text{kin}} = e \\cdot U_{\\text{B}}$ auf — ab Vielfachen von $${eExcite.toFixed(1).replace('.', ',')}\\,\\text{eV}$ erfolgen unelastische Stöße.`.replace('$$', '$') },
          { id: 'fh-ann-a', position: [2.78, 2.02, 0], title: 'Auffängeranode ($U_{\\text{G}}$)', detail: 'Nur Elektronen mit Restenergie $E_{\\text{rest}} > e \\cdot U_{\\text{G}}$ überwinden das Gegenfeld und tragen zu $I_{\\text{A}}$ bei.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.3, 3.2, 8.8], target: [0, 1.5, 0] },
          { id: 'cathode', label: 'Glühkathode & Gitter 1', position: [-1.8, 1.85, 2.1], target: [-2.4, 1.5, 0] },
          { id: 'zones', label: 'Leuchtzonen', position: [0.2, 2.1, 4.4], target: [0.0, 1.5, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Beschleunigungsstrecke', yAxis: '+y: Röhrenachse (radial)', zAxis: '+z: Querachse' },
        plot: {
          title: `Franck-Hertz-Kurve (${gas}: ΔE = ${eExcite.toFixed(1).replace('.', ',')} eV)`,
          xLabel: 'Beschleunigungsspannung U_B [V]',
          yLabel: 'Anodenstrom I_A [nA]',
          xMin: 0,
          xMax: uMaxPlot,
          yMin: 0,
          yMax: 12,
          cursorX: uAccel,
          series: [{ id: 'fh-i', label: 'Anodenstrom I_A(U_B)', accent: 'motion', points: curve }],
        },
        readouts: [
          { label: 'Anregungsenergie $\\Delta E$', value: eExcite.toFixed(1).replace('.', ','), unit: 'eV', accent: 'electric' },
          { label: 'Leuchtzonen ($k$)', value: `${numCollisions}`, unit: numCollisions === 1 ? 'Zone' : 'Zonen', accent: 'lorentz' },
          { label: 'Anodenstrom $I_{\\text{A}}$', value: iNow.toFixed(2).replace('.', ','), unit: 'nA', accent: 'motion' },
          { label: 'Emission $\\lambda$', value: gas === 'Hg' ? '254 (UV)' : '610 (Rot-Orange)', unit: 'nm', accent: 'magnetic' },
        ],
        causalStepIndex: !beamActive ? 0 : numCollisions === 0 ? 1 : Math.abs(uAccel - numCollisions * eExcite) < 1.2 ? 3 : 2,
        statusText: !beamActive
          ? 'Heizspannung $U_{\\text{H}} < 2{,}2\\,\\text{V}$: Glühkathode zu kalt — keine thermische Elektronenemission.'
          : numCollisions === 0
            ? `$U_{\\text{B}} < ${eExcite.toFixed(1).replace('.', ',')}\\,\\text{V}$: Nur elastische Stöße — der Anodenstrom $I_{\\text{A}}$ steigt kontinuierlich an.`
            : `${numCollisions} unelastische Stoßzone(n) bei Vielfachen von \$${eExcite.toFixed(1).replace('.', ',')}\\,\\text{V}\$ (${gas === 'Hg' ? 'Heizofen $180\\,^\\circ\\text{C}$' : 'Neon-Leuchtschichten'}).`,
        metrics: { uAccel, iNow, numCollisions, eExcite, uHeater },
      };
    },
  };
}

/** 4.1 1D-Potentialtopf (stehende Materiewelle ψ_n(x), |ψ_n(x)|², E_n) */
export function createPotentialWellRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params) {
      const n = Math.max(1, Math.min(6, Math.round(num(params, 'quantumN', 2))));
      const lNm = num(params, 'wellWidthNm', 0.5); // nm
      const particleKind = str(params, 'particleKind', 'electron'); // 'electron' | 'proton' | 'dye'
      const lM = lNm * 1e-9;
      const massEff = particleKind === 'proton' ? CONST.m_p : CONST.m_e;
      const eJ = (CONST.h * CONST.h * n * n) / (8 * massEff * lM * lM);
      const eEv = eJ / CONST.e;
      const eNextEv = ((CONST.h * CONST.h * (n + 1) * (n + 1)) / (8 * massEff * lM * lM)) / CONST.e;
      const dyeLambdaNm = (CONST.h * CONST.c) / Math.max(1e-22, (eNextEv - eEv) * CONST.e) * 1e9;
      const lambdaNm = (2 * lNm) / n;

      const halfW = 1.4 + lNm * 2.4;
      const bodies: SceneBody3D[] = [
        // Infinite potential walls
        { id: 'wall-left', kind: 'box', position: [-halfW, 1.8, 0], scale: [0.16, 3.6, 1.4], material: 'brushedAlu' },
        { id: 'wall-right', kind: 'box', position: [halfW, 1.8, 0], scale: [0.16, 3.6, 1.4], material: 'brushedAlu' },
        { id: 'well-floor', kind: 'box', position: [0, 0.05, 0], scale: [halfW * 2 + 0.16, 0.1, 1.4], material: 'darkSteel' },
      ];

      const psiPts: Vec3[] = [];
      const probPts: Vec3[] = [];
      const plotPsi: Array<[number, number]> = [];
      const plotProb: Array<[number, number]> = [];
      const phase = Math.cos(t * (1.8 + n * 0.7));

      const N = 80;
      for (let i = 0; i <= N; i++) {
        const u = i / N; // 0..1
        const xScene = -halfW + u * 2 * halfW;
        const psiStatic = Math.sin(n * Math.PI * u);
        const psiAnim = psiStatic * phase;
        const prob = psiStatic * psiStatic;

        psiPts.push([xScene, 1.7 + psiAnim * 0.85, 0]);
        probPts.push([xScene, 0.25 + prob * 1.1, 0.45]);
        plotPsi.push([u * lNm, psiAnim]);
        plotProb.push([u * lNm, prob]);

        if (i > 0 && i < N && i % 4 === 0) {
          bodies.push({
            id: `prob-bar-${i}`,
            kind: 'box',
            position: [xScene, 0.1 + prob * 0.5, 0.45],
            scale: [0.06, Math.max(0.02, prob), 0.14],
            material: 'translucent:electric',
          });
        }
      }

      return {
        experimentId: 'nuc-well',
        time: t,
        bodies,
        vectors: [
          {
            id: 'well-en',
            origin: [0, 0.35, 0.85],
            dir: [0, 1, 0],
            length: Math.min(2.2, 0.45 + n * 0.34),
            accent: 'electric',
            label: `E_${n}`,
            layer: 'fieldVectors',
            formula: 'E_n = \\frac{h^2}{8 m L^2} \\cdot n^2',
            magnitudeText: `${eEv.toFixed(2).replace('.', ',')} eV`,
            description: 'Quantisiertes Energieniveau im 1D-Potentialtopf: wächst quadratisch mit n² und antiproportional zu L².',
          },
        ],
        trails: [
          { id: 'psi-curve', points: psiPts, accent: 'magnetic' },
          { id: 'prob-curve', points: probPts, accent: 'electric' },
        ],
        annotations: [
          { id: 'ann-well-w', position: [0, 2.55, 0], title: `Stehende Materiewelle ($n = ${n}$)`, detail: `Genau ${n} halbe Wellenlängen passen in $L = ${lNm.toFixed(2).replace('.', ',')}\\,\\text{nm}$ ($${n - 1}$ Knoten).` },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.5, 2.8, 6.8], target: [0, 1.4, 0] },
          { id: 'front', label: 'Wellenprofil', position: [0, 1.6, 5.8], target: [0, 1.4, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Topfbreite (L)', yAxis: '+y: Amplitude ψ / |ψ|²', zAxis: '+z: Tiefe' },
        view2D: {
          kind: 'quantumWave',
          title: `2D-Potentialtopf: Energieniveaus E₁..E₆, ψ_${n}(x) & |ψ_${n}(x)|²`,
          variant: 'well',
          well: {
            n,
            widthNm: lNm,
            eEv,
            e1Ev: eEv / (n * n),
            phase: t * (1.8 + n * 0.7),
          },
        },
        plot: {
          title: `1D-Potentialtopf: ψ_${n}(x) & |ψ_${n}(x)|²`,
          xLabel: 'Ort x [nm]',
          yLabel: 'Normierte Amplitude',
          xMin: 0,
          xMax: lNm,
          yMin: -1.15,
          yMax: 1.15,
          series: [
            { id: 'psi', label: `ψ_${n}(x, t)`, accent: 'magnetic', points: plotPsi },
            { id: 'prob', label: `|ψ_${n}(x)|²`, accent: 'electric', points: plotProb },
          ],
        },
        readouts: [
          { label: `Energie $E_${n}$`, value: eEv < 0.01 ? (eEv * 1000).toFixed(2) : eEv.toFixed(2), unit: eEv < 0.01 ? 'meV' : 'eV', accent: 'electric' },
          { label: 'Quantenzahl $n$', value: `${n}`, unit: `(${n - 1} Knoten)`, accent: 'magnetic' },
          { label: particleKind === 'dye' ? `Farbstoff $\\lambda(${n}\\to${n + 1})$` : 'de-Broglie $\\lambda_n$', value: particleKind === 'dye' ? dyeLambdaNm.toFixed(0) : lambdaNm.toFixed(3), unit: 'nm', accent: 'motion' },
          { label: 'Modell', value: particleKind === 'dye' ? 'Farbstoffmolekül' : particleKind === 'proton' ? 'Proton ($m_{\\text{p}}$)' : 'Elektron ($m_{\\text{e}}$)', unit: '', accent: 'forceEl' },
        ],
        causalStepIndex: 2,
        statusText: `Topfbreite L = ${lNm.toFixed(2)} nm, n = ${n}: Genau ${n} halbe Wellenlängen passen hinein → E_${n} = ${eEv.toFixed(2)} eV.`,
        metrics: { n, lNm, eEv, nodes: n - 1 },
      };
    },
  };
}

/** 4.2 Ionisierende Strahlung: α/β/γ im B-Feld, Absorption & Geiger-Müller-Zählrohr */
export function createRadiationRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params) {
      const sourceType = str(params, 'radType', 'all'); // 'all' | 'alpha' | 'beta' | 'gamma'
      const absorber = str(params, 'absorber', 'alu'); // 'none' | 'paper' | 'alu' | 'lead'
      const thicknessMm = num(params, 'thicknessMm', 4);
      const bMt = num(params, 'bField', 350);
      const deadTimeUs = num(params, 'deadTimeUs', 200); // Klausur-Sonderfall: Geiger-Müller Totzeit!

      // Linear attenuation coefficients mu [1/mm]
      const muTable: Record<string, { alpha: number; beta: number; gamma: number; mat: SceneBody3D['material'] }> = {
        none: { alpha: 0, beta: 0, gamma: 0, mat: 'labGlass' },
        paper: { alpha: 80, beta: 0.08, gamma: 0.001, mat: 'dielectricPaper' },
        alu: { alpha: 400, beta: 1.4, gamma: 0.02, mat: 'brushedAlu' },
        lead: { alpha: 1000, beta: 8.5, gamma: 0.14, mat: 'darkSteel' },
      };
      const abs = muTable[absorber] ?? muTable.alu;
      const dEff = absorber === 'none' ? 0 : thicknessMm;

      const tAlpha = Math.exp(-abs.alpha * dEff);
      const tBeta = Math.exp(-abs.beta * dEff);
      const tGamma = Math.exp(-abs.gamma * dEff);

      const i0 = 1200; // counts/min
      const bg = 22; // Nulleffekt
      const rateAlpha = (sourceType === 'all' || sourceType === 'alpha' ? i0 * tAlpha : 0);
      const rateBeta = (sourceType === 'all' || sourceType === 'beta' ? i0 * tBeta : 0);
      const rateGamma = (sourceType === 'all' || sourceType === 'gamma' ? i0 * tGamma : 0);
      const totalRate = rateAlpha + rateBeta + rateGamma + bg;
      const ratePerSec = totalRate / 60;
      const measuredPerSec = ratePerSec / (1 + ratePerSec * deadTimeUs * 1e-6);
      const measuredPerMin = measuredPerSec * 60;

      const activeMu =
        sourceType === 'alpha' ? abs.alpha : sourceType === 'beta' ? abs.beta : abs.gamma;
      const dHalfMm = activeMu > 1e-4 ? Math.LN2 / activeMu : Infinity;

      const bodies: SceneBody3D[] = [
        // Heavy optical bench base flush at y = 0 + solid support stands under every component!
        { id: 'rad-base', kind: 'box', position: [0, 0.08, 0], scale: [9.4, 0.16, 3.8], material: 'bakeliteDark', layer: 'apparatus' },
        // Lead source collimator + steel pedestal
        { id: 'lead-ped', kind: 'box', position: [-3.8, 0.56, 0], scale: [0.76, 0.8, 0.76], material: 'darkSteel', layer: 'apparatus' },
        { id: 'lead-cask', kind: 'box', position: [-3.8, 1.5, 0], scale: [1.1, 1.1, 1.1], material: 'darkSteel', layer: 'apparatus' },
        // B-field magnet poles connected by solid base yoke
        { id: 'mag-yoke', kind: 'box', position: [-0.9, 0.36, 0], scale: [2.2, 0.4, 3.05], material: 'ironCore', layer: 'apparatus' },
        { id: 'mag-n', kind: 'box', position: [-0.9, 1.5, 1.4], scale: [2.2, 1.9, 0.25], material: 'accent:lorentz', layer: 'apparatus' },
        { id: 'mag-s', kind: 'box', position: [-0.9, 1.5, -1.4], scale: [2.2, 1.9, 0.25], material: 'accent:forceEl', layer: 'apparatus' },
        // Geiger-Müller counter tube mounted on stand (auto-fading copper shell revealing central anode wire!)
        ...buildLabStand('gm-stand', 3.4, 0, 1.05, 0.36),
        {
          id: 'gm-tube',
          kind: 'hollowCylinder',
          position: [3.4, 1.5, 0],
          rotation: [0, 0, Math.PI / 2],
          scale: [0.48, 1.6, 0.48],
          material: 'brushedCopper',
          geo: { innerRadius: 0.88 },
          layer: 'housing',
          autoFade: { focusPoint: [3.4, 1.5, 0], nearDist: 1.4, farDist: 4.0, minOpacity: 0.22 },
        },
        {
          id: 'gm-anode-wire',
          kind: 'cylinder',
          position: [3.4, 1.5, 0],
          rotation: [0, 0, Math.PI / 2],
          scale: [0.035, 1.5, 0.035],
          material: 'enamelSilver',
          layer: 'apparatus',
        },
        {
          id: 'gm-window',
          kind: 'disc',
          position: [2.59, 1.5, 0],
          rotation: [0, -Math.PI / 2, 0],
          scale: [0.42, 0.42, 1],
          material: 'labGlass',
          layer: 'housing',
        },
      ];

      if (absorber !== 'none') {
        bodies.push({
          id: 'absorber-plate',
          kind: 'box',
          position: [1.25, 1.5, 0],
          scale: [Math.max(0.08, thicknessMm * 0.04), 2.8, 2.2],
          material: abs.mat,
        });
      }

      const trails: Trail3D[] = [];
      const bScale = bMt / 350;

      const addBeam = (id: string, active: boolean, curv: number, trans: number, accent: 'lorentz' | 'electron' | 'neutral') => {
        if (!active) return;
        const pts: Vec3[] = [];
        const maxX = trans > 0.04 ? 2.8 : 1.15;
        // Localized magnetic pole zone x in [-2.0, +0.2]: curve parabolically inside, then fly straight along exit tangent!
        const xMagStart = -2.0;
        const xMagEnd = 0.2;
        const magLen = xMagEnd - xMagStart;
        const kDefl = curv * bScale * 0.14;
        for (let i = 0; i <= 28; i++) {
          const x = -3.2 + (i / 28) * (maxX + 3.2);
          let y = 1.5;
          if (x > xMagStart && x <= xMagEnd) {
            const u = x - xMagStart;
            y = 1.5 + kDefl * u * u;
          } else if (x > xMagEnd) {
            const yExit = 1.5 + kDefl * magLen * magLen;
            const slopeExit = 2 * kDefl * magLen;
            y = yExit + slopeExit * (x - xMagEnd);
          }
          pts.push([x, y, 0]);
        }
        trails.push({ id, points: pts, accent });
        const pIdx = Math.floor(((t * 1.4) % 1) * (pts.length - 1));
        bodies.push({
          id: `${id}-p`,
          kind: 'sphere',
          position: pts[pIdx],
          scale: [0.1, 0.1, 0.1],
          material: `glow:${accent}`,
        });
      };

      addBeam('alpha-beam', sourceType === 'all' || sourceType === 'alpha', 0.35, tAlpha, 'lorentz');
      addBeam('beta-beam', sourceType === 'all' || sourceType === 'beta', -1.45, tBeta, 'electron');
      addBeam('gamma-beam', sourceType === 'all' || sourceType === 'gamma', 0, tGamma, 'neutral');

      // Absorption law curve I(d) = I0 * e^(-mu * d)
      const absPts: Array<[number, number]> = [];
      for (let d = 0; d <= 20; d += 0.5) {
        absPts.push([d, i0 * Math.exp(-activeMu * d) + bg]);
      }

      const absLabelMap: Record<string, string> = {
        none: 'Kein Absorber',
        paper: 'Papier',
        alu: 'Aluminium',
        lead: 'Blei',
      };
      const absorberLabel = absLabelMap[absorber] ?? absorber;

      return {
        experimentId: 'nuc-radiation',
        time: t,
        bodies,
        vectors: [
          {
            id: 'rad-b',
            origin: [-0.9, 2.7, 1.1],
            dir: [0, 0, -1],
            length: 1.8,
            accent: 'magnetic',
            label: '\\vec{B}',
            layer: 'fieldVectors',
            formula: 'F_{\\text{L}} = q \\cdot v \\cdot B',
            magnitudeText: `${bMt.toFixed(0)} mT`,
            description: 'Magnetfeld trennt geladene α- (+2e, schwer) und β⁻-Teilchen (−e, leicht) per Lorentzkraft; γ-Photonen bleiben ungeladen geradeaus.',
          },
          {
            id: 'rad-fl-a',
            origin: [-0.6, 1.75, 0],
            dir: [0, 1, 0],
            length: 0.55,
            accent: 'lorentz',
            label: '\\vec{F}_{\\text{L}}(\\alpha)',
            layer: 'forceVectors',
            formula: 'r = \\frac{m v}{q B}',
            description: 'Auf positive α-Kerne (⁴He²⁺) wirkt eine Lorentzkraft nach oben; wegen der großen Masse ist die Krümmung schwach.',
          },
          {
            id: 'rad-fl-b',
            origin: [-0.6, 1.18, 0],
            dir: [0, -1, 0],
            length: 0.78,
            accent: 'electron',
            label: '\\vec{F}_{\\text{L}}(\\beta^-)',
            layer: 'forceVectors',
            formula: 'r_\\beta \\ll r_\\alpha',
            description: 'Negative β⁻-Elektronen werden entgegengesetzt und wegen ihrer winzigen Masse deutlich stärker abgelenkt.',
          },
        ],
        trails,
        annotations: [
          { id: 'ann-rad-src', position: [-3.8, 2.25, 0], title: 'Blei-Präparatblock', detail: 'Blendet einen gerichteten Strahl aus $\\alpha$-, $\\beta^-$- und $\\gamma$-Strahlung aus.' },
          { id: 'ann-rad-gm', position: [3.4, 2.25, 0], title: 'Geiger-Müller-Zählrohr', detail: 'Heranzoomen öffnet den Kupfermantel und zeigt den zentralen Anodendraht für die Stoßionisations-Lawine!' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.3, 3.4, 7.8], target: [0, 1.5, 0] },
          { id: 'gm', label: 'Zählrohr Detail', position: [2.8, 2.0, 2.4], target: [3.3, 1.5, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Strahlachse', yAxis: '+y: Ablenkung', zAxis: '−z: Magnetfeld (B)' },
        plot: {
          title: `Absorptionsgesetz I(d) = I₀·e^(−μ·d) + Nulleffekt`,
          xLabel: 'Absorberdicke d [mm]',
          yLabel: 'Zählrate N [1/min]',
          xMin: 0,
          xMax: 20,
          yMin: 0,
          yMax: 1300,
          cursorX: dEff,
          series: [{ id: 'abs-curve', label: `I(d) (${absorberLabel})`, accent: 'electric', points: absPts }],
        },
        readouts: [
          { label: 'GM-Rate (gemessen)', value: measuredPerMin.toFixed(0), unit: '1/min', accent: 'electric' },
          { label: 'Halbwertsdicke $d_{1/2}$', value: Number.isFinite(dHalfMm) ? dHalfMm.toFixed(2) : '∞', unit: 'mm', accent: 'magnetic' },
          { label: 'Durchlass $\\alpha / \\beta / \\gamma$', value: `${(tAlpha * 100).toFixed(0)}/${(tBeta * 100).toFixed(0)}/${(tGamma * 100).toFixed(0)}`, unit: '%', accent: 'motion' },
          { label: 'Totzeit-Verlust', value: `${((1 - measuredPerMin / Math.max(1, totalRate)) * 100).toFixed(1)}`, unit: '%', accent: 'lorentz' },
        ],
        causalStepIndex: absorber === 'none' ? 1 : 2,
        statusText: `B-Feld trennt $\\alpha$ (+, leicht nach oben), $\\beta^-$ (−, stark nach unten) und $\\gamma$ (ungeladen, gerade). Absorber: ${absorberLabel} ($${dEff}\\,\\text{mm}$).`,
        metrics: { totalRate, tAlpha, tBeta, tGamma, dHalfMm: Number.isFinite(dHalfMm) ? dHalfMm : 999 },
      };
    },
  };
}

/** 4.3 Radioaktiver Zerfall (3D Monte-Carlo-Gitter N(t), A(t), T_1/2 & C-14) */
const DECAY_ISOTOPES = {
  C14: { label: 'Kohlenstoff ¹⁴C (β⁻ → ¹⁴N)', realHalfLife: 5730, realUnit: 'a', Z: 6, N: 8, bindPerNucMeV: 7.52, massDefectU: 0.113 },
  I131: { label: 'Iod ¹³¹I (β⁻ → ¹³¹Xe)', realHalfLife: 8.02, realUnit: 'd', Z: 53, N: 78, bindPerNucMeV: 8.42, massDefectU: 1.184 },
  Rn222: { label: 'Radon ²²²Rn (α → ²¹⁸Po)', realHalfLife: 3.82, realUnit: 'd', Z: 86, N: 136, bindPerNucMeV: 7.69, massDefectU: 1.832 },
  Co60: { label: 'Cobalt ⁶⁰Co (β⁻, γ → ⁶⁰Ni)', realHalfLife: 5.27, realUnit: 'a', Z: 27, N: 33, bindPerNucMeV: 8.75, massDefectU: 0.563 },
  custom: { label: 'Freies Modell-Nuklid', realHalfLife: 6.0, realUnit: 's', Z: 6, N: 8, bindPerNucMeV: 7.52, massDefectU: 0.113 },
};

/** 4.3 Radioaktiver Zerfall (Monte-Carlo 144 / 1000 / 10000 Kerne, reale Nuklide & C-14-Datierung) */
export function createRadioactiveDecayRuntime(): ExperimentRuntime {
  const GRID_N = 12; // 12 x 12 visual lattice = 144 representative cells
  const GRID_CELLS = GRID_N * GRID_N;
  let t = 0;
  let rng = 4242;
  let totalN = 144;
  let aliveN = 144;
  let gridDecayed = new Array<boolean>(GRID_CELLS).fill(false);
  let histN: Array<[number, number]> = [];
  let lastSig = '';

  const rand = () => {
    rng = (rng * 1664525 + 1013904223) >>> 0;
    return rng / 0xffffffff;
  };

  const getDecayCfg = (params: ParamValues) => {
    const isoRaw = str(params, 'decayNuclide', 'C14');
    const isoKey: keyof typeof DECAY_ISOTOPES =
      isoRaw === 'I131' || isoRaw === 'Rn222' || isoRaw === 'Co60' || isoRaw === 'custom' ? isoRaw : 'C14';
    const iso = DECAY_ISOTOPES[isoKey];
    const halfLife = num(params, 'halfLife', 6.0);
    const nRaw = str(params, 'nucleusCount', '144');
    const n0 = nRaw === '10000' ? 10000 : nRaw === '1000' ? 1000 : 144;
    const runSeed = Math.max(1, Math.round(num(params, 'runSeed', 1)));
    const sig = `${isoKey}|${n0}|${runSeed}`;
    return { isoKey, iso, halfLife, n0, runSeed, sig };
  };

  const initDecay = (cfg: ReturnType<typeof getDecayCfg>) => {
    t = 0;
    rng = (4242 + cfg.runSeed * 7919) >>> 0;
    totalN = cfg.n0;
    aliveN = cfg.n0;
    gridDecayed = new Array<boolean>(GRID_CELLS).fill(false);
    histN = [[0, totalN]];
    lastSig = cfg.sig;
  };

  return {
    reset(params) {
      initDecay(getDecayCfg(params));
    },
    step(dt, params) {
      const cfg = getDecayCfg(params);
      if (cfg.sig !== lastSig) {
        initDecay(cfg);
      }
      const lambda = Math.LN2 / Math.max(0.5, cfg.halfLife);
      const pStep = 1 - Math.exp(-lambda * dt);

      t += dt;
      if (totalN === GRID_CELLS) {
        let alive = 0;
        for (let i = 0; i < GRID_CELLS; i++) {
          if (!gridDecayed[i]) {
            if (rand() < pStep) {
              gridDecayed[i] = true;
            } else {
              alive += 1;
            }
          }
        }
        aliveN = alive;
      } else {
        // Exact stochastic Bernoulli trials across all N = 1 000 or 10 000 individual nuclei!
        let decays = 0;
        for (let i = 0; i < aliveN; i++) {
          if (rand() < pStep) decays += 1;
        }
        aliveN = Math.max(0, aliveN - decays);
        // Sync 144 visual grid cells proportionally to live surviving fraction
        const targetAliveCells = Math.round((aliveN / totalN) * GRID_CELLS);
        let curAliveCells = 0;
        for (let i = 0; i < GRID_CELLS; i++) if (!gridDecayed[i]) curAliveCells++;
        while (curAliveCells > targetAliveCells) {
          const pick = Math.floor(rand() * GRID_CELLS);
          if (!gridDecayed[pick]) {
            gridDecayed[pick] = true;
            curAliveCells--;
          }
        }
      }

      histN.push([t, aliveN]);
      if (histN.length > 260) histN.shift();
    },
    snapshot(params) {
      const cfg = getDecayCfg(params);
      if (cfg.sig !== lastSig) {
        initDecay(cfg);
      }
      const halfLife = cfg.halfLife;
      const lambda = Math.LN2 / Math.max(0.5, halfLife);
      const bodies: SceneBody3D[] = [
        { id: 'decay-tray', kind: 'box', position: [0, 0.1, 0], scale: [5.4, 0.14, 5.4], material: 'matteObsidian' },
      ];

      for (let r = 0; r < GRID_N; r++) {
        for (let c = 0; c < GRID_N; c++) {
          const idx = r * GRID_N + c;
          const isDecayed = gridDecayed[idx];
          bodies.push({
            id: `nuc-${idx}`,
            kind: 'sphere',
            position: [(c - (GRID_N - 1) / 2) * 0.42, isDecayed ? 0.28 : 0.46, (r - (GRID_N - 1) / 2) * 0.42],
            scale: isDecayed ? [0.11, 0.11, 0.11] : [0.15, 0.15, 0.15],
            material: isDecayed ? 'darkSteel' : 'glow:electric',
          });
        }
      }

      const xMax = Math.max(15, t + 1);
      const theoryPts: Array<[number, number]> = [];
      for (let tt = 0; tt <= xMax; tt += xMax / 70) {
        theoryPts.push([tt, totalN * Math.exp(-lambda * tt)]);
      }

      const activity = lambda * aliveN;
      const frac = Math.max(1 / totalN, aliveN / totalN);
      const realHalfLifeVal = cfg.isoKey === 'custom' ? halfLife : cfg.iso.realHalfLife;
      const modelAgeReal = -Math.log(frac) / (Math.LN2 / realHalfLifeVal);

      return {
        experimentId: 'nuc-decay',
        time: t,
        bodies,
        vectors: [
          {
            id: 'decay-act',
            origin: [0, 0.6, 0],
            dir: [0, 1, 0],
            length: Math.max(0.25, Math.min(2.2, (aliveN / totalN) * 2.0)),
            accent: 'lorentz',
            label: 'A(t) = \\lambda N(t)',
            layer: 'fieldVectors',
            formula: 'A(t) = -\\dot{N}(t) = \\lambda \\cdot N(t)',
            magnitudeText: `${activity.toFixed(1).replace('.', ',')} Bq`,
            description: 'Momentane Aktivität (Zerfälle pro Sekunde): sinkt exakt mit derselben Halbwertszeit T_1/2 wie die Kernzahl N(t).',
          },
        ],
        trails: [],
        annotations: [
          {
            id: 'ann-dec-grid',
            position: [0, 1.2, 2.4],
            title: `Monte-Carlo (${totalN.toLocaleString('de-DE')} Kerne · Lauf #${cfg.runSeed})`,
            detail: `Nuklid ${cfg.iso.label}: statistische Schwankung $\\propto 1/\\sqrt{N_0}$ sinkt stark bei $N_0 = 10\\,000$.`,
          },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [4.2, 5.2, 5.6], target: [0, 0.4, 0] },
          { id: 'top', label: 'Draufsicht', position: [0, 7.6, 0.01], target: [0, 0.3, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Gitterbreite', yAxis: '+y: Aktivität A(t)', zAxis: '+z: Gittertiefe' },
        view2D: {
          kind: 'nuclide',
          title: `2D-Nuklidkarte (${cfg.iso.label} · Stabilitätslinie)`,
          selectedZ: cfg.iso.Z,
          selectedN: cfg.iso.N,
          nuclideLabel: `${cfg.iso.label} (T½ = ${realHalfLifeVal} ${cfg.iso.realUnit})`,
          bindPerNucMeV: cfg.iso.bindPerNucMeV,
          massDefectU: cfg.iso.massDefectU,
        },
        plot: {
          title: `Radioaktiver Zerfall N(t) = N₀ · e^(−λ·t) (N₀ = ${totalN.toLocaleString('de-DE')}, Lauf #${cfg.runSeed})`,
          xLabel: 'Zeit t [s]',
          yLabel: 'Mutterkerne N(t)',
          xMin: 0,
          xMax,
          yMin: 0,
          yMax: totalN * 1.06,
          cursorX: halfLife,
          series: [
            { id: 'decay-theo', label: 'Theorie N₀·e^(−λt)', accent: 'magnetic', points: theoryPts },
            { id: 'decay-mc', label: `Monte-Carlo N(t) (Lauf #${cfg.runSeed})`, accent: 'electric', points: histN },
          ],
        },
        readouts: [
          { label: 'Mutterkerne $N(t)$', value: `${aliveN.toLocaleString('de-DE')} / ${totalN.toLocaleString('de-DE')}`, unit: '', accent: 'electric' },
          { label: 'Zerfallskonstante $\\lambda$', value: lambda.toFixed(3).replace('.', ','), unit: '1/s', accent: 'magnetic' },
          { label: 'Aktivität $A(t)$', value: activity.toFixed(1).replace('.', ','), unit: 'Bq', accent: 'lorentz' },
          { label: `${cfg.isoKey === 'custom' ? 'Modellzeit' : 'Nuklid-Alter'} (${cfg.isoKey})`, value: modelAgeReal >= 100 ? `${Math.round(modelAgeReal)}` : modelAgeReal.toFixed(2).replace('.', ','), unit: cfg.iso.realUnit, accent: 'motion' },
        ],
        causalStepIndex: t < halfLife ? 1 : t < 2 * halfLife ? 2 : 3,
        statusText: `${cfg.iso.label} ($T_{1/2} = ${realHalfLifeVal}\\,\\text{${cfg.iso.realUnit}}$): nach $t = ${t.toFixed(1).replace('.', ',')}\\,\\text{s}$ (${(t / halfLife).toFixed(2).replace('.', ',')} HWZ, Lauf #${cfg.runSeed}) leben noch ${aliveN.toLocaleString('de-DE')} von ${totalN.toLocaleString('de-DE')} Kernen (${((aliveN / totalN) * 100).toFixed(1).replace('.', ',')} %).`,
        metrics: { alive: aliveN, total: totalN, halfLife, t, frac: aliveN / totalN, runSeed: cfg.runSeed },
      };
    },
  };
}

/**
 * Exact Bethe-Weizsäcker semi-empirical mass formula (SEMF) including volume,
 * surface, Coulomb, asymmetry, and even/odd pairing terms (MeV).
 */
function betheWeizsaeckerPerNucleonMeV(Z: number, A: number): number {
  if (A <= 1) return 0;
  const N = A - Z;
  const aV = 15.75;
  const aS = 17.8;
  const aC = 0.711;
  const aA = 23.7;
  const aP = 11.18;
  const pairing =
    A % 2 === 1 ? 0 : Z % 2 === 0 && N % 2 === 0 ? aP / Math.sqrt(A) : -aP / Math.sqrt(A);
  const eBind =
    aV * A -
    aS * Math.pow(A, 2 / 3) -
    aC * ((Z * (Z - 1)) / Math.pow(A, 1 / 3)) -
    aA * (((A - 2 * Z) * (A - 2 * Z)) / A) +
    pairing;
  return Math.max(0, eBind / A);
}

// Compact AME2020 nuclear binding energy & mass-defect reference table
const NUCLIDES: Record<string, { name: string; Z: number; A: number; bindPerNucMeV: number; massDefectU: number }> = {
  H2: { name: 'Deuterium ²H', Z: 1, A: 2, bindPerNucMeV: 1.1123, massDefectU: 0.002388 },
  H3: { name: 'Tritium ³H', Z: 1, A: 3, bindPerNucMeV: 2.8273, massDefectU: 0.009106 },
  He4: { name: 'Helium ⁴He (doppelt magisch)', Z: 2, A: 4, bindPerNucMeV: 7.0739, massDefectU: 0.030377 },
  C12: { name: 'Kohlenstoff ¹²C', Z: 6, A: 12, bindPerNucMeV: 7.6801, massDefectU: 0.098940 },
  O16: { name: 'Sauerstoff ¹⁶O (doppelt magisch)', Z: 8, A: 16, bindPerNucMeV: 7.9762, massDefectU: 0.137005 },
  Fe56: { name: 'Eisen ⁵⁶Fe', Z: 26, A: 56, bindPerNucMeV: 8.7904, massDefectU: 0.528479 },
  Ni62: { name: 'Nickel ⁶²Ni (absolutes Maximum)', Z: 28, A: 62, bindPerNucMeV: 8.7945, massDefectU: 0.585361 },
  U235: { name: 'Uran ²³⁵U', Z: 92, A: 235, bindPerNucMeV: 7.5909, massDefectU: 1.915091 },
  U238: { name: 'Uran ²³⁸U', Z: 92, A: 238, bindPerNucMeV: 7.5701, massDefectU: 1.934242 },
};

/** 4.4 Kernenergie: U-235 Kettenreaktion, Massendefekt & Fe-56 Bindungsenergie-Kurve */
export function createFissionRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params) {
      const controlRods = num(params, 'controlRods', 0.45); // 0 = raus (überkritisch), 1 = drin (unterkritisch)
      const moderator = bool(params, 'moderator', true);
      const nuclideKey = str(params, 'nuclide', 'U235');
      const nuc = NUCLIDES[nuclideKey] ?? NUCLIDES.U235;

      // Multiplication factor k_eff
      const kBase = moderator ? 1.85 : 0.55;
      const kEff = Math.max(0.15, kBase * (1 - controlRods * 0.82));
      const eBindTotalMeV = nuc.bindPerNucMeV * nuc.A;

      const bodies: SceneBody3D[] = [
        // Hollow auto-fading reactor pressure vessel + crisp glass rim rings
        {
          id: 'vessel',
          kind: 'hollowCylinder',
          position: [0, 1.8, 0],
          scale: [2.5, 3.6, 2.5],
          material: moderator ? 'dielectricGlass' : 'labGlass',
          geo: { innerRadius: 0.94 },
          layer: 'housing',
          autoFade: { focusPoint: [0, 1.8, 0], nearDist: 2.0, farDist: 5.5, minOpacity: 0.11 },
        },
        {
          id: 'vessel-rim-top',
          kind: 'torus',
          position: [0, 3.58, 0],
          rotation: [Math.PI / 2, 0, 0],
          scale: [2.5, 2.5, 0.1],
          material: 'labGlassRim',
          layer: 'housing',
        },
        {
          id: 'vessel-rim-bot',
          kind: 'torus',
          position: [0, 0.06, 0],
          rotation: [Math.PI / 2, 0, 0],
          scale: [2.5, 2.5, 0.12],
          material: 'labGlassRim',
          layer: 'housing',
        },
        // Control rods descending from top
        {
          id: 'rod-1',
          kind: 'cylinder',
          position: [-0.9, 3.8 - controlRods * 1.9, 0],
          scale: [0.16, 2.6, 0.16],
          material: 'darkSteel',
        },
        {
          id: 'rod-2',
          kind: 'cylinder',
          position: [0.9, 3.8 - controlRods * 1.9, 0],
          scale: [0.16, 2.6, 0.16],
          material: 'darkSteel',
        },
      ];

      // 3 generations of U-235 nuclei splitting
      const cycle = (t * 0.55) % 1;
      const uPos: Vec3[] = [
        [-1.4, 1.8, 0],
        [0.0, 2.5, 0.6],
        [0.0, 1.1, -0.6],
        [1.4, 2.8, 0.9],
        [1.4, 1.8, 0],
        [1.4, 0.8, -0.9],
      ];

      uPos.forEach((pos, idx) => {
        const gen = idx === 0 ? 0 : idx <= 2 ? 1 : 2;
        const splitTime = gen * 0.28 + 0.12;
        const activeGen = gen === 0 || (gen === 1 && kEff > 0.6) || (gen === 2 && kEff > 0.95);
        const hasSplit = activeGen && cycle > splitTime;

        if (!hasSplit) {
          bodies.push({
            id: `u235-${idx}`,
            kind: 'sphere',
            position: pos,
            scale: [0.28, 0.28, 0.28],
            material: 'accent:electric',
          });
        } else {
          const sep = Math.min(0.45, (cycle - splitTime) * 1.1);
          // Ba-141 & Kr-92 fission fragments
          bodies.push(
            {
              id: `frag-a-${idx}`,
              kind: 'sphere',
              position: [pos[0], pos[1] + sep, pos[2]],
              scale: [0.19, 0.19, 0.19],
              material: 'accent:positive',
            },
            {
              id: `frag-b-${idx}`,
              kind: 'sphere',
              position: [pos[0], pos[1] - sep, pos[2]],
              scale: [0.16, 0.16, 0.16],
              material: 'accent:magnetic',
            }
          );
        }
      });

      // Thermal/fast neutrons flying between generations
      for (let i = 0; i < 6; i++) {
        const p = (cycle * 1.4 + i * 0.16) % 1;
        bodies.push({
          id: `neutron-${i}`,
          kind: 'sphere',
          position: [-2.4 + p * 4.4, 1.8 + Math.sin(i * 2.1 + p * 4) * 0.9, Math.cos(i * 1.7) * 0.6],
          scale: [0.09, 0.09, 0.09],
          material: moderator ? 'glow:motion' : 'glow:neutral',
        });
      }

      // Exact Bethe-Weizsäcker SEMF curve along valley of beta stability + AME2020 reference peaks
      const bindCurve: Array<[number, number]> = [
        [2, NUCLIDES.H2.bindPerNucMeV],
        [3, NUCLIDES.H3.bindPerNucMeV],
        [4, NUCLIDES.He4.bindPerNucMeV],
        [12, NUCLIDES.C12.bindPerNucMeV],
        [16, NUCLIDES.O16.bindPerNucMeV],
      ];
      for (let A = 20; A <= 240; A += 4) {
        const zOpt = Math.max(1, Math.round(A / (2 + 0.0157 * Math.pow(A, 2 / 3))));
        bindCurve.push([A, betheWeizsaeckerPerNucleonMeV(zOpt, A)]);
      }
      const amePoints: Array<[number, number]> = Object.values(NUCLIDES)
        .sort((a, b) => a.A - b.A)
        .map((n) => [n.A, n.bindPerNucMeV]);

      const regime = kEff < 0.94 ? 'unterkritisch' : kEff > 1.06 ? 'überkritisch' : 'kritisch (≈ 1)';

      return {
        experimentId: 'nuc-fission',
        time: t,
        bodies,
        vectors: [
          {
            id: 'fis-n-v',
            origin: [-2.2, 1.8, 0],
            dir: [1, 0, 0],
            length: moderator ? 0.72 : 1.35,
            accent: 'motion',
            label: moderator ? '\\vec{v}_{n,\\text{therm}}' : '\\vec{v}_{n,\\text{schnell}}',
            layer: 'kinematicVectors',
            formula: '^{235}\\text{U} + \\text{n} \\to {}^{141}\\text{Ba} + {}^{92}\\text{Kr} + 3\\,\\text{n} + 200\\,\\text{MeV}',
            magnitudeText: moderator ? 'thermisch (k = ' + kEff.toFixed(2).replace('.', ',') + ')' : 'schnell (zu rasch!)',
            description: moderator
              ? 'Vom Moderator abgebremste thermische Neutronen werden von U-235 sehr effektiv eingefangen und halten die Kettenreaktion aufrecht.'
              : 'Ohne Moderator sind die Neutronen zu schnell und fliegen an U-235 vorbei — die Kettenreaktion erlischt.',
          },
        ],
        trails: [],
        annotations: [
          { id: 'ann-fis-rods', position: [-0.9, 4.1 - controlRods * 1.4, 0], title: 'Steuerstäbe (Bor/Cadmium)', detail: 'Absorbieren überschüssige Neutronen und regeln den Multiplikationsfaktor $k_{\\text{eff}}$ exakt auf $1{,}00$.' },
          { id: 'ann-fis-u', position: [-1.4, 2.35, 0], title: 'Uran-235 Spaltkern', detail: 'Beim Spalten steigt die Bindungsenergie pro Nukleon von $7{,}59$ auf $\\sim 8{,}5\\,\\text{MeV}$ — Massendefekt liefert $\\sim 200\\,\\text{MeV}$.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.6, 3.8, 7.6], target: [0, 1.9, 0] },
          { id: 'core', label: 'Spaltzone', position: [0.4, 2.1, 3.6], target: [0, 1.8, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Neutronenfluss', yAxis: '+y: Steuerstäbe', zAxis: '+z: Reaktortiefe' },
        view2D: {
          kind: 'nuclide',
          title: '2D-Nuklidkarte (Z vs. N · Stabilitätslinie & Zerfallsarten)',
          selectedZ: nuc.Z,
          selectedN: nuc.A - nuc.Z,
          nuclideLabel: nuc.name,
          bindPerNucMeV: nuc.bindPerNucMeV,
          massDefectU: nuc.massDefectU,
        },
        plot: {
          title: 'Mittlere Bindungsenergie pro Nukleon E_B / A (Bethe-Weizsäcker & AME2020)',
          xLabel: 'Massenzahl A',
          yLabel: 'E_B / A [MeV]',
          xMin: 0,
          xMax: 245,
          yMin: 0,
          yMax: 9.6,
          cursorX: nuc.A,
          series: [
            { id: 'bw-semf', label: 'Bethe-Weizsäcker (SEMF)', accent: 'electric', points: bindCurve },
            { id: 'ame2020', label: 'AME2020-Referenznuklide', accent: 'magnetic', points: amePoints },
          ],
        },
        statusBadge: kEff < 0.94
          ? { label: 'Unterkritisch (k < 1)', detail: 'Kettenreaktion klingt ab', tone: 'neutral' }
          : kEff > 1.06
            ? { label: 'Überkritisch (k > 1)', detail: 'Neutronenfluss steigt exponentiell!', tone: 'alert' }
            : { label: 'Kritisch (k ≈ 1)', detail: 'Stationärer Reaktorbetrieb', tone: 'ok' },
        readouts: [
          { label: 'Multiplikationsfaktor k', value: kEff.toFixed(2), unit: regime, accent: kEff > 1.06 ? 'lorentz' : kEff < 0.94 ? 'magnetic' : 'motion' },
          { label: `Nuklid ${nuc.name}`, value: `${nuc.bindPerNucMeV.toFixed(2)}`, unit: 'MeV/Nukleon', accent: 'electric' },
          { label: 'Massendefekt Δm', value: nuc.massDefectU.toFixed(4), unit: 'u', accent: 'positive' },
          { label: 'Bindungsenergie E_B', value: eBindTotalMeV.toFixed(1), unit: 'MeV', accent: 'forceEl' },
        ],
        causalStepIndex: kEff < 0.94 ? 1 : kEff > 1.06 ? 3 : 2,
        statusText: `U-235 → Ba + Kr + 3 n + ~200 MeV. Zustand: ${regime}. Fusion (links von Fe-56) und Spaltung (rechts von Fe-56) erhöhen E_B/A!`,
        metrics: { kEff, bindPerNuc: nuc.bindPerNucMeV, massDefectU: nuc.massDefectU },
      };
    },
  };
}

/** 4.4 Kernfusion (D-T-Reaktion, Coulomb-Wall, Quanten-Tunneleffekt & Magnetischer Tokamak-Einschluss!) */
export function createNuclearFusionRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params) {
      const tempMK = num(params, 'tempMK', 150); // Plasma temperature in Megakelvin (10..300 MK)
      const bTorT = num(params, 'bToroidal', 5.3); // Tokamak magnetic field in Tesla (ITER ~ 5.3 T)
      const density = num(params, 'density', 1.0); // Relative plasma density (10^20 m^-3)

      // Exact D-T mass defect: m(2H) + m(3H) - m(4He) - m(n)
      // 2.014102 + 3.016049 - 4.002603 - 1.008665 = 0.018883 u -> Q = 17.589 MeV!
      const deltaMU = 2.014102 + 3.016049 - 4.002603 - 1.008665;
      const qValueMeV = deltaMU * 931.494; // 17.59 MeV (3.52 MeV He-4 + 14.07 MeV n)
      const eThermalKeV = tempMK * 0.08617; // k_B * T in keV (150 MK ≈ 12.9 keV)
      const coulombBarrierKeV = 400; // ~0.4 MeV classical barrier at r ≈ 3.6 fm

      // Smooth physical D-T fusion power density at constant plasma pressure: P_fus ∝ <σv>(T) / T²
      // Peaks smoothly around T ≈ 160–180 MK (~14–15.5 keV, ITER window) with zero clamp plateau!
      const evalDtEfficiency = (tmMK: number): number => {
        const tk = Math.max(0.5, tmMK * 0.08617);
        const raw = Math.pow(tk, -8 / 3) * Math.exp(-19.94 / Math.pow(tk, 1 / 3));
        const peakTk = Math.pow(19.94 / 8, 3);
        const peakRaw = Math.pow(peakTk, -8 / 3) * Math.exp(-19.94 / Math.pow(peakTk, 1 / 3));
        return Math.min(100, (raw / peakRaw) * 100);
      };
      const reactivityRel = evalDtEfficiency(tempMK);
      const confinementQuality = Math.min(1.5, (bTorT / 5.3) * density);
      const fusionPowerMW = Math.max(0, reactivityRel * confinementQuality * 5.6);
      const ignited = fusionPowerMW >= 260 && bTorT >= 4.0;

      const cy = 1.65;
      const majorR = 2.55;
      const cycle = (t * 0.65) % 1;

      const bodies: SceneBody3D[] = [
        // Tokamak pedestal flush on y = 0
        { id: 'fus-base', kind: 'cylinder', position: [0, 0.1, 0], scale: [3.4, 0.2, 3.4], material: 'bakeliteDark', layer: 'apparatus' },
        // Central solenoid transformer column
        { id: 'fus-solenoid', kind: 'cylinder', position: [0, cy, 0], scale: [0.55, 2.7, 0.55], material: 'darkSteel', layer: 'apparatus' },
        {
          id: 'fus-sol-coil',
          kind: 'helix',
          position: [0, cy, 0],
          scale: [0.62, 2.3, 0.62],
          material: 'brushedCopper',
          geo: { turns: 12, tubeRadius: 0.06 },
          layer: 'apparatus',
        },
        // Glowing D-T plasma torus suspended magnetically inside vacuum chamber!
        {
          id: 'fus-plasma-ring',
          kind: 'torus',
          position: [0, cy, 0],
          rotation: [Math.PI / 2, 0, 0],
          scale: [majorR, majorR, 2.6],
          material: 'plasmaGlow',
          opacity: Math.min(0.65, 0.18 + (tempMK / 300) * 0.44),
          layer: 'micro',
        },
        // Outer glass vacuum torus rim (auto-fades on zoom while keeping subtle contour!)
        {
          id: 'fus-vac-rim',
          kind: 'torus',
          position: [0, cy, 0],
          rotation: [Math.PI / 2, 0, 0],
          scale: [majorR + 0.42, majorR + 0.42, 0.22],
          material: 'labGlassRim',
          layer: 'housing',
          autoFade: { focusPoint: [majorR, cy, 0], nearDist: 1.4, farDist: 4.5, minOpacity: 0.22 },
        },
      ];

      // 8 Toroidal Field (TF) superconducting copper coils encircling the plasma torus
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const cx = Math.cos(ang) * majorR;
        const cz = Math.sin(ang) * majorR;
        bodies.push({
          id: `fus-tf-${i}`,
          kind: 'torus',
          position: [cx, cy, cz],
          rotation: [0, -ang, 0],
          scale: [0.76, 0.92, 0.9],
          material: 'brushedCopper',
          layer: 'housing',
          autoFade: { focusPoint: [majorR, cy, 0], nearDist: 1.5, farDist: 4.5, minOpacity: 0.18 },
        });
      }

      // Micro D-T Fusion Reaction Stage right at the front plasma sector (x = 0, z = majorR)!
      const rx = 0;
      const rz = majorR;
      const isBeforeFusion = cycle < 0.5;
      const fFrac = isBeforeFusion ? cycle / 0.5 : (cycle - 0.5) / 0.5;

      if (isBeforeFusion) {
        const sep = Math.max(0.08, (1 - fFrac) * 1.15);
        // Deuterium (1p + 1n) approaching from left; Tritium (1p + 2n) approaching from right
        bodies.push(
          { id: 'dt-d-p', kind: 'sphere', position: [rx - sep, cy + 0.06, rz], scale: [0.11, 0.11, 0.11], material: 'glow:positive', layer: 'micro' },
          { id: 'dt-d-n', kind: 'sphere', position: [rx - sep - 0.1, cy - 0.05, rz], scale: [0.11, 0.11, 0.11], material: 'enamelSilver', layer: 'micro' },
          { id: 'dt-t-p', kind: 'sphere', position: [rx + sep, cy + 0.06, rz], scale: [0.11, 0.11, 0.11], material: 'glow:positive', layer: 'micro' },
          { id: 'dt-t-n1', kind: 'sphere', position: [rx + sep + 0.1, cy - 0.05, rz], scale: [0.11, 0.11, 0.11], material: 'enamelSilver', layer: 'micro' },
          { id: 'dt-t-n2', kind: 'sphere', position: [rx + sep, cy - 0.08, rz + 0.09], scale: [0.11, 0.11, 0.11], material: 'enamelSilver', layer: 'micro' }
        );
      } else if (reactivityRel > 8) {
        // Successful tunnel fusion: He-4 (3.5 MeV, slower left/up) + fast neutron (14.1 MeV, fast right/up) + flash!
        const heDist = fFrac * 0.65;
        const nDist = fFrac * 1.65;
        bodies.push(
          { id: 'dt-he', kind: 'sphere', position: [rx - heDist, cy + heDist * 0.35, rz], scale: [0.17, 0.17, 0.17], material: 'glow:electric', layer: 'micro' },
          { id: 'dt-n-out', kind: 'sphere', position: [rx + nDist, cy + nDist * 0.25, rz], scale: [0.1, 0.1, 0.1], material: 'glow:motion', layer: 'micro' }
        );
        if (fFrac < 0.28) {
          bodies.push({
            id: 'dt-flash',
            kind: 'sphere',
            position: [rx, cy, rz],
            scale: [0.22 + fFrac * 0.9, 0.22 + fFrac * 0.9, 0.22 + fFrac * 0.9],
            material: 'phosphorGlowHalo',
            opacity: Math.max(0.08, 0.55 - fFrac * 1.8),
            layer: 'micro',
          });
        }
      } else {
        // Too cold -> Coulomb repulsion bounces D and T back without fusing!
        const sep = 0.24 + fFrac * 0.95;
        bodies.push(
          { id: 'dt-d-p', kind: 'sphere', position: [rx - sep, cy, rz], scale: [0.12, 0.12, 0.12], material: 'glow:positive', layer: 'micro' },
          { id: 'dt-t-p', kind: 'sphere', position: [rx + sep, cy, rz], scale: [0.13, 0.13, 0.13], material: 'glow:positive', layer: 'micro' }
        );
      }

      // Helical magnetic confinement field line winding around torus
      const helixPts: Vec3[] = [];
      for (let i = 0; i <= 96; i++) {
        const u = (i / 96) * Math.PI * 2;
        const twist = u * 4 + t * 1.5;
        const rLocal = 0.42;
        const rTot = majorR + rLocal * Math.cos(twist);
        helixPts.push([rTot * Math.cos(u), cy + rLocal * Math.sin(twist), rTot * Math.sin(u)]);
      }

      // Smooth constant-pressure D-T fusion efficiency curve <σv>/T² (no hard clamp plateau!)
      const reactCurve: Array<[number, number]> = [];
      for (let tm = 10; tm <= 300; tm += 5) {
        reactCurve.push([tm, evalDtEfficiency(tm)]);
      }

      const vectors: Vector3D[] = [
        {
          id: 'fus-b-tor',
          origin: [majorR, cy + 0.95, 0],
          dir: [0, 0, -1],
          length: Math.min(1.6, 0.4 + bTorT * 0.18),
          accent: 'magnetic',
          label: '\\vec{B}_{\\text{Tor}}',
          layer: 'fieldVectors',
          formula: 'r_{\\text{L}} = \\frac{m v_\\perp}{q B}',
          magnitudeText: `${bTorT.toFixed(1).replace('.', ',')} T`,
          description: 'Starkes toroidales Magnetfeld zwingt das 150-MK-Plasma auf helikale Bahnen, sodass es keine Gefäßwand berührt.',
        },
        {
          id: 'fus-fc-l',
          origin: [rx - 0.35, cy + 0.35, rz],
          dir: [-1, 0, 0],
          length: 0.58,
          accent: 'lorentz',
          label: '\\vec{F}_{\\text{C}}',
          layer: 'forceVectors',
          formula: 'E_{\\text{C}} = \\frac{e^2}{4\\pi \\varepsilon_0 r} \\approx 400\\,\\text{keV}',
          magnitudeText: `Wall ≈ ${coulombBarrierKeV} keV`,
          description: 'Elektrostatische Coulomb-Abstoßung zwischen den positiv geladenen Kernen — nur durch Hitze + Quanten-Tunneleffekt überwindbar!',
        },
        {
          id: 'fus-n-v',
          origin: [rx + 0.35, cy + 0.35, rz],
          dir: [1, 0.25, 0],
          length: reactivityRel > 8 ? 0.95 : 0.01,
          accent: 'motion',
          label: 'n\\;(14{,}1\\,\\text{MeV})',
          layer: 'kinematicVectors',
          formula: '^{2}\\text{H} + {}^{3}\\text{H} \\to {}^{4}\\text{He} + \\text{n} + 17{,}59\\,\\text{MeV}',
          magnitudeText: `Q = ${qValueMeV.toFixed(2).replace('.', ',')} MeV`,
          description: 'Das ungeladene 14,1-MeV-Neutron verlässt das Magnetfeld und erhitzt den Brutmantel (Blanket) zur Stromerzeugung.',
        },
      ];

      return {
        experimentId: 'nuc-fusion',
        time: t,
        bodies,
        vectors,
        trails: [{ id: 'fus-mag-helix', points: helixPts, accent: 'magnetic', layer: 'fieldVectors' }],
        annotations: [
          { id: 'ann-fus-dt', position: [rx, cy + 0.9, rz], title: 'D-T-Fusionszone ($Q = 17{,}59\\,\\text{MeV}$)', detail: `Thermische Energie $k_{\\text{B}} T = ${eThermalKeV.toFixed(1).replace('.', ',')}\\,\\text{keV}$ liegt unter dem Coulomb-Wall ($400\\,\\text{keV}$) — erst der Quanten-Tunneleffekt zündet die Verschmelzung!`, focusPresetId: 'collision' },
          { id: 'ann-fus-tf', position: [majorR + 0.25, cy + 1.55, -0.85], title: `Supraleitende Toroidspulen ($B = ${bTorT.toFixed(1).replace('.', ',')}\\,\\text{T}$)`, detail: 'Magnetischer Käfig (Tokamak-Prinzip): hält das ionisierte Plasma berührungsfrei in der Schwebe.', focusPresetId: 'overview' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt (Tokamak)', position: [3.2, 4.6, 6.8], target: [0, cy, 0] },
          { id: 'collision', label: 'D-T-Stoß (Detail)', position: [0.3, cy + 0.6, rz + 2.3], target: [rx, cy, rz] },
          { id: 'top', label: 'Draufsicht', position: [0, 8.2, 0.01], target: [0, cy, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Torus-Ebene', yAxis: '+y: Solenoid-Achse', zAxis: '+z: D-T-Reaktionszone' },
        plot: {
          title: 'D-T-Fusionsleistungsdichte ⟨σv⟩/T² — Gamow-Optimum (~160–180 MK)',
          xLabel: 'Plasmatemperatur T [MK]',
          yLabel: 'Fusions-Effizienz [%]',
          xMin: 10,
          xMax: 300,
          yMin: 0,
          yMax: 108,
          cursorX: tempMK,
          series: [{ id: 'dt-react', label: 'D-T-Leistungsdichte ⟨σv⟩/T²', accent: 'electric', points: reactCurve }],
        },
        statusBadge: ignited
          ? { label: 'Plasma gezündet (ITER-Fenster)', detail: `${fusionPowerMW.toFixed(0)} MW · B = ${bTorT.toFixed(1).replace('.', ',')} T`, tone: 'ok' }
          : reactivityRel <= 8
            ? { label: 'Zu kalt (Coulomb-Abstoßung)', detail: 'Kein Tunneln möglich', tone: 'alert' }
            : { label: 'Unter Zündschwelle', detail: bTorT < 4.0 ? 'Magnetfeld B < 4,0 T zu schwach' : 'Dichte oder T erhöhen', tone: 'warn' },
        readouts: [
          { label: 'Energiefreisetzung $Q$', value: qValueMeV.toFixed(2), unit: 'MeV', accent: 'electric' },
          { label: 'Massendefekt $\\Delta m$', value: deltaMU.toFixed(5), unit: 'u', accent: 'positive' },
          { label: 'Therm. Energie $k_{\\text{B}} T$', value: eThermalKeV.toFixed(1), unit: 'keV', accent: 'magnetic' },
          { label: 'Fusionsleistung', value: fusionPowerMW.toFixed(0), unit: ignited ? 'MW (Zündung!)' : 'MW', accent: ignited ? 'forceEl' : 'lorentz' },
        ],
        causalStepIndex: ignited ? 2 : reactivityRel > 8 ? 1 : 0,
        statusText:
          reactivityRel <= 8
            ? `Temperatur ($T = ${tempMK}\\,\\text{MK}$) zu niedrig: Coulomb-Abstoßung überwiegt — Kerne prallen ohne Fusion ab!`
            : `D-T-Fusion aktiv ($T = ${tempMK}\\,\\text{MK}$, $k_{\\text{B}} T = ${eThermalKeV.toFixed(1).replace('.', ',')}\\,\\text{keV} \\ll 400\\,\\text{keV}$): Tunneleffekt liefert $Q = ${qValueMeV.toFixed(2).replace('.', ',')}\\,\\text{MeV}$ pro Verschmelzung!`,
        metrics: { tempMK, bTorT, qValueMeV, deltaMU, fusionPowerMW, ignited: ignited ? 1 : 0 },
      };
    },
  };
}
