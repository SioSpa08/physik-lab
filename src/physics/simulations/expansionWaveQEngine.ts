import { CONST } from '../constants';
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

const ANCHOR_2D = (id: string): SceneBody3D[] => [
  { id: `${id}-2d-anchor`, kind: 'box', position: [0, 0.08, 0], scale: [1, 0.1, 1], material: 'bakeliteDark', layer: 'apparatus' },
];

// ============================================================================
// 3. SCHWINGUNGEN, WELLEN & OPTIK (+4):
//    wave-fourier, wave-fiber-optics, wave-optical-instruments, wave-brewster
// ============================================================================

/** 3.1 Fourier-Synthese & Akustik-Labor (2D-Präzision + opt-in WebAudio) */
export function createFourierRuntime(): ExperimentRuntime {
  let t = 0;

  const getHarmonics = (params: ParamValues): { preset: 'custom' | 'square' | 'sawtooth' | 'triangle' | 'pipeOpen' | 'pipeClosed'; harmonics: number[] } => {
    const raw = str(params, 'preset', 'square');
    const preset =
      raw === 'sawtooth' || raw === 'triangle' || raw === 'pipeOpen' || raw === 'pipeClosed' || raw === 'custom'
        ? raw
        : 'square';
    if (preset === 'square') return { preset, harmonics: [1, 0, 1 / 3, 0, 1 / 5, 0, 1 / 7] };
    if (preset === 'sawtooth') return { preset, harmonics: [1, -1 / 2, 1 / 3, -1 / 4, 1 / 5, -1 / 6, 1 / 7] };
    if (preset === 'triangle') return { preset, harmonics: [1, 0, -1 / 9, 0, 1 / 25, 0, -1 / 49] };
    if (preset === 'pipeOpen') return { preset, harmonics: [1, 0.65, 0.42, 0.28, 0.18, 0.11, 0.06] };
    if (preset === 'pipeClosed') return { preset, harmonics: [1, 0, 0.52, 0, 0.28, 0, 0.14] };
    return {
      preset,
      harmonics: [
        num(params, 'a1', 1.0),
        num(params, 'a2', 0.0),
        num(params, 'a3', 0.33),
        num(params, 'a4', 0.0),
        num(params, 'a5', 0.2),
        num(params, 'a6', 0.0),
        num(params, 'a7', 0.14),
      ],
    };
  };

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const f0Hz = Math.max(110, Math.min(880, num(params, 'f0Hz', 220)));
      const audioOn = bool(params, 'audioOn', false);
      const { preset, harmonics } = getHarmonics(params);

      // Compute summed waveform over 2 periods
      const pts: Array<[number, number]> = [];
      let peak = 0;
      for (let i = 0; i <= 120; i++) {
        const u = (i / 120) * 2; // 0..2 periods
        let y = 0;
        for (let k = 0; k < harmonics.length; k++) {
          y += harmonics[k] * Math.sin(2 * Math.PI * (k + 1) * u);
        }
        peak = Math.max(peak, Math.abs(y));
        pts.push([(u * 1000) / f0Hz, y]);
      }

      // Active harmonic count & pipe wavelength
      const activeCount = harmonics.filter((a) => Math.abs(a) > 0.01).length;
      const lambdaSoundCm = (343 / f0Hz) * 100;
      const pipeLenCm = preset === 'pipeClosed' ? lambdaSoundCm / 4 : lambdaSoundCm / 2;

      return {
        experimentId: 'wave-fourier',
        time: t,
        bodies: ANCHOR_2D('wave-fourier'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'Fourier-Synthesizer', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'spec', label: 'Spektrum', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'Zeit t [ms] / Harmonische n', yAxis: 'Amplitude y(t)' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'expansion2D',
          title: 'Fourier-Synthese & Akustik-Labor (Obertöne & Pfeifen-Resonanz)',
          variant: 'fourier',
          fourier: { preset, f0Hz, harmonics, audioOn, time: t },
        },
        statusBadge: {
          label: audioOn ? `WebAudio aktiv (${f0Hz} Hz · ${activeCount} Harmonische)` : `Synthese (${activeCount} Harmonische · f₀ = ${f0Hz} Hz)`,
          detail: preset === 'pipeClosed' ? `Gedackte Pfeife: nur ungerade Obertöne (L = λ/4 = ${pipeLenCm.toFixed(1).replace('.', ',')} cm)` : `Grundwellenlänge λ₀ = ${lambdaSoundCm.toFixed(1).replace('.', ',')} cm`,
          tone: audioOn ? 'ok' : 'neutral',
        },
        plot: {
          title: 'Harmonisches Amplitudenspektrum |a_n|',
          xLabel: 'Harmonische n',
          yLabel: 'Amplitude |a_n|',
          xMin: 0,
          xMax: 8,
          yMin: 0,
          yMax: 1.1,
          series: [],
          bars: harmonics.map((a, idx) => ({
            label: `${idx + 1}f₀`,
            value: Math.abs(a),
            max: 1.0,
            accent: idx === 0 ? 'electric' : idx % 2 === 0 ? 'magnetic' : 'motion',
          })),
        },
        readouts: [
          { label: 'f₀', value: f0Hz.toFixed(0), unit: 'Hz', accent: 'electric' },
          { label: 'T₀', value: (1000 / f0Hz).toFixed(2).replace('.', ','), unit: 'ms', accent: 'magnetic' },
          { label: 'λ_Schall', value: lambdaSoundCm.toFixed(1).replace('.', ','), unit: 'cm', accent: 'motion' },
          { label: 'y_max', value: peak.toFixed(2).replace('.', ','), unit: 'rel.', accent: 'neutral' },
        ],
        causalStepIndex: activeCount >= 4 ? 2 : 1,
        statusText: `Fourier-Summe aus ${activeCount} Teilschwingungen (f₀ = ${f0Hz} Hz, ${preset === 'pipeClosed' ? 'nur 1f₀, 3f₀, 5f₀…' : 'alle Obertöne'})`,
        metrics: { f0Hz, activeCount, peak },
      };
    },
  };
}

/** 3.2 Totalreflexion & Glasfaser (LWL) (2D-Präzision + Maus-Drag für Einfallswinkel) */
export function createFiberOpticsRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const nCore = Math.max(1.42, Math.min(1.8, num(params, 'nCore', 1.52)));
    const nClad = Math.max(1.0, Math.min(nCore - 0.02, num(params, 'nClad', 1.44)));
    const angleIncDeg = Math.max(2, Math.min(48, num(params, 'angleIncDeg', 14)));
    // Core-cladding boundary incidence angle theta_wall = 90 - theta_core
    const sinCore = Math.sin((angleIncDeg * Math.PI) / 180) / nCore; // refracted entry into core from air
    const thetaCoreRad = Math.asin(Math.min(0.999, sinCore));
    const thetaWallDeg = 90 - (thetaCoreRad * 180) / Math.PI;
    const critAngleDeg = (Math.asin(Math.min(0.999, nClad / nCore)) * 180) / Math.PI;
    const isTir = thetaWallDeg >= critAngleDeg;
    const numericalAperture = Math.sqrt(Math.max(0, nCore * nCore - nClad * nClad));
    const maxAcceptDeg = (Math.asin(Math.min(1, numericalAperture)) * 180) / Math.PI;
    const bounces = isTir ? Math.max(1, Math.min(16, Math.round(8 * Math.tan(thetaCoreRad)))) : 1;
    // Modal dispersion per km: Δt/L = (n_core / c) * (n_core / n_clad - 1) [ns/km]
    const modalDispNsKm = ((nCore / CONST.c) * (nCore / nClad - 1)) * 1e12;
    return { nCore, nClad, angleIncDeg, thetaWallDeg, critAngleDeg, isTir, numericalAperture, maxAcceptDeg, bounces, modalDispNsKm };
  };

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    onPointer2D(ev, params) {
      if (ev.type === 'down' || ev.dragging) {
        // Drag vertically near fiber entrance (left side) to vary launch angle smoothly!
        const dy = Math.abs(ev.normY - 0.5);
        const angle = Math.round(Math.max(2, Math.min(48, dy * 110)));
        return { ...params, angleIncDeg: angle };
      }
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      const dispPts: Array<[number, number]> = [];
      for (let i = 0; i <= 40; i++) {
        const ang = 2 + (i / 40) * 46;
        const sc = Math.sin((ang * Math.PI) / 180) / c.nCore;
        const tc = Math.asin(Math.min(0.999, sc));
        const extraPath = 1 / Math.cos(tc) - 1;
        const dtNs = ((c.nCore / CONST.c) * extraPath) * 1e12;
        dispPts.push([ang, dtNs]);
      }

      return {
        experimentId: 'wave-fiber-optics',
        time: t,
        bodies: ANCHOR_2D('wave-fiber-optics'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'Glasfaser 2D', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'tir', label: 'Totalreflexion', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'Faserachse [m]', yAxis: 'Kern / Mantel' },
        defaultView: '2d',
        only2D: true,
        interactive2DHint: 'Ziehen (vertikal): Laser-Einkoppelwinkel α ändern',
        view2D: {
          kind: 'expansion2D',
          title: 'Lichtwellenleiter (LWL): Totalreflexion, Akzeptanzkegel & Modendispersion',
          variant: 'fiberOptics',
          fiberOptics: {
            nCore: c.nCore,
            nClad: c.nClad,
            angleIncDeg: c.angleIncDeg,
            critAngleDeg: c.critAngleDeg,
            isTir: c.isTir,
            bounces: c.bounces,
            modalDispNsKm: c.modalDispNsKm,
            numericalAperture: c.numericalAperture,
            time: t,
          },
        },
        statusBadge: c.isTir
          ? { label: `Totalreflexion! θ_Wand = ${c.thetaWallDeg.toFixed(1).replace('.', ',')}° ≥ θ_krit (${c.critAngleDeg.toFixed(1).replace('.', ',')}°)`, detail: `NA = ${c.numericalAperture.toFixed(2).replace('.', ',')} · Max. Akzeptanz ${c.maxAcceptDeg.toFixed(1).replace('.', ',')}°`, tone: 'ok' }
          : { label: `Strahlverlust! θ_Wand = ${c.thetaWallDeg.toFixed(1).replace('.', ',')}° < θ_krit (${c.critAngleDeg.toFixed(1).replace('.', ',')}°)`, detail: 'Licht bricht in den Mantel aus!', tone: 'alert' },
        plot: {
          title: 'Laufzeitverzögerung (Modendispersion) pro km Faser',
          xLabel: 'Einkoppelwinkel α [°]',
          yLabel: 'Δt / L [ns/km]',
          xMin: 0,
          xMax: 48,
          yMin: 0,
          yMax: Math.max(80, c.modalDispNsKm * 1.4),
          cursorX: c.angleIncDeg,
          series: [{ id: 'disp', label: 'Modendispersion Δt/L', accent: 'electric', points: dispPts }],
        },
        readouts: [
          { label: 'θ_krit', value: c.critAngleDeg.toFixed(1).replace('.', ','), unit: '°', accent: 'electric' },
          { label: 'NA', value: c.numericalAperture.toFixed(3).replace('.', ','), unit: '', accent: 'magnetic' },
          { label: 'α_max', value: c.maxAcceptDeg.toFixed(1).replace('.', ','), unit: '°', accent: 'motion' },
          { label: 'Δt/L', value: c.modalDispNsKm.toFixed(1).replace('.', ','), unit: 'ns/km', accent: 'lorentz' },
        ],
        causalStepIndex: c.isTir ? 2 : 1,
        statusText: `n_Kern = ${c.nCore.toFixed(2).replace('.', ',')}, n_Mantel = ${c.nClad.toFixed(2).replace('.', ',')} → θ_krit = ${c.critAngleDeg.toFixed(1).replace('.', ',')}°`,
        metrics: { critAngleDeg: c.critAngleDeg, isTir: c.isTir ? 1 : 0, numericalAperture: c.numericalAperture },
      };
    },
  };
}

/** 3.3 Optische Instrumente & Rayleigh-Auflösung (2D-Präzision + Maus-Drag für Sternabstand) */
export function createOpticalInstrumentsRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const raw = str(params, 'mode', 'rayleigh');
    const mode = raw === 'telescope' ? 'telescope' : raw === 'microscope' ? 'microscope' : 'rayleigh';
    const apertureMm = Math.max(20, Math.min(300, num(params, 'apertureMm', 100)));
    const lambdaNm = Math.max(400, Math.min(700, num(params, 'lambdaNm', 550)));
    const starSepArcsec = Math.max(0.2, Math.min(8.0, num(params, 'starSepArcsec', 1.8)));
    const fObjMm = Math.max(50, Math.min(1200, num(params, 'fObjMm', 600)));
    const fEyeMm = Math.max(5, Math.min(50, num(params, 'fEyeMm', 20)));
    // Exact Rayleigh criterion: sin(alpha) = 1.22 * lambda / D -> in arcseconds (* 206265)
    const rayleighRad = (1.22 * (lambdaNm * 1e-9)) / (apertureMm * 1e-3);
    const rayleighArcsec = rayleighRad * 206264.8;
    const resolved = starSepArcsec >= rayleighArcsec;
    const magnification =
      mode === 'microscope'
        ? (160 / Math.max(2, fObjMm * 0.02)) * (250 / fEyeMm)
        : fObjMm / fEyeMm;
    const na = Math.min(0.95, 0.25 + ((apertureMm - 20) / 280) * 0.7);
    const abbeNm = lambdaNm / (2 * na);
    return { mode, apertureMm, lambdaNm, starSepArcsec, rayleighArcsec, resolved, fObjMm, fEyeMm, magnification, na, abbeNm } as const;
  };

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    onPointer2D(ev, params) {
      if (ev.type === 'down' || ev.dragging) {
        const sep = Math.round(Math.max(0.2, Math.min(8.0, Math.abs(ev.normX - 0.5) * 18)) * 10) / 10;
        return { ...params, starSepArcsec: sep };
      }
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      // True cylindrical Bessel function J_1(x) (exact first zero at 3.831706 -> Rayleigh 1.22*lambda/D!)
      const besselJ1 = (x: number): number => {
        const ax = Math.abs(x);
        if (ax < 1e-6) return 0.5 * x;
        if (ax < 8.0) {
          const half = 0.5 * ax;
          let term = half;
          let sum = term;
          for (let k = 1; k <= 16; k++) {
            term *= -(half * half) / (k * (k + 1));
            sum += term;
            if (Math.abs(term) < 1e-12) break;
          }
          return x < 0 ? -sum : sum;
        }
        const z = 8.0 / ax;
        const y = z * z;
        const p1 = 1 + y * (0.00183105 + y * (-0.00003516396496 + y * 0.000002457520174));
        const q1 = z * (0.04687499995 + y * (-0.0002002690873 + y * 0.000008449199096));
        const phi = ax - 2.356194490192345;
        const res = Math.sqrt(0.6366197723675814 / ax) * (Math.cos(phi) * p1 - Math.sin(phi) * q1);
        return x < 0 ? -res : res;
      };
      const airyPts: Array<[number, number]> = [];
      const airy = (deltaArc: number) => {
        const u = 3.83170597 * (deltaArc / Math.max(0.05, c.rayleighArcsec));
        if (Math.abs(u) < 1e-4) return 1;
        const j1 = besselJ1(u);
        return Math.min(1, Math.pow((2 * j1) / u, 2));
      };
      for (let i = -60; i <= 60; i++) {
        const xArc = (i / 60) * 6.0;
        const iTot = airy(xArc - c.starSepArcsec / 2) + airy(xArc + c.starSepArcsec / 2);
        airyPts.push([xArc, iTot]);
      }

      return {
        experimentId: 'wave-optical-instruments',
        time: t,
        bodies: ANCHOR_2D('wave-optical-instruments'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'Strahlengang & Beugung', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'airy', label: 'Airy-Scheibchen', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'Optische Achse / Winkel [″]', yAxis: 'Intensität I(α)' },
        defaultView: '2d',
        only2D: true,
        interactive2DHint: 'Ziehen (horizontal): Doppelstern-Abstand Δα verändern',
        view2D: {
          kind: 'expansion2D',
          title: c.mode === 'rayleigh' ? 'Rayleigh-Auflösungsgrenze (Beugungsscheibchen)' : c.mode === 'telescope' ? 'Kepler-Fernrohr (Strahlengang & Vergrößerung)' : 'Lichtmikroskop (Objektiv, Zwischenbild & Okular)',
          variant: 'opticalInst',
          opticalInst: { ...c },
        },
        statusBadge:
          c.mode === 'microscope'
            ? { label: `Abbe-Grenze d_min = ${c.abbeNm.toFixed(0)} nm (NA = ${c.na.toFixed(2).replace('.', ',')})`, detail: `Gesamtvergrößerung V = ${c.magnification.toFixed(0)}× · λ = ${c.lambdaNm} nm`, tone: 'ok' }
            : c.resolved
              ? { label: `Aufgelöst! Δα = ${c.starSepArcsec.toFixed(1).replace('.', ',')}″ ≥ α_min (${c.rayleighArcsec.toFixed(2).replace('.', ',')}″)`, detail: `Vergrößerung V = ${c.magnification.toFixed(0)}× · Öffnung D = ${c.apertureMm} mm`, tone: 'ok' }
              : { label: `Verschmolzen! Δα < Rayleigh-Grenze (${c.rayleighArcsec.toFixed(2).replace('.', ',')}″)`, detail: 'Öffnung D vergrößern oder kürzere Wellenlänge λ wählen!', tone: 'alert' },
        plot: {
          title: 'Überlagerte Airy-Intensität I(α) zweier Sterne (exaktes J₁)',
          xLabel: 'Winkel α [″]',
          yLabel: 'Intensität I [rel.]',
          xMin: -6,
          xMax: 6,
          yMin: 0,
          yMax: 2.1,
          series: [{ id: 'airy', label: 'I_ges(α)', accent: 'electric', points: airyPts }],
        },
        readouts:
          c.mode === 'microscope'
            ? [
                { label: 'd_Abbe', value: c.abbeNm.toFixed(0), unit: 'nm', accent: 'electric' },
                { label: 'NA', value: c.na.toFixed(2).replace('.', ','), unit: '', accent: 'motion' },
                { label: 'λ', value: c.lambdaNm.toFixed(0), unit: 'nm', accent: 'magnetic' },
                { label: 'V_ges', value: c.magnification.toFixed(0), unit: '×', accent: 'neutral' },
              ]
            : [
                { label: 'α_Rayleigh', value: c.rayleighArcsec.toFixed(2).replace('.', ','), unit: '″', accent: 'electric' },
                { label: 'Δα_Sterne', value: c.starSepArcsec.toFixed(1).replace('.', ','), unit: '″', accent: c.resolved ? 'motion' : 'lorentz' },
                { label: 'D_Öffnung', value: c.apertureMm.toFixed(0), unit: 'mm', accent: 'magnetic' },
                { label: 'V', value: c.magnification.toFixed(0), unit: '×', accent: 'neutral' },
              ],
        causalStepIndex: c.resolved ? 2 : 1,
        statusText:
          c.mode === 'microscope'
            ? `λ = ${c.lambdaNm} nm, NA = ${c.na.toFixed(2).replace('.', ',')} → d_Abbe = λ/(2·NA) = ${c.abbeNm.toFixed(0)} nm`
            : `D = ${c.apertureMm} mm, λ = ${c.lambdaNm} nm → α_min = 1,22·λ/D = ${c.rayleighArcsec.toFixed(2).replace('.', ',')}″`,
        metrics: { rayleighArcsec: c.rayleighArcsec, resolved: c.resolved ? 1 : 0, magnification: c.magnification, abbeNm: c.abbeNm },
      };
    },
  };
}

/** 3.4 Brewster-Winkel & Doppelbrechung (HD-3D Optisches Goniometer + E-Schwingungsebenen + 2D Fresnel) */
export function createBrewsterRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const n2 = Math.max(1.3, Math.min(2.4, num(params, 'n2', 1.52)));
    const incDeg = Math.max(5, Math.min(85, num(params, 'incDeg', 56.7)));
    const calcite = bool(params, 'calcite', false);
    const incRad = (incDeg * Math.PI) / 180;
    const refrRad = Math.asin(Math.min(0.999, Math.sin(incRad) / n2));
    const refrDeg = (refrRad * 180) / Math.PI;
    const brewsterDeg = (Math.atan(n2) * 180) / Math.PI;
    // Exact Fresnel intensity reflection coefficients R_par and R_perp for ALL angles (0°..90°)!
    const sinSum = Math.sin(incRad + refrRad);
    const rPerpAmp = Math.abs(sinSum) < 1e-6 ? 0 : Math.sin(incRad - refrRad) / sinSum;
    const atExactBrewster = Math.abs(incRad + refrRad - Math.PI / 2) < 1e-4;
    const tanSum = Math.tan(incRad + refrRad);
    const rParAmp = atExactBrewster ? 0 : Math.tan(incRad - refrRad) / tanSum;
    const rPerp = Math.min(1, rPerpAmp * rPerpAmp);
    const rPar = atExactBrewster ? 0 : Math.min(1, rParAmp * rParAmp);
    const atBrewster = Math.abs(incDeg - brewsterDeg) < 1.0;
    return { n2, incDeg, incRad, refrDeg, refrRad, brewsterDeg, rPar, rPerp, atBrewster, calcite };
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
      const surfY = 0.85;
      const bottomY = 0.28;
      const blockHalfX = 1.08;
      const len = 2.25;
      const inStart: Vec3 = [-Math.sin(c.incRad) * len, surfY + Math.cos(c.incRad) * len, 0];
      const reflEnd: Vec3 = [Math.sin(c.incRad) * len, surfY + Math.cos(c.incRad) * len, 0];
      // Exact Snell exit intersection inside glass/calcite block (exact 90° angle at Brewster!)
      const tExitY = (surfY - bottomY) / Math.max(0.05, Math.cos(c.refrRad));
      const tExitX = Math.sin(c.refrRad) > 1e-4 ? blockHalfX / Math.sin(c.refrRad) : 10;
      const tExit = Math.min(tExitY, tExitX);
      const refrEnd: Vec3 = [Math.sin(c.refrRad) * tExit, surfY - Math.cos(c.refrRad) * tExit, 0];

      // Pivoting goniometer arms anchored behind block at [0, surfY, -0.78] -> zero floating optics!
      const armZ = -0.78;
      const armMidIn: Vec3 = [inStart[0] * 0.5, surfY + (inStart[1] - surfY) * 0.5, armZ];
      const armMidRef: Vec3 = [reflEnd[0] * 0.5, surfY + (reflEnd[1] - surfY) * 0.5, armZ];
      const analyzerPos: Vec3 = [Math.sin(c.incRad) * 1.42, surfY + Math.cos(c.incRad) * 1.42, 0];

      const bodies: SceneBody3D[] = [
        { id: 'br-base', kind: 'cylinder', position: [0, 0.07, 0], scale: [2.4, 0.14, 2.4], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'br-gonio-scale', kind: 'ring', position: [0, 0.15, 0], rotation: [-Math.PI / 2, 0, 0], scale: [2.1, 2.1, 1], material: 'brushedAlu', layer: 'measuring' },
        { id: 'br-stage', kind: 'cylinder', position: [0, 0.21, 0], scale: [1.4, 0.14, 1.4], material: 'darkSteel', layer: 'apparatus' },
        { id: 'br-glass-block', kind: 'box', position: [0, 0.565, 0], scale: [2.2, 0.57, 1.4], material: c.calcite ? 'translucent:magnetic' : 'labGlass', opacity: 0.44, layer: 'apparatus' },
        { id: 'br-glass-frame', kind: 'box', position: [0, 0.26, 0], scale: [2.28, 0.05, 1.48], material: 'brass', layer: 'apparatus' },
        // Grounded central goniometer hub & pivoting arms behind glass block (z = -0.78)
        { id: 'br-pivot-post', kind: 'cylinder', position: [0, 0.48, armZ], scale: [0.11, 0.78, 0.11], material: 'darkSteel', layer: 'apparatus' },
        { id: 'br-pivot-hub', kind: 'cylinder', position: [0, surfY, armZ], rotation: [Math.PI / 2, 0, 0], scale: [0.22, 0.14, 0.22], material: 'brass', layer: 'apparatus' },
        { id: 'br-arm-in', kind: 'box', position: armMidIn, rotation: [0, 0, c.incRad], scale: [0.07, len, 0.06], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'br-arm-ref', kind: 'box', position: armMidRef, rotation: [0, 0, -c.incRad], scale: [0.07, len, 0.06], material: 'brushedAlu', layer: 'apparatus' },
        // Standoff struts connecting pivoting arms forward to laser, analyzer, and detector
        { id: 'br-strut-laser', kind: 'cylinder', position: [inStart[0], inStart[1], armZ * 0.5], rotation: [Math.PI / 2, 0, 0], scale: [0.05, Math.abs(armZ), 0.05], material: 'darkSteel', layer: 'apparatus' },
        { id: 'br-strut-analyzer', kind: 'cylinder', position: [analyzerPos[0], analyzerPos[1], armZ * 0.5], rotation: [Math.PI / 2, 0, 0], scale: [0.04, Math.abs(armZ), 0.04], material: 'brass', layer: 'measuring' },
        { id: 'br-strut-det', kind: 'cylinder', position: [reflEnd[0], reflEnd[1], armZ * 0.5], rotation: [Math.PI / 2, 0, 0], scale: [0.05, Math.abs(armZ), 0.05], material: 'darkSteel', layer: 'apparatus' },
        { id: 'br-laser-body', kind: 'cylinder', position: inStart, rotation: [0, 0, c.incRad], scale: [0.16, 0.52, 0.16], material: 'darkSteel', layer: 'apparatus' },
        { id: 'br-laser-tip', kind: 'cylinder', position: [-Math.sin(c.incRad) * (len - 0.28), surfY + Math.cos(c.incRad) * (len - 0.28), 0], rotation: [0, 0, c.incRad], scale: [0.09, 0.12, 0.09], material: 'glow:electric', layer: 'apparatus' },
        { id: 'br-analyzer', kind: 'hollowCylinder', position: analyzerPos, rotation: [0, 0, -c.incRad], scale: [0.28, 0.1, 0.28], material: 'brass', geo: { innerRadius: 0.72 }, layer: 'measuring' },
        { id: 'br-detector', kind: 'cylinder', position: reflEnd, rotation: [0, 0, -c.incRad], scale: [0.18, 0.36, 0.18], material: 'bakeliteDark', layer: 'measuring' },
        { id: 'br-normal-rod', kind: 'cylinder', position: [0, surfY + 0.9, 0], scale: [0.02, 1.8, 0.02], material: 'ceramicWhite', layer: 'measuring' },
        { id: 'br-hit-spot', kind: 'sphere', position: [0, surfY, 0], scale: [0.07, 0.07, 0.07], material: 'glow:electric', layer: 'micro' },
      ];

      // 3D orthogonal E-field oscillation vectors along incident (traveling IN) & reflected (traveling OUT) rays!
      const vectors: Vector3D[] = [];
      for (let i = 1; i <= 3; i++) {
        const f = i / 4;
        const px = inStart[0] * f;
        const py = surfY + (inStart[1] - surfY) * f;
        const oscIn = Math.sin(t * 4 + i * 1.2);
        const oscRef = Math.sin(t * 4 - i * 1.2);
        vectors.push({
          id: `br-in-s-${i}`,
          origin: [px, py, 0],
          dir: [0, 0, oscIn >= 0 ? 1 : -1],
          length: Math.max(0.08, Math.abs(oscIn) * 0.42),
          accent: 'magnetic',
          label: i === 2 ? '\\vec{E}_{\\perp}' : undefined,
          layer: 'fieldVectors',
          thickness: 0.75,
        });
        vectors.push({
          id: `br-in-p-${i}`,
          origin: [px, py, 0],
          dir: [Math.cos(c.incRad) * (oscIn >= 0 ? 1 : -1), Math.sin(c.incRad) * (oscIn >= 0 ? 1 : -1), 0],
          length: Math.max(0.08, Math.abs(oscIn) * 0.42),
          accent: 'electric',
          label: i === 2 ? '\\vec{E}_{\\parallel}' : undefined,
          layer: 'fieldVectors',
          thickness: 0.75,
        });
        const rx = reflEnd[0] * f;
        const ry = surfY + (reflEnd[1] - surfY) * f;
        vectors.push({
          id: `br-ref-s-${i}`,
          origin: [rx, ry, 0],
          dir: [0, 0, oscRef >= 0 ? 1 : -1],
          length: Math.max(0.08, Math.abs(oscRef) * 0.42 * Math.sqrt(c.rPerp) * 1.4),
          accent: 'magnetic',
          label: i === 2 ? '\\vec{E}_{\\perp}\\text{ (refl.)}' : undefined,
          layer: 'fieldVectors',
          thickness: 0.78,
        });
        if (c.rPar > 0.004) {
          vectors.push({
            id: `br-ref-p-${i}`,
            origin: [rx, ry, 0],
            dir: [-Math.cos(c.incRad) * (oscRef >= 0 ? 1 : -1), Math.sin(c.incRad) * (oscRef >= 0 ? 1 : -1), 0],
            length: Math.max(0.05, Math.abs(oscRef) * 0.45 * Math.sqrt(c.rPar) * 1.8),
            accent: 'electric',
            label: i === 2 ? '\\vec{E}_{\\parallel}\\text{ (refl.)}' : undefined,
            layer: 'fieldVectors',
            thickness: 0.72,
          });
        }
      }

      const trails: Trail3D[] = [
        { id: 'br-ray-in', points: [inStart, [0, surfY, 0]], accent: 'electric', layer: 'trajectory' },
        { id: 'br-ray-ref', points: [[0, surfY, 0], reflEnd], accent: c.atBrewster ? 'magnetic' : 'electric', layer: 'trajectory' },
        { id: 'br-ray-refr', points: [[0, surfY, 0], refrEnd], accent: 'motion', layer: 'trajectory' },
      ];
      if (c.calcite) {
        const refrExtra = Math.asin(Math.min(0.999, Math.sin(c.incRad) / (c.n2 * 0.9)));
        const tEx = Math.min((surfY - bottomY) / Math.max(0.05, Math.cos(refrExtra)), Math.sin(refrExtra) > 1e-4 ? blockHalfX / Math.sin(refrExtra) : 10);
        trails.push({
          id: 'br-ray-calcite-eo',
          points: [[0, surfY, 0], [Math.sin(refrExtra) * tEx, surfY - Math.cos(refrExtra) * tEx, 0.12]],
          accent: 'lorentz',
          layer: 'trajectory',
        });
      }

      const fParPts: Array<[number, number]> = [];
      const fPerpPts: Array<[number, number]> = [];
      for (let deg = 2; deg <= 88; deg += 2) {
        const a = (deg * Math.PI) / 180;
        const b = Math.asin(Math.min(0.999, Math.sin(a) / c.n2));
        const rp = Math.abs(a + b - Math.PI / 2) < 1e-3 ? 0 : Math.pow(Math.tan(a - b) / Math.tan(a + b), 2);
        const rs = Math.pow(Math.sin(a - b) / Math.sin(a + b), 2);
        fParPts.push([deg, Math.min(1, rp) * 100]);
        fPerpPts.push([deg, Math.min(1, rs) * 100]);
      }

      return {
        experimentId: 'wave-brewster',
        time: t,
        bodies,
        vectors,
        trails,
        cameraPresets: [
          { id: 'overview', label: '3D Polarisations-Ebenen', position: [3.2, 2.2, 3.8], target: [0, 1.0, 0] },
          { id: 'front', label: 'Einfallsebene (xy)', position: [0, 1.3, 4.5], target: [0, 1.0, 0] },
          { id: 'grazing', label: 'Reflektierter Strahl', position: [2.8, 2.3, 1.4], target: [0.6, 1.2, 0] },
        ],
        annotations: [
          { id: 'ann-br-90', position: [0.35, surfY + 0.18, 0], title: `θ_B = arctan(n) = ${c.brewsterDeg.toFixed(1).replace('.', ',')}°`, detail: 'Bei α + β = 90° schwingen die Oberflächendipole entlang des reflektierten Strahls → R_∥ = 0!' },
        ],
        coordinateLegend: { xAxis: '+x: Einfallsebene', yAxis: '+y: Einfallslot', zAxis: '+z: E_⊥ (s-Pol)' },
        view2D: {
          kind: 'expansion2D',
          title: 'Brewster-Winkel & Fresnel-Reflexionskurven (R_∥ vs. R_⊥)',
          variant: 'brewster2d',
          brewster2d: {
            n2: c.n2,
            incDeg: c.incDeg,
            refrDeg: c.refrDeg,
            brewsterDeg: c.brewsterDeg,
            rPar: c.rPar,
            rPerp: c.rPerp,
            atBrewster: c.atBrewster,
          },
        },
        statusBadge: c.atBrewster
          ? { label: `Brewster-Winkel! R_∥ = 0 % (100 % linear polarisiert)`, detail: `α + β = ${(c.incDeg + c.refrDeg).toFixed(1).replace('.', ',')}° ≈ 90° · Polfilter-Brille blockt Reflexion vollständig`, tone: 'ok' }
          : { label: `Teilpolarisiert (R_∥ = ${(c.rPar * 100).toFixed(1).replace('.', ',')} %, R_⊥ = ${(c.rPerp * 100).toFixed(1).replace('.', ',')} %)`, detail: `Brewster-Winkel für n = ${c.n2.toFixed(2).replace('.', ',')}: θ_B = ${c.brewsterDeg.toFixed(1).replace('.', ',')}°`, tone: 'neutral' },
        plot: {
          title: 'Fresnel-Reflexionsgrad R_∥(α) & R_⊥(α)',
          xLabel: 'Einfallswinkel α [°]',
          yLabel: 'Reflexion R [%]',
          xMin: 0,
          xMax: 90,
          yMin: 0,
          yMax: 100,
          cursorX: c.incDeg,
          series: [
            { id: 'rPar', label: 'R_∥ (p-Pol)', accent: 'electric', points: fParPts },
            { id: 'rPerp', label: 'R_⊥ (s-Pol)', accent: 'magnetic', points: fPerpPts },
          ],
        },
        readouts: [
          { label: 'θ_B', value: c.brewsterDeg.toFixed(1).replace('.', ','), unit: '°', accent: 'electric' },
          { label: 'α + β', value: (c.incDeg + c.refrDeg).toFixed(1).replace('.', ','), unit: '°', accent: c.atBrewster ? 'motion' : 'neutral' },
          { label: 'R_∥', value: (c.rPar * 100).toFixed(2).replace('.', ','), unit: '%', accent: 'electric' },
          { label: 'R_⊥', value: (c.rPerp * 100).toFixed(1).replace('.', ','), unit: '%', accent: 'magnetic' },
        ],
        causalStepIndex: c.atBrewster ? 2 : 1,
        statusText: `n = ${c.n2.toFixed(2).replace('.', ',')}, α = ${c.incDeg.toFixed(1).replace('.', ',')}° → R_∥ = ${(c.rPar * 100).toFixed(2).replace('.', ',')} %, R_⊥ = ${(c.rPerp * 100).toFixed(1).replace('.', ',')} %`,
        metrics: { brewsterDeg: c.brewsterDeg, rPar: c.rPar, rPerp: c.rPerp, atBrewster: c.atBrewster ? 1 : 0 },
      };
    },
  };
}

// ============================================================================
// 4. QUANTEN-, ATOM- & KERNPHYSIK (+5):
//    nuc-cloud-chamber, nuc-standard-model, q-stm, q-bb84, nuc-spectroscopy
// ============================================================================

/** 4.1 Nebelkammer & Teilchenspuren im B-Feld (2D-Top-Down + anlegbares Kreisbogen-Messlineal!) */
export function createCloudChamberRuntime(): ExperimentRuntime {
  let t = 0;
  let caliperXCm = -8;
  let caliperYCm = 5.2;
  let dragMode: 'move' | 'resize' = 'resize';

  const buildTrack = (startX: number, startY: number, rCm: number, charge: number, lossRate: number, lenSteps = 44): Array<[number, number]> => {
    const pts: Array<[number, number]> = [];
    let x = startX;
    let y = startY;
    let heading = 0; // moving +x initially
    let rCur = Math.max(1.2, rCm);
    const ds = 0.55; // cm per step
    for (let i = 0; i < lenSteps; i++) {
      pts.push([x, y]);
      const dTheta = charge === 0 ? 0 : (charge * ds) / Math.max(0.8, rCur);
      heading += dTheta;
      x += Math.cos(heading) * ds;
      y += Math.sin(heading) * ds;
      rCur *= 1 - lossRate;
      if (Math.hypot(x, y) > 18) break;
    }
    return pts;
  };

  const calc = (params: ParamValues) => {
    const bTesla = Math.max(0.1, Math.min(2.0, num(params, 'bTesla', 0.45)));
    const raw = str(params, 'eventKind', 'pair');
    const eventKind: 'pair' | 'alphaBeta' | 'muon' = raw === 'alphaBeta' ? 'alphaBeta' : raw === 'muon' ? 'muon' : 'pair';
    const rulerRadiusCm = Math.max(1.5, Math.min(18.0, num(params, 'rulerRadiusCm', 5.2)));
    const lossOn = bool(params, 'energyLoss', true);
    const loss = lossOn ? 0.022 : 0;

    // Exact relativistic formula: p [MeV/c] = 3.0 * q * B [T] * r [cm]  (since 0.3 GeV/c per T*m = 3 MeV/c per T*cm!)
    const measuredPMeVc = 3.0 * bTesla * rulerRadiusCm;

    const tracks: Array<{
      label: string;
      charge: number;
      rCm: number;
      pMeVc: number;
      accent: 'electric' | 'magnetic' | 'lorentz' | 'motion';
      pts: Array<[number, number]>;
    }> = [];

    if (eventKind === 'pair') {
      // Photon γ -> e- + e+ (opposite curvature spirals from vertex at x=-8, y=0)
      const pEl = 7.2; // MeV/c
      const pPos = 6.4;
      const rEl = pEl / (3.0 * bTesla);
      const rPos = pPos / (3.0 * bTesla);
      tracks.push(
        { label: 'γ (neutral)', charge: 0, rCm: 999, pMeVc: pEl + pPos, accent: 'electric', pts: [[-14, 0], [-8, 0]] },
        { label: 'e⁻ (q = −e)', charge: -1, rCm: rEl, pMeVc: pEl, accent: 'magnetic', pts: buildTrack(-8, 0, rEl, -1, loss) },
        { label: 'e⁺ (q = +e)', charge: +1, rCm: rPos, pMeVc: pPos, accent: 'lorentz', pts: buildTrack(-8, 0, rPos, +1, loss) },
      );
    } else if (eventKind === 'alphaBeta') {
      // Thick straight-ish α track (q=+2e, huge mass -> large momentum) + strongly curved β- track
      const pAlpha = 260;
      const pBeta = 4.2;
      const rAlpha = pAlpha / (6.0 * bTesla);
      const rBeta = pBeta / (3.0 * bTesla);
      tracks.push(
        { label: 'α (He²⁺, dick/kurz)', charge: +2, rCm: rAlpha, pMeVc: pAlpha, accent: 'lorentz', pts: buildTrack(-12, -1.5, rAlpha, +1, 0.005, 16) },
        { label: 'β⁻ (e⁻, fein/stark gekrümmt)', charge: -1, rCm: rBeta, pMeVc: pBeta, accent: 'magnetic', pts: buildTrack(-12, 1.5, rBeta, -1, loss * 1.2, 46) },
      );
    } else {
      // Cosmic muon (high momentum, gentle arc) + knock-on δ-electron spiral
      const pMu = 38;
      const pDelta = 3.2;
      const rMu = pMu / (3.0 * bTesla);
      const rDelta = pDelta / (3.0 * bTesla);
      tracks.push(
        { label: 'μ⁻ (kosm. Myon)', charge: -1, rCm: rMu, pMeVc: pMu, accent: 'motion', pts: buildTrack(-13, -3, rMu, -1, 0.002, 42) },
        { label: 'δ-Elektron (Stoß)', charge: -1, rCm: rDelta, pMeVc: pDelta, accent: 'magnetic', pts: buildTrack(-2, -1.8, rDelta, -1, loss * 1.4, 38) },
      );
    }
    return { bTesla, eventKind, rulerRadiusCm, measuredPMeVc, tracks };
  };

  return {
    reset(params) {
      t = 0;
      const r0 = Math.max(1.5, Math.min(18.0, num(params, 'rulerRadiusCm', 5.2)));
      caliperXCm = -8;
      caliperYCm = r0;
    },
    step(dt) {
      t += dt;
    },
    onPointer2D(ev, params) {
      // Map normalized 2D stage coords to chamber coordinates [-14..14] cm
      const xCm = (ev.normX - 0.5) * 32;
      const yCm = (0.52 - ev.normY) * 28;
      const rCur = Math.max(1.5, Math.min(18.0, num(params, 'rulerRadiusCm', 5.2)));
      if (ev.type === 'down') {
        const distCenter = Math.hypot(xCm - caliperXCm, yCm - caliperYCm);
        dragMode = distCenter < Math.max(2.2, rCur * 0.45) ? 'move' : 'resize';
      }
      if (ev.type === 'down' || ev.dragging) {
        if (dragMode === 'move') {
          caliperXCm = Math.max(-13, Math.min(13, xCm));
          caliperYCm = Math.max(-12, Math.min(12, yCm));
          return undefined;
        }
        const newR = Math.round(Math.max(1.5, Math.min(18.0, Math.hypot(xCm - caliperXCm, yCm - caliperYCm))) * 10) / 10;
        return { ...params, rulerRadiusCm: newR };
      }
      return undefined;
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      const targetR = c.tracks.find((tr) => tr.charge !== 0)?.rCm ?? 5;
      const matchR = Math.abs(c.rulerRadiusCm - targetR) < 0.7;

      const pCurve: Array<[number, number]> = [];
      for (let r = 1; r <= 18; r += 1) {
        pCurve.push([r, 3.0 * c.bTesla * r]);
      }

      return {
        experimentId: 'nuc-cloud-chamber',
        time: t,
        bodies: ANCHOR_2D('nuc-cloud-chamber'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'Nebelkammer Top-Down', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'ruler', label: 'Messkreis', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: '+x [cm] (B ⊗ in Ebene)', yAxis: '+y [cm]' },
        defaultView: '2d',
        only2D: true,
        interactive2DHint: 'Zentrum ziehen: Messzirkel verschieben · Rand ziehen: Radius r anpassen',
        view2D: {
          kind: 'expansion2D',
          title: 'Nebelkammer im homogenen B-Feld (Spurenauswertung & Paarbildung)',
          variant: 'cloudChamber',
          cloudChamber: {
            bTesla: c.bTesla,
            eventKind: c.eventKind,
            rulerRadiusCm: c.rulerRadiusCm,
            caliperXCm,
            caliperYCm,
            tracks: c.tracks,
            measuredPMeVc: c.measuredPMeVc,
          },
        },
        statusBadge: matchR
          ? { label: `Spur vermessen! r ≈ ${c.rulerRadiusCm.toFixed(1).replace('.', ',')} cm → p = ${c.measuredPMeVc.toFixed(1).replace('.', ',')} MeV/c`, detail: 'Aus Krümmungssinn folgt das Ladungsvorzeichen (Linke-/Rechte-Hand-Regel)!', tone: 'ok' }
          : { label: `Messkreis r = ${c.rulerRadiusCm.toFixed(1).replace('.', ',')} cm → p = ${c.measuredPMeVc.toFixed(1).replace('.', ',')} MeV/c`, detail: `B = ${c.bTesla.toFixed(2).replace('.', ',')} T (⊗) · Messkreis an eine Spur anlegen`, tone: 'neutral' },
        plot: {
          title: 'Relativistischer Impuls p(r) = q · B · r',
          xLabel: 'Krümmungsradius r [cm]',
          yLabel: 'Impuls p [MeV/c]',
          xMin: 0,
          xMax: 18,
          yMin: 0,
          yMax: Math.max(25, 3.0 * c.bTesla * 18.5),
          cursorX: c.rulerRadiusCm,
          series: [{ id: 'pr', label: 'p(r) für |q|=e', accent: 'electric', points: pCurve }],
        },
        readouts: [
          { label: 'B (⊗)', value: c.bTesla.toFixed(2).replace('.', ','), unit: 'T', accent: 'magnetic' },
          { label: 'r_Messkreis', value: c.rulerRadiusCm.toFixed(1).replace('.', ','), unit: 'cm', accent: 'electric' },
          { label: 'p_gemessen', value: c.measuredPMeVc.toFixed(1).replace('.', ','), unit: 'MeV/c', accent: 'motion' },
          { label: 'r_Spur 1', value: targetR.toFixed(1).replace('.', ','), unit: 'cm', accent: 'lorentz' },
        ],
        causalStepIndex: matchR ? 2 : 1,
        statusText: `B = ${c.bTesla.toFixed(2).replace('.', ',')} T · r_Mess = ${c.rulerRadiusCm.toFixed(1).replace('.', ',')} cm → p = ${c.measuredPMeVc.toFixed(1).replace('.', ',')} MeV/c`,
        metrics: { measuredPMeVc: c.measuredPMeVc, targetR, bTesla: c.bTesla },
      };
    },
  };
}

/** 4.2 Standardmodell & Beta-Zerfall auf Quark-Ebene (2D-Präzision + Erhaltungssatz-Prüfer Q, B, L) */
export function createStandardModelRuntime(): ExperimentRuntime {
  let t = 0;

  const REACTIONS = {
    betaMinus: {
      label: 'β⁻-Zerfall: n (udd) → p (uud) + e⁻ + ν̄ₑ',
      qBefore: 0, qAfter: 0, bBefore: 1, bAfter: 1, lBefore: 0, lAfter: 0,
      mediator: 'W⁻-Boson (d → u + W⁻)',
    },
    betaPlus: {
      label: 'β⁺-Zerfall: p (uud) → n (udd) + e⁺ + νₑ',
      qBefore: 1, qAfter: 1, bBefore: 1, bAfter: 1, lBefore: 0, lAfter: 0,
      mediator: 'W⁺-Boson (u → d + W⁺)',
    },
    electronCapture: {
      label: 'Elektroneneinfang: p + e⁻ → n + νₑ',
      qBefore: 0, qAfter: 0, bBefore: 1, bAfter: 1, lBefore: 1, lAfter: 1,
      mediator: 'W⁺-Austausch (u + e⁻ → d + νₑ)',
    },
    pairAnnih: {
      label: 'Paarvernichtung: e⁻ + e⁺ → γ + γ',
      qBefore: 0, qAfter: 0, bBefore: 0, bAfter: 0, lBefore: 0, lAfter: 0,
      mediator: 'Elektromagnetisch (2 × 511 keV γ)',
    },
    invalid: {
      label: 'VERBOTEN: n → p + e⁻ (fehlendes Antineutrino!)',
      qBefore: 0, qAfter: 0, bBefore: 1, bAfter: 1, lBefore: 0, lAfter: 1,
      mediator: 'Verletzt Leptonenzahl L (0 ≠ +1) & Drehimpuls!',
    },
  } as const;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const raw = str(params, 'reaction', 'betaMinus');
      const reaction =
        raw === 'betaPlus' || raw === 'electronCapture' || raw === 'pairAnnih' || raw === 'invalid'
          ? raw
          : 'betaMinus';
      const r = REACTIONS[reaction];
      const valid = r.qBefore === r.qAfter && r.bBefore === r.bAfter && r.lBefore === r.lAfter;

      return {
        experimentId: 'nuc-standard-model',
        time: t,
        bodies: ANCHOR_2D('nuc-standard-model'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'Feynman-Diagramm', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'qbl', label: 'Bilanz Q, B, L', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'Zeitachse t →', yAxis: 'Quarks / Leptonen' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'expansion2D',
          title: 'Standardmodell: Quark-Umwandlung, Eichbosonen & Erhaltungssätze',
          variant: 'standardModel',
          standardModel: {
            reaction,
            chargeBefore: r.qBefore,
            chargeAfter: r.qAfter,
            baryonBefore: r.bBefore,
            baryonAfter: r.bAfter,
            leptonBefore: r.lBefore,
            leptonAfter: r.lAfter,
            valid,
            mediator: r.mediator,
            time: t,
          },
        },
        statusBadge: valid
          ? { label: 'Erlaubte Reaktion (Q, B, L exakt erhalten!)', detail: r.mediator, tone: 'ok' }
          : { label: 'VERBOTENE REAKTION! Leptonenzahl L verletzt (0 → +1)', detail: 'Ohne ν̄ₑ wird L und Spin ½ nicht erhalten!', tone: 'alert' },
        plot: {
          title: 'Bilanz der Quantenzahlen (Vorher vs. Nachher)',
          xLabel: 'Größe',
          yLabel: 'Wert',
          xMin: 0,
          xMax: 6,
          yMin: -1.5,
          yMax: 1.5,
          series: [],
          bars: [
            { label: 'Q vor', value: r.qBefore + 1, max: 2.5, accent: 'electric' },
            { label: 'Q nach', value: r.qAfter + 1, max: 2.5, accent: 'electric' },
            { label: 'B vor', value: r.bBefore + 1, max: 2.5, accent: 'magnetic' },
            { label: 'B nach', value: r.bAfter + 1, max: 2.5, accent: 'magnetic' },
            { label: 'L vor', value: r.lBefore + 1, max: 2.5, accent: valid ? 'motion' : 'lorentz' },
            { label: 'L nach', value: r.lAfter + 1, max: 2.5, accent: valid ? 'motion' : 'lorentz' },
          ],
        },
        readouts: [
          { label: 'Ladung Q', value: `${r.qBefore} → ${r.qAfter}`, unit: 'e', accent: 'electric' },
          { label: 'Baryon B', value: `${r.bBefore} → ${r.bAfter}`, unit: '', accent: 'magnetic' },
          { label: 'Lepton L', value: `${r.lBefore} → ${r.lAfter}`, unit: '', accent: valid ? 'motion' : 'lorentz' },
          { label: 'Status', value: valid ? 'Erlaubt' : 'Verboten', unit: '', accent: valid ? 'motion' : 'lorentz' },
        ],
        causalStepIndex: valid ? 2 : 0,
        statusText: r.label,
        metrics: { valid: valid ? 1 : 0, qDelta: r.qAfter - r.qBefore, bDelta: r.bAfter - r.bBefore, lDelta: r.lAfter - r.lBefore },
      };
    },
  };
}

/** 4.3 Rastertunnelmikroskop (STM) (HD-3D Piezo-Spitze über 4×4 Atomgitter + 2D exponentieller Tunnelstrom) */
export function createStmRuntime(): ExperimentRuntime {
  let t = 0;

  // Periodic 1D surface corrugation height [nm] of atomic lattice
  const surfaceHeightNm = (xNm: number): number => {
    let h = 0;
    for (let i = 0; i < 6; i++) {
      const xc = 0.25 + i * 0.35;
      const dx = xNm - xc;
      h += 0.085 * Math.exp(-(dx * dx) / 0.0085);
    }
    return h;
  };

  const calc = (params: ParamValues) => {
    const tipHeightNm = Math.max(0.25, Math.min(1.2, num(params, 'tipHeightNm', 0.48)));
    const biasV = Math.max(0.05, Math.min(2.0, num(params, 'biasV', 0.5)));
    const phiEv = Math.max(2.5, Math.min(5.5, num(params, 'phiEv', 4.5))); // work function Φ
    const constCurrent = bool(params, 'constCurrent', false);
    // Exact decay constant kappa = sqrt(2 m_e Φ) / hbar  [1/nm]  (~10.8 nm^-1 for 4.5 eV)
    const kappaPerNm = (Math.sqrt(2 * CONST.m_e * phiEv * CONST.eV) / CONST.hbar) * 1e-9;
    const scanX = (t * 0.28) % 2.2; // nm across 6 atoms
    const hSurf = surfaceHeightNm(scanX);
    const gapNm = constCurrent ? tipHeightNm : Math.max(0.12, tipHeightNm - hSurf);
    const tipZNm = constCurrent ? tipHeightNm + hSurf : tipHeightNm;
    const currentNa = 120 * biasV * Math.exp(-2 * kappaPerNm * (gapNm - 0.35));
    return { tipHeightNm, biasV, phiEv, constCurrent, kappaPerNm, scanX, hSurf, gapNm, tipZNm, currentNa };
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
      const bodies: SceneBody3D[] = [
        { id: 'stm-base', kind: 'box', position: [0, 0.08, 0], scale: [3.6, 0.16, 3.2], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'stm-substrate', kind: 'box', position: [0, 0.28, 0], scale: [2.8, 0.24, 2.4], material: 'graphiteDark', layer: 'apparatus' },
        { id: 'stm-clamp-l', kind: 'box', position: [-1.46, 0.30, 0], scale: [0.22, 0.28, 0.8], material: 'brass', layer: 'apparatus' },
        { id: 'stm-clamp-r', kind: 'box', position: [1.46, 0.30, 0], scale: [0.22, 0.28, 0.8], material: 'brass', layer: 'apparatus' },
        { id: 'stm-gantry-l', kind: 'cylinder', position: [-1.62, 1.48, -0.25], scale: [0.09, 2.64, 0.09], material: 'darkSteel', layer: 'apparatus' },
        { id: 'stm-gantry-r', kind: 'cylinder', position: [1.62, 1.48, -0.25], scale: [0.09, 2.64, 0.09], material: 'darkSteel', layer: 'apparatus' },
        { id: 'stm-gantry-beam', kind: 'box', position: [0, 2.78, -0.25], scale: [3.44, 0.12, 0.22], material: 'brushedAlu', layer: 'apparatus' },
      ];

      // 6 x 4 surface atom lattice aligned 1:1 with surfaceHeightNm(x) peaks!
      for (let ix = 0; ix < 6; ix++) {
        const atomX = -1.1 + ((0.25 + ix * 0.35) / 2.2) * 2.2;
        for (let iz = 0; iz < 4; iz++) {
          bodies.push({
            id: `stm-atom-${ix}-${iz}`,
            kind: 'sphere',
            position: [atomX, 0.50, -0.75 + iz * 0.5],
            scale: [0.16, 0.16, 0.16],
            material: iz === 1 ? 'brushedCopper' : 'brass',
            layer: 'micro',
          });
        }
      }

      const tipX3D = -1.1 + (c.scanX / 2.2) * 2.2;
      const tipY3D = 0.68 + c.tipZNm * 0.72;
      const piezoTopY = 2.72;
      const piezoBottomY = tipY3D + 0.34;
      const piezoLen = Math.max(0.35, piezoTopY - piezoBottomY);
      const fmtCurrent = (na: number): { value: string; unit: string; full: string } => {
        if (na >= 100) return { value: na.toFixed(0), unit: 'nA', full: `${na.toFixed(0)} nA` };
        if (na >= 0.05) return { value: na.toFixed(2).replace('.', ','), unit: 'nA', full: `${na.toFixed(2).replace('.', ',')} nA` };
        const pa = na * 1000;
        if (pa >= 0.05) return { value: pa.toFixed(2).replace('.', ','), unit: 'pA', full: `${pa.toFixed(2).replace('.', ',')} pA` };
        return { value: na.toExponential(1).replace('.', ','), unit: 'nA', full: `${na.toExponential(1).replace('.', ',')} nA` };
      };
      const curFmt = fmtCurrent(c.currentNa);
      bodies.push(
        { id: 'stm-carriage', kind: 'box', position: [tipX3D, 2.74, -0.25], scale: [0.38, 0.22, 0.32], material: 'darkSteel', layer: 'apparatus' },
        { id: 'stm-piezo-tube', kind: 'cylinder', position: [tipX3D, piezoBottomY + piezoLen * 0.5, -0.25], scale: [0.20, piezoLen, 0.20], material: 'ceramicWhite', layer: 'apparatus' },
        { id: 'stm-piezo-ring', kind: 'torus', position: [tipX3D, piezoBottomY + 0.16, -0.25], rotation: [Math.PI / 2, 0, 0], scale: [0.22, 0.22, 0.22], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'stm-tip-cone', kind: 'cone', position: [tipX3D, tipY3D + 0.15, -0.25], rotation: [Math.PI, 0, 0], scale: [0.16, 0.38, 0.16], material: 'enamelSilver', layer: 'apparatus' },
        { id: 'stm-tip-atom', kind: 'sphere', position: [tipX3D, tipY3D - 0.04, -0.25], scale: [0.07, 0.07, 0.07], material: 'glow:electron', layer: 'micro' },
        { id: 'stm-tunnel-beam', kind: 'cylinder', position: [tipX3D, (tipY3D - 0.04 + 0.56) * 0.5, -0.25], scale: [0.025 + Math.min(0.055, c.currentNa * 0.002), Math.max(0.06, tipY3D - 0.60), 0.025 + Math.min(0.055, c.currentNa * 0.002)], material: 'glow:electron', opacity: Math.min(0.95, 0.18 + Math.log10(1 + c.currentNa * 10) * 0.35), layer: 'micro' },
      );

      // Build 2D scan profile across 0..2.2 nm
      const profile: Array<[number, number]> = [];
      for (let i = 0; i <= 80; i++) {
        const x = (i / 80) * 2.2;
        const hs = surfaceHeightNm(x);
        const g = Math.max(0.12, c.tipHeightNm - hs);
        const val = c.constCurrent ? c.tipHeightNm + hs : 120 * c.biasV * Math.exp(-2 * c.kappaPerNm * (g - 0.35));
        profile.push([x, val]);
      }
      const atoms: Array<[number, number]> = [];
      for (let i = 0; i < 6; i++) atoms.push([0.25 + i * 0.35, 0.085]);

      return {
        experimentId: 'q-stm',
        time: t,
        bodies,
        vectors: [
          { id: 'vec-stm-i', origin: [tipX3D + 0.16, tipY3D, -0.25], dir: [0, -1, 0], length: Math.min(0.8, 0.18 + Math.log10(1 + c.currentNa) * 0.28), accent: 'electron', label: 'I_{\\text{Tunnel}}', layer: 'fieldVectors', magnitudeText: curFmt.full },
        ],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'STM-Spitze & Gitter', position: [3.2, 2.2, 3.5], target: [0, 1.0, -0.2] },
          { id: 'gap', label: 'Tunnelbarriere Detail', position: [0.2, 0.95, 2.2], target: [tipX3D * 0.3, 0.78, -0.25] },
          { id: 'top', label: 'Atomgitter Draufsicht', position: [0.05, 4.2, 0.05], target: [0, 0.5, 0] },
        ],
        annotations: [
          { id: 'ann-stm-tip', position: [tipX3D, tipY3D + 0.3, -0.25], title: 'Wolfram-Spitze (1 Atom breit)', detail: 'Nur 0,1 nm Abstandsänderung verändert den Tunnelstrom um etwa den Faktor 10!' },
        ],
        coordinateLegend: { xAxis: '+x: Scanachse [nm]', yAxis: '+y: Spitzenhöhe z [nm]', zAxis: '+z: Gitterreihe' },
        view2D: {
          kind: 'expansion2D',
          title: 'Rastertunnelmikroskop: Atomares Höhenprofil & Tunnelstrom I ∝ exp(−2κd)',
          variant: 'stmScan',
          stmScan: {
            tipHeightNm: c.tipHeightNm,
            biasV: c.biasV,
            constCurrent: c.constCurrent,
            scanX: c.scanX,
            currentNa: c.currentNa,
            profile,
            atoms,
          },
        },
        statusBadge: {
          label: c.constCurrent ? `Konstantstrom-Modus (z = ${c.tipZNm.toFixed(3).replace('.', ',')} nm)` : `Tunnelstrom I = ${curFmt.full}`,
          detail: `Abstand d = ${c.gapNm.toFixed(3).replace('.', ',')} nm · κ = ${c.kappaPerNm.toFixed(1).replace('.', ',')} nm⁻¹`,
          tone: c.gapNm < 0.2 ? 'warn' : 'ok',
        },
        plot: {
          title: c.constCurrent ? 'Piezo-Höhensignal z(x) [nm]' : 'Tunnelstrom-Scan I(x) [nA]',
          xLabel: 'Scanposition x [nm]',
          yLabel: c.constCurrent ? 'z [nm]' : 'I [nA]',
          xMin: 0,
          xMax: 2.2,
          yMin: 0,
          yMax: Math.max(0.05, Math.max(...profile.map((p) => p[1])) * 1.15),
          cursorX: c.scanX,
          series: [{ id: 'scan', label: c.constCurrent ? 'z(x)' : 'I(x)', accent: 'electron', points: profile }],
        },
        readouts: [
          { label: 'I_Tunnel', value: curFmt.value, unit: curFmt.unit, accent: 'electron' },
          { label: 'Abstand d', value: c.gapNm.toFixed(3).replace('.', ','), unit: 'nm', accent: 'electric' },
          { label: 'κ', value: c.kappaPerNm.toFixed(1).replace('.', ','), unit: 'nm⁻¹', accent: 'magnetic' },
          { label: 'U_Bias', value: c.biasV.toFixed(2).replace('.', ','), unit: 'V', accent: 'neutral' },
        ],
        causalStepIndex: c.currentNa > 1 ? 2 : 1,
        statusText: `d = ${c.gapNm.toFixed(3).replace('.', ',')} nm → I = ${curFmt.full} (exponentiell sensitiv!)`,
        metrics: { currentNa: c.currentNa, gapNm: c.gapNm, kappaPerNm: c.kappaPerNm },
      };
    },
  };
}

/** 4.4 Quantenkryptografie (BB84) & Abhör-Erkennung (2D-Präzision: Alice → Eve → Bob + QBER) */
export function createBb84Runtime(): ExperimentRuntime {
  let t = 0;

  const generateRun = (params: ParamValues) => {
    const eveActive = bool(params, 'eveActive', false);
    const seed = Math.round(num(params, 'seed', 7));
    const eveRatePct = Math.max(0, Math.min(100, num(params, 'eveRatePct', 100)));
    // Deterministic PRNG so protocol is reproducible & verifiable!
    let s = (seed * 2654435761 + 1013904223) >>> 0;
    const rand = () => {
      s = (1664525 * s + 1013904223) >>> 0;
      return s / 0x100000000;
    };

    const bits: Array<{
      aBit: number;
      aBasis: '+' | '×';
      eBasis?: '+' | '×';
      bBasis: '+' | '×';
      bBit: number;
      matchBasis: boolean;
      error: boolean;
    }> = [];

    let sifted = 0;
    let errors = 0;
    const totalQubits = 24;
    for (let i = 0; i < totalQubits; i++) {
      const aBit = rand() < 0.5 ? 0 : 1;
      const aBasis: '+' | '×' = rand() < 0.5 ? '+' : '×';
      const bBasis: '+' | '×' = rand() < 0.5 ? '+' : '×';
      let sentBit = aBit;
      let sentBasis: '+' | '×' = aBasis;
      let eBasis: '+' | '×' | undefined;

      if (eveActive && rand() * 100 < eveRatePct) {
        eBasis = rand() < 0.5 ? '+' : '×';
        if (eBasis !== aBasis) {
          // Eve measures in wrong basis -> collapses photon to random state!
          sentBit = rand() < 0.5 ? 0 : 1;
        }
        sentBasis = eBasis;
      }

      const bBit = bBasis === sentBasis ? sentBit : rand() < 0.5 ? 0 : 1;
      const matchBasis = aBasis === bBasis;
      const error = matchBasis && bBit !== aBit;
      if (matchBasis) {
        sifted++;
        if (error) errors++;
      }
      bits.push({ aBit, aBasis, eBasis, bBasis, bBit, matchBasis, error });
    }
    const qberPct = sifted > 0 ? (errors / sifted) * 100 : 0;
    // Theoretical QBER = 0.25 * (eveRate / 100) for intercept-resend!
    const theoryQberPct = eveActive ? 0.25 * eveRatePct : 0;
    const compromised = qberPct > 11;
    return { eveActive, eveRatePct, seed, bits, sifted, errors, qberPct, theoryQberPct, compromised };
  };

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const c = generateRun(params);
      const qberCurve: Array<[number, number]> = [];
      for (let p = 0; p <= 100; p += 10) {
        qberCurve.push([p, 0.25 * p]);
      }

      return {
        experimentId: 'q-bb84',
        time: t,
        bodies: ANCHOR_2D('q-bb84'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'BB84 Protokoll-Bühne', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'qber', label: 'QBER-Analyse', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'Photonen-Folge 1..24', yAxis: 'Alice → (Eve) → Bob' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'expansion2D',
          title: 'Quantenkryptografie (BB84): Photonen-Basen (+/×) & Abhör-Erkennung',
          variant: 'bb84',
          bb84: {
            eveActive: c.eveActive,
            qberPct: c.qberPct,
            siftedCount: c.sifted,
            compromised: c.compromised,
            bits: c.bits.slice(0, 16),
          },
        },
        statusBadge: c.compromised
          ? { label: `ABHÖR-ALARM! QBER = ${c.qberPct.toFixed(1).replace('.', ',')} % (> 11 %)`, detail: 'Eve zerstört durch Messen die Quantenzustände — Schlüssel verwerfen!', tone: 'alert' }
          : { label: `Kanal sicher (QBER = ${c.qberPct.toFixed(1).replace('.', ',')} %)`, detail: `${c.sifted} gesiebte Schlüsselbits identisch zwischen Alice & Bob`, tone: 'ok' },
        plot: {
          title: 'Theoretische Bitfehlerquote QBER(Abhöranteil Eve)',
          xLabel: 'Abgehörte Photonen [%]',
          yLabel: 'QBER [%]',
          xMin: 0,
          xMax: 100,
          yMin: 0,
          yMax: 30,
          cursorX: c.eveActive ? c.eveRatePct : 0,
          series: [{ id: 'qber', label: 'QBER = 25% · p_Eve', accent: 'lorentz', points: qberCurve }],
        },
        readouts: [
          { label: 'QBER', value: c.qberPct.toFixed(1).replace('.', ','), unit: '%', accent: c.compromised ? 'lorentz' : 'motion' },
          { label: 'Theorie', value: c.theoryQberPct.toFixed(1).replace('.', ','), unit: '%', accent: 'electric' },
          { label: 'Gesiebte Bits', value: `${c.sifted} / 24`, unit: '', accent: 'magnetic' },
          { label: 'Fehler', value: `${c.errors}`, unit: 'Bits', accent: c.errors > 0 ? 'lorentz' : 'motion' },
        ],
        causalStepIndex: c.eveActive ? 2 : 1,
        statusText: c.eveActive ? `Eve aktiv (${c.eveRatePct} %): ${c.errors} Fehler in ${c.sifted} Schlüsselbits → QBER = ${c.qberPct.toFixed(1).replace('.', ',')} %` : `Ohne Abhörer: 0 Fehler in ${c.sifted} gesiebten Bits (QBER = 0 %)`,
        metrics: { qberPct: c.qberPct, theoryQberPct: c.theoryQberPct, sifted: c.sifted, compromised: c.compromised ? 1 : 0 },
      };
    },
  };
}

/** 4.5 Spektroskopie: Emission, Absorption & Fraunhofer-Linien (HD-3D Prismen-Spektrometer + 2D-Spektralbalken) */
export function createSpectroscopyRuntime(): ExperimentRuntime {
  let t = 0;

  const LINES: Record<'H' | 'He' | 'Na' | 'Hg' | 'Sun', number[]> = {
    H: [410.2, 434.0, 486.1, 656.3],
    He: [447.1, 471.3, 492.2, 501.6, 587.6, 667.8, 706.5],
    Na: [589.0, 589.6],
    Hg: [404.7, 435.8, 546.1, 577.0, 579.1],
    Sun: [410.2, 434.0, 486.1, 517.3, 527.0, 589.0, 589.6, 656.3, 686.7],
  };

  const calc = (params: ParamValues) => {
    const rawM = str(params, 'mode', 'emission');
    const mode = rawM === 'absorption' ? 'absorption' : rawM === 'mystery' ? 'mystery' : 'emission';
    const rawEl = str(params, 'element', 'H');
    const element =
      mode === 'mystery'
        ? 'He'
        : rawEl === 'He' || rawEl === 'Na' || rawEl === 'Hg' || rawEl === 'Sun'
          ? rawEl
          : 'H';
    const rawGuess = str(params, 'guess', 'H');
    const guess = rawGuess === 'He' || rawGuess === 'Na' || rawGuess === 'Hg' ? rawGuess : 'H';
    const linesNm = LINES[element];
    const mysterySolved = mode === 'mystery' && guess === 'He';
    return { mode, element, guess, linesNm, mysterySolved } as const;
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
      const bodies: SceneBody3D[] = [
        // Heavy spectrometer optical turntable + lamp + slit + glass prism + telescope arm
        { id: 'sp-base', kind: 'cylinder', position: [0, 0.08, 0], scale: [2.4, 0.16, 2.4], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'sp-dial', kind: 'ring', position: [0, 0.17, 0], rotation: [-Math.PI / 2, 0, 0], scale: [2.1, 2.1, 1], material: 'brushedAlu', layer: 'measuring' },
        { id: 'sp-pillar', kind: 'cylinder', position: [0, 0.55, 0], scale: [0.35, 0.8, 0.35], material: 'darkSteel', layer: 'apparatus' },
        { id: 'sp-prism-table', kind: 'cylinder', position: [0, 0.96, 0], scale: [1.0, 0.08, 1.0], material: 'brass', layer: 'apparatus' },
        // Dispersing flint-glass prism (3-sided cylinder/box approximation with labGlass)
        { id: 'sp-prism', kind: 'cylinder', position: [0, 1.28, 0], rotation: [0, Math.PI / 6, 0], scale: [0.58, 0.56, 0.58], material: 'labGlass', layer: 'apparatus' },
        // Gas discharge lamp housing on left
        { id: 'sp-lamp-base', kind: 'box', position: [-2.15, 0.45, 0], scale: [0.55, 0.72, 0.55], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'sp-lamp-tube', kind: 'cylinder', position: [-2.15, 1.25, 0], scale: [0.14, 0.85, 0.14], material: c.mode === 'absorption' ? 'ceramicWhite' : 'glow:electric', spectralNm: c.mode === 'absorption' ? undefined : c.linesNm[Math.floor(c.linesNm.length / 2)], layer: 'micro' },
        { id: 'sp-lamp-shield', kind: 'hollowCylinder', position: [-2.15, 1.25, 0], scale: [0.24, 0.88, 0.24], material: 'darkSteel', geo: { innerRadius: 0.8, cutaway: true }, layer: 'housing', autoFade: { focusPoint: [-2.15, 1.25, 0], nearDist: 1.4, farDist: 3.6, minOpacity: 0.14 } },
        // Collimator tube + precision entrance slit
        { id: 'sp-collimator', kind: 'cylinder', position: [-1.15, 1.25, 0], rotation: [0, 0, Math.PI / 2], scale: [0.16, 1.2, 0.16], material: 'darkSteel', layer: 'apparatus' },
        { id: 'sp-slit', kind: 'apertureDisk', position: [-1.76, 1.25, 0], rotation: [0, 0, Math.PI / 2], scale: [0.2, 0.04, 0.2], material: 'brass', geo: { innerRadius: 0.22 }, layer: 'apparatus' },
        // Viewing screen / detector arc on right (rotated -0.35 rad around Y facing prism)
        { id: 'sp-screen', kind: 'box', position: [2.05, 1.25, 0.55], rotation: [0, -0.35, 0], scale: [0.08, 0.65, 1.6], material: 'matteObsidian', layer: 'measuring' },
        { id: 'sp-screen-stand', kind: 'cylinder', position: [2.05, 0.5, 0.55], scale: [0.09, 0.86, 0.09], material: 'brushedAlu', layer: 'apparatus' },
      ];

      // Project wavelength nm flush onto the front face of the rotated viewing screen!
      const screenRot = -0.35;
      const cosR = Math.cos(screenRot);
      const sinR = Math.sin(screenRot);
      const screenPoint = (nm: number, depthOffset = -0.052): Vec3 => {
        const u = ((720 - nm) / 340 - 0.5) * 1.28;
        return [
          2.05 + depthOffset * cosR + u * sinR,
          1.25,
          0.55 - depthOffset * sinR + u * cosR,
        ];
      };

      const trails: Trail3D[] = [
        { id: 'sp-beam-in', points: [[-2.0, 1.25, 0], [0, 1.25, 0]], accent: c.mode === 'absorption' ? 'motion' : 'electric', layer: 'trajectory' },
      ];

      if (c.mode === 'absorption') {
        const contBands = 16;
        for (let b = 0; b < contBands; b++) {
          const nm = 395 + (b + 0.5) * (310 / contBands);
          bodies.push({
            id: `sp-cont-${b}`,
            kind: 'box',
            position: screenPoint(nm, -0.046),
            rotation: [0, screenRot, 0],
            scale: [0.015, 0.50, 0.085],
            material: 'glow:electric',
            spectralNm: nm,
            opacity: 0.72,
            layer: 'measuring',
          });
        }
        for (const nm of [430, 540, 650]) {
          trails.push({
            id: `sp-cont-ray-${nm}`,
            points: [[0, 1.25, 0], screenPoint(nm, -0.05)],
            accent: 'electric',
            spectralNm: nm,
            layer: 'trajectory',
          });
        }
      }

      // Render ALL spectral lines (no .slice(0, 6)!) projected cleanly onto screen plane
      c.linesNm.forEach((nm, idx) => {
        const pos = screenPoint(nm, c.mode === 'absorption' ? -0.062 : -0.052);
        if (c.mode !== 'absorption') {
          trails.push({
            id: `sp-ray-${idx}`,
            points: [[0, 1.25, 0], pos],
            accent: 'electric',
            spectralNm: nm,
            layer: 'trajectory',
          });
        }
        bodies.push({
          id: `sp-line-${idx}`,
          kind: 'box',
          position: pos,
          rotation: [0, screenRot, 0],
          scale: [0.022, 0.52, c.mode === 'absorption' ? 0.028 : 0.032],
          material: c.mode === 'absorption' ? 'matteObsidian' : 'glow:electric',
          spectralNm: c.mode === 'absorption' ? undefined : nm,
          layer: 'measuring',
        });
      });

      const primaryNm = c.linesNm[0];
      const ePhotonEv = (CONST.h * CONST.c) / (primaryNm * 1e-9 * CONST.eV);
      const modeLabel = c.mode === 'absorption' ? 'Absorption' : c.mode === 'mystery' ? 'Unbekannte Probe' : 'Emission';

      return {
        experimentId: 'nuc-spectroscopy',
        time: t,
        bodies,
        vectors: [],
        trails,
        cameraPresets: [
          { id: 'overview', label: 'Spektrometer Gesamt', position: [2.6, 2.6, 3.6], target: [0, 1.1, 0.2] },
          { id: 'prism', label: 'Dispersion am Prisma', position: [0.2, 2.2, 2.2], target: [0.3, 1.25, 0.2] },
          { id: 'screen', label: 'Spektralschirm', position: [0.6, 1.3, 1.4], target: [2.0, 1.25, 0.55] },
        ],
        annotations: [
          { id: 'ann-sp-prism', position: [0, 1.62, 0], title: 'Flintglas-Prisma (Dispersion)', detail: 'Kurzwelliges blaues Licht hat einen höheren Brechungsindex n(λ) und wird stärker abgelenkt.' },
        ],
        coordinateLegend: { xAxis: '+x: Strahlengang', yAxis: '+y: Spalthöhe', zAxis: '+z: Dispersion λ' },
        view2D: {
          kind: 'expansion2D',
          title: c.mode === 'absorption' ? 'Absorptions- & Fraunhofer-Spektrum' : c.mode === 'mystery' ? 'Unbekannte Gasprobe identifizieren!' : `Linienspektrum (${c.element})`,
          variant: 'spectroscopy',
          spectroscopy: {
            mode: c.mode,
            element: c.element,
            guess: c.guess,
            linesNm: c.linesNm,
            mysterySolved: c.mysterySolved,
          },
        },
        statusBadge:
          c.mode === 'mystery'
            ? c.mysterySolved
              ? { label: 'Gasprobe identifiziert: Helium (He)!', detail: 'Die charakteristische gelbe D₃-Linie bei 587,6 nm und die grün-blaue Linie bei 501,6 nm verraten Helium.', tone: 'ok' }
              : { label: 'Unbekannte Gasprobe — vergleiche Linien!', detail: `Aktueller Tipp: ${c.guess} (noch nicht korrekt — vergleiche gelbe & blaugrüne Linienlage mit den Referenzspektren!)`, tone: 'warn' }
            : {
                label: `${c.mode === 'absorption' ? 'Fraunhofer-Absorption' : 'Linien-Emission'}: ${c.element} (${c.linesNm.length} Hauptlinien)`,
                detail: `Langwelligste Linie: ${c.linesNm[c.linesNm.length - 1].toFixed(1).replace('.', ',')} nm`,
                tone: 'ok',
              },
        plot: {
          title: 'Spektrallinien-Positionen [nm] & Photonenenergie',
          xLabel: 'Linie',
          yLabel: 'λ [nm]',
          xMin: 0,
          xMax: Math.max(4, c.linesNm.length),
          yMin: 380,
          yMax: 740,
          series: [],
          bars: c.linesNm.map((nm, i) => ({
            label: `${nm.toFixed(0)} nm`,
            value: nm,
            max: 740,
            accent: i % 2 === 0 ? 'electric' : 'magnetic',
          })),
        },
        readouts: [
          { label: 'Probe', value: c.mode === 'mystery' ? (c.mysterySolved ? 'He (gelöst)' : 'Unbekannt') : c.element, unit: '', accent: 'electric' },
          { label: 'Linien', value: `${c.linesNm.length}`, unit: 'sichtbar', accent: 'magnetic' },
          { label: 'λ_min', value: primaryNm.toFixed(1).replace('.', ','), unit: 'nm', accent: 'motion' },
          { label: 'ΔE (λ_min)', value: ePhotonEv.toFixed(2).replace('.', ','), unit: 'eV', accent: 'lorentz' },
        ],
        causalStepIndex: c.mysterySolved || c.mode !== 'mystery' ? 2 : 1,
        statusText: `Spektralanalyse (${modeLabel}): ${c.linesNm.map((l) => `${l.toFixed(0)} nm`).slice(0, 5).join(', ')}`,
        metrics: { lineCount: c.linesNm.length, primaryNm, ePhotonEv, mysterySolved: c.mysterySolved ? 1 : 0 },
      };
    },
  };
}
