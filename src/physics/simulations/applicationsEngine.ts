import { CONST } from '../constants';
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

/**
 * 1. Active Noise Cancelling (ANC-Kopfhörer) — Destruktive Schall-Interferenz & DSP-Latenz
 */
export function createAncHeadphonesRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const freqHz = num(params, 'freqHz', 180);
      const phaseDeg = num(params, 'phaseDeg', 180);
      const gain = num(params, 'gain', 1.0);
      const latencyMs = num(params, 'latencyMs', 0.15);
      const ancOn = bool(params, 'ancOn', true);

      // Exact phase error caused by DSP latency: Δφ_err = 360° · f · τ_DSP
      const latencyPhaseDeg = 360 * freqHz * (latencyMs * 1e-3);
      const effPhaseDeg = ((phaseDeg + latencyPhaseDeg) % 360 + 360) % 360;
      const effPhaseRad = (effPhaseDeg * Math.PI) / 180;
      const gEff = ancOn ? gain : 0;

      // Exact phasor addition of noise (1) + anti-noise (gEff * e^(i*effPhaseRad))
      const residualRatio = Math.sqrt(Math.max(0, 1 + gEff * gEff + 2 * gEff * Math.cos(effPhaseRad)));
      const clampedRatio = Math.max(0.015, residualRatio);
      const reductionDb = -20 * Math.log10(clampedRatio);

      const waveSpeedVis = 1.6 + Math.min(2.2, freqHz / 260);
      const bodies: SceneBody3D[] = [
        ...buildLabStand('anc-stand', 0.4, 0, 0.72, 0.52),
        // Base test plinth
        { id: 'anc-base', kind: 'box', position: [0, 0.06, 0], scale: [7.6, 0.12, 3.0], material: 'bakeliteDark', layer: 'apparatus' },
        // External noise source speaker baffle (left, x = -3.1)
        { id: 'anc-src-box', kind: 'box', position: [-3.15, 1.55, 0], scale: [0.68, 1.5, 1.2], material: 'darkSteel', layer: 'apparatus' },
        { id: 'anc-src-cone', kind: 'cone', position: [-2.74, 1.55, 0], rotation: [0, 0, Math.PI / 2], scale: [0.46, 0.24, 0.46], material: 'enamelRed', layer: 'apparatus' },
        { id: 'anc-src-post', kind: 'box', position: [-3.15, 0.46, 0], scale: [0.36, 0.68, 0.5], material: 'brushedAlu', layer: 'apparatus' },

        // Cutaway Over-Ear ANC Headphone Cup (center, x = 0.4)
        {
          id: 'anc-cup-shell',
          kind: 'hollowCylinder',
          position: [0.05, 1.55, 0],
          rotation: [0, 0, Math.PI / 2],
          scale: [1.05, 0.95, 1.05],
          material: 'brushedAlu',
          geo: { innerRadius: 0.82, cutaway: true },
          layer: 'housing',
          autoFade: { focusPoint: [0.4, 1.55, 0], nearDist: 2.2, farDist: 4.8, minOpacity: 0.22 },
        },
        { id: 'anc-cup-back', kind: 'cylinder', position: [-0.42, 1.55, 0], rotation: [0, 0, Math.PI / 2], scale: [1.02, 0.1, 1.02], material: 'matteObsidian', layer: 'apparatus' },
        // Outer feedforward MEMS microphone picking up ambient noise
        { id: 'anc-mic-body', kind: 'cylinder', position: [-0.52, 1.55, 0], rotation: [0, 0, Math.PI / 2], scale: [0.16, 0.16, 0.16], material: 'brass', layer: 'apparatus' },
        { id: 'anc-mic-grid', kind: 'disc', position: [-0.61, 1.55, 0], rotation: [0, -Math.PI / 2, 0], scale: [0.13, 0.13, 1], material: 'glow:forceEl', layer: 'micro' },
        // Internal DSP processor board & copper traces
        { id: 'anc-dsp-pcb', kind: 'box', position: [-0.14, 1.95, 0], scale: [0.12, 0.48, 0.56], material: 'phosphorScreen', layer: 'apparatus' },
        { id: 'anc-dsp-chip', kind: 'box', position: [-0.05, 1.95, 0], scale: [0.08, 0.22, 0.22], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'anc-dsp-led', kind: 'sphere', position: [-0.01, 2.1, 0.18], scale: [0.05, 0.05, 0.05], material: ancOn ? 'glow:motion' : 'darkSteel', layer: 'micro' },
        // Dynamic acoustic driver (magnet, voice coil, diaphragm)
        { id: 'anc-drv-mag', kind: 'cylinder', position: [-0.02, 1.55, 0], rotation: [0, 0, Math.PI / 2], scale: [0.36, 0.22, 0.36], material: 'ironCore', layer: 'apparatus' },
        { id: 'anc-drv-coil', kind: 'helix', position: [0.16, 1.55, 0], rotation: [0, 0, Math.PI / 2], scale: [0.22, 0.16, 0.22], material: 'brushedCopper', geo: { turns: 5, tubeRadius: 0.05 }, layer: 'apparatus' },
        {
          id: 'anc-drv-cone',
          kind: 'cone',
          position: [0.32 + (ancOn ? 0.04 * gain * Math.sin(t * 7 + effPhaseRad) : 0), 1.55, 0],
          rotation: [0, 0, -Math.PI / 2],
          scale: [0.64, 0.18, 0.64],
          material: 'ceramicWhite',
          layer: 'apparatus',
        },
        // Memory-foam ear cushion torus
        { id: 'anc-cushion', kind: 'torus', position: [0.56, 1.55, 0], rotation: [0, Math.PI / 2, 0], scale: [1.02, 1.02, 0.26], material: 'rubberFoot', layer: 'apparatus' },
        // Artificial ear coupler / eardrum acoustic chamber (right, x = 1.65..2.8)
        {
          id: 'anc-ear-tube',
          kind: 'hollowCylinder',
          position: [1.52, 1.55, 0],
          rotation: [0, 0, Math.PI / 2],
          scale: [0.62, 1.68, 0.62],
          material: 'labGlass',
          geo: { innerRadius: 0.88 },
          layer: 'housing',
        },
        { id: 'anc-ear-base', kind: 'box', position: [2.46, 0.84, 0], scale: [0.46, 1.44, 0.9], material: 'brushedAlu', layer: 'apparatus' },
        // Eardrum sensor membrane vibrating strictly with residual amplitude!
        {
          id: 'anc-eardrum',
          kind: 'cylinder',
          position: [2.32 + Math.min(0.16, 0.075 * residualRatio) * Math.sin(t * 7), 1.55, 0],
          rotation: [0, 0, Math.PI / 2],
          scale: [0.44, 0.06, 0.44],
          material: residualRatio < 0.25 ? 'glow:motion' : residualRatio > 1.25 ? 'glow:forceEl' : 'glow:electric',
          layer: 'apparatus',
        },
        // Live attenuation level bar on ear bench
        {
          id: 'anc-meter-bar',
          kind: 'box',
          position: [2.76, 0.45 + Math.min(1.5, residualRatio * 0.72) * 0.5, 0],
          scale: [0.22, Math.max(0.08, Math.min(1.5, residualRatio * 0.72)), 0.22],
          material: residualRatio < 0.25 ? 'glow:motion' : 'glow:forceEl',
          layer: 'measuring',
        },
      ];

      // Propagating external noise wavefronts (red/amber rings moving from x=-2.5 to x=-0.6)
      for (let i = 0; i < 4; i++) {
        const prog = ((t * waveSpeedVis * 0.35 + i / 4) % 1);
        const wx = -2.55 + prog * 1.9;
        bodies.push({
          id: `anc-noise-wf-${i}`,
          kind: 'torus',
          position: [wx, 1.55, 0],
          rotation: [0, Math.PI / 2, 0],
          scale: [0.42 + prog * 0.22, 0.42 + prog * 0.22, 0.035],
          material: 'glow:forceEl',
          layer: 'micro',
        });
      }

      // Superposed interior sound field inside ear cavity (noise + anti-noise -> residual!)
      for (let i = 0; i < 4; i++) {
        const prog = ((t * waveSpeedVis * 0.38 + i / 4) % 1);
        const wx = 0.68 + prog * 1.52;
        if (ancOn) {
          bodies.push({
            id: `anc-anti-wf-${i}`,
            kind: 'torus',
            position: [wx, 1.55, 0],
            rotation: [0, Math.PI / 2, 0],
            scale: [0.34 * Math.max(0.3, Math.min(1.2, gain)), 0.34 * Math.max(0.3, Math.min(1.2, gain)), 0.025],
            material: 'glow:magnetic',
            layer: 'micro',
          });
        }
        bodies.push({
          id: `anc-res-wf-${i}`,
          kind: 'sphere',
          position: [wx, 1.55 + 0.28 * residualRatio * Math.sin(prog * Math.PI * 2 - t * 7), 0],
          scale: [0.06, 0.06, 0.06],
          material: residualRatio < 0.25 ? 'glow:motion' : 'glow:electric',
          layer: 'micro',
        });
      }

      // 3D sine trails above apparatus showing Störschall (red), Gegenschall (cyan), Restschall (green)
      const noiseTrail: Vec3[] = [];
      const antiTrail: Vec3[] = [];
      const resTrail: Vec3[] = [];
      const kWave = 1.6 + (freqHz / 650) * 1.2;
      for (let i = 0; i <= 48; i++) {
        const x = -2.4 + (i / 48) * 4.65;
        const ph = kWave * x - t * 6.5;
        const yN = Math.sin(ph);
        const yA = ancOn && x > 0.25 ? gain * Math.sin(ph + effPhaseRad) : 0;
        noiseTrail.push([x, 2.75 + yN * 0.26, -0.45]);
        if (ancOn && x > 0.25) {
          antiTrail.push([x, 2.75 + yA * 0.26, 0.0]);
          resTrail.push([x, 2.75 + (yN + yA) * 0.26, 0.45]);
        }
      }

      const trails: Trail3D[] = [
        { id: 'anc-tr-noise', points: noiseTrail, accent: 'forceEl', layer: 'trajectory' },
      ];
      if (antiTrail.length > 2) {
        trails.push({ id: 'anc-tr-anti', points: antiTrail, accent: 'magnetic', layer: 'trajectory' });
        trails.push({ id: 'anc-tr-res', points: resTrail, accent: 'motion', layer: 'trajectory' });
      }

      const vectors: Vector3D[] = [
        {
          id: 'anc-vec-in',
          origin: [-2.4, 2.25, 0],
          dir: [1, 0, 0],
          length: 1.0,
          accent: 'forceEl',
          label: '\\vec{c}_{\\text{Stör}}',
          layer: 'kinematicVectors',
          formula: 'p_{\\text{Stör}}(t) = p_0 \\sin(2\\pi f t)',
          magnitudeText: `f = ${freqHz.toFixed(0)} Hz`,
          description: 'Einlaufende Störschallwelle von außen (z. B. Flugzeugturbine).',
        },
        {
          id: 'anc-vec-res',
          origin: [1.5, 2.25, 0],
          dir: [1, 0, 0],
          length: Math.max(0.25, Math.min(1.25, 0.75 * residualRatio)),
          accent: residualRatio < 0.25 ? 'motion' : 'electric',
          label: 'p_{\\text{res}}',
          layer: 'fieldVectors',
          formula: '\\Delta L = -20\\,\\lg(A_{\\text{res}}/A_0)',
          magnitudeText: `${reductionDb >= 0 ? '-' : '+'}${Math.abs(reductionDb).toFixed(1).replace('.', ',')} dB`,
          description: 'Resultierender Schalldruck am Trommelfell nach Überlagerung mit dem Gegenschall.',
        },
      ];

      // Plot: time waveform over 2 periods showing Störschall vs. Restschall
      const periodMs = 1000 / Math.max(40, freqHz);
      const xSpanMs = Math.min(25, Math.max(2, periodMs * 2));
      const ptsNoise: Array<[number, number]> = [];
      const ptsAnti: Array<[number, number]> = [];
      const ptsRes: Array<[number, number]> = [];
      for (let i = 0; i <= 72; i++) {
        const ms = (i / 72) * xSpanMs;
        const ph = 2 * Math.PI * freqHz * (ms * 1e-3) - t * 4.5;
        const yn = Math.sin(ph);
        const ya = gEff * Math.sin(ph + effPhaseRad);
        ptsNoise.push([ms, yn]);
        ptsAnti.push([ms, ya]);
        ptsRes.push([ms, yn + ya]);
      }

      return {
        experimentId: 'app-anc-headphones',
        time: t,
        bodies,
        vectors,
        trails,
        annotations: [
          {
            id: 'anc-ann-mic',
            position: [-0.55, 1.9, 0],
            title: 'Außen-Mikrofon (Feedforward)',
            detail: 'Misst die ankommende Störwelle $p_{\\text{Stör}}(t)$ noch bevor sie die Ohrmuschel durchdringt.',
          },
          {
            id: 'anc-ann-dsp',
            position: [-0.08, 2.38, 0],
            title: `DSP-Inverter ($\\tau = ${latencyMs.toFixed(2).replace('.', ',')}\\,\\text{ms}$)`,
            detail: `Invertiert das Signal um $${phaseDeg.toFixed(0)}^\\circ$. Durch die Rechenlatenz $\\tau$ entsteht ein Phasenfehler $\\Delta\\varphi_{\\text{err}} = 360^\\circ f \\tau = ${latencyPhaseDeg.toFixed(1).replace('.', ',')}^\\circ$!`,
          },
          {
            id: 'anc-ann-ear',
            position: [2.32, 2.15, 0],
            title: 'Trommelfell (Hörkanal)',
            detail: `Restamplitude $${(residualRatio * 100).toFixed(0)}\\,\\%$ → Lärmreduktion $${reductionDb >= 0 ? '-' : '+'}${Math.abs(reductionDb).toFixed(1).replace('.', ',')}\\,\\text{dB}$.`,
          },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamtansicht', position: [0.3, 3.2, 6.2], target: [0.1, 1.65, 0] },
          { id: 'cup', label: 'Ohrmuschel & DSP', position: [0.2, 2.1, 2.9], target: [0.1, 1.65, 0] },
          { id: 'ear', label: 'Hörkanal & Auslöschung', position: [2.1, 2.1, 3.1], target: [1.5, 1.6, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Schallweg', yAxis: '+y: Schalldruck p', zAxis: '+z: Ebenen' },
        view2D: {
          kind: 'application2D',
          title: '2D-Akustik-Interferenzanalysator (ANC)',
          variant: 'anc',
          anc: {
            freqHz,
            phaseDeg,
            effPhaseDeg,
            gain,
            latencyMs,
            ancOn,
            reductionDb,
            residualRatio,
            time: t,
          },
        },
        plot: {
          title: `ANC-Superposition (f = ${freqHz.toFixed(0)} Hz, Δφ_eff = ${effPhaseDeg.toFixed(0)}°)`,
          xLabel: 'Zeit t [ms]',
          yLabel: 'Schalldruck p / p₀',
          xMin: 0,
          xMax: xSpanMs,
          yMin: -2.4,
          yMax: 2.4,
          series: [
            { id: 'res', label: 'Restschall p_res(t) [rel.]', accent: 'motion', points: ptsRes },
            { id: 'noise', label: 'Störschall p_Stör(t) [rel.]', accent: 'forceEl', points: ptsNoise },
          ],
        },
        readouts: [
          {
            label: 'Dämpfung $\\Delta L$',
            value: `${reductionDb >= 0 ? '-' : '+'}${Math.abs(reductionDb).toFixed(1)}`,
            unit: 'dB',
            accent: reductionDb > 12 ? 'motion' : reductionDb < -1 ? 'forceEl' : 'electric',
          },
          { label: 'Effektive Phase $\\Delta\\varphi$', value: effPhaseDeg.toFixed(1), unit: '°', accent: 'magnetic' },
          { label: 'Restamplitude', value: (residualRatio * 100).toFixed(1), unit: '%', accent: 'electric' },
          { label: 'Latenz-Fehler', value: latencyPhaseDeg.toFixed(1), unit: '°', accent: latencyPhaseDeg > 25 ? 'forceEl' : 'neutral' },
        ],
        causalStepIndex: !ancOn ? 0 : reductionDb > 12 ? 3 : latencyPhaseDeg > 25 ? 2 : 1,
        statusBadge: !ancOn
          ? { label: 'ANC deaktiviert (0 dB)', detail: 'Störschall ungedämpft', tone: 'neutral' }
          : reductionDb > 12
            ? { label: `Auslöschung aktiv (−${reductionDb.toFixed(1).replace('.', ',')} dB)`, detail: `Δφ_eff ≈ ${effPhaseDeg.toFixed(0)}°`, tone: 'ok' }
            : reductionDb < -1
              ? { label: `Verstärkung (+${Math.abs(reductionDb).toFixed(1).replace('.', ',')} dB!)`, detail: 'Konstruktive Überlagerung', tone: 'alert' }
              : { label: 'Phasenfehler durch Latenz', detail: `Δφ_Latenz = ${latencyPhaseDeg.toFixed(0)}°`, tone: 'warn' },
        statusText: !ancOn
          ? 'ANC ausgeschaltet: Der äußere Störschall erreicht ungedämpft das Trommelfell ($0\\,\\text{dB}$).'
          : reductionDb > 12
            ? `Destruktive Interferenz ($\\Delta\\varphi_{\\text{eff}} \\approx 180^\\circ$): Lärm um $${reductionDb.toFixed(1).replace('.', ',')}\\,\\text{dB}$ ausgelöscht!`
            : reductionDb < -1
              ? `Achtung: Konstruktive Verstärkung ($+${Math.abs(reductionDb).toFixed(1).replace('.', ',')}\\,\\text{dB}$) wegen ungünstiger Phase!`
              : `Hohe Frequenz/Latenz verschiebt die Phase um $${latencyPhaseDeg.toFixed(0)}^\\circ$ — daher blockt ANC tiefe Brummtöne deutlich besser als hohe Stimmen!`,
        metrics: { reductionDb, residualRatio, effPhaseDeg, latencyPhaseDeg, ancOn: ancOn ? 1 : 0 },
      };
    },
  };
}

/**
 * 2. 3D-Elektromagnetische Welle, Lichtpolarisation & Photonen-Wellenpaket
 */
export function createEmWave3DRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const polMode = str(params, 'polMode', 'circular') as 'linear' | 'circular' | 'elliptical' | 'packet';
      const polAngleDeg = num(params, 'polAngleDeg', 0);
      const phaseLagDeg = num(params, 'phaseLagDeg', 90);
      const lambdaNm = num(params, 'lambdaNm', 532);
      const hasPolarizer = bool(params, 'hasPolarizer', false);
      const polarizerAngleDeg = num(params, 'polarizerAngleDeg', 45);

      const polRad = (polAngleDeg * Math.PI) / 180;
      const lagRad = (phaseLagDeg * Math.PI) / 180;
      const filtRad = (polarizerAngleDeg * Math.PI) / 180;

      // Wave number scaled inversely with wavelength for clear visual contrast (380 nm dense, 750 nm wide)
      const k = (2 * Math.PI) / (1.35 + ((lambdaNm - 380) / 370) * 1.45);
      const omega = 3.8;
      const yAxis = 1.65;
      const amp = 0.92;
      const filtX = 0.35;

      // Packet center cycles smoothly along bench [-3.2 .. +3.2]
      const packetX = -3.2 + ((t * 1.65) % 6.4);

      const evalField = (x: number): { ey: number; ez: number; by: number; bz: number } => {
        const ph = k * x - omega * t;
        let ey = 0;
        let ez = 0;
        if (polMode === 'linear') {
          const s = Math.sin(ph);
          ey = amp * s * Math.cos(polRad);
          ez = amp * s * Math.sin(polRad);
        } else if (polMode === 'circular') {
          ey = amp * Math.sin(ph);
          ez = amp * Math.cos(ph);
        } else if (polMode === 'elliptical') {
          ey = amp * Math.sin(ph);
          ez = amp * 0.72 * Math.sin(ph + lagRad);
        } else {
          // Gaussian photon wave packet
          const env = Math.exp(-Math.pow((x - packetX) / 0.85, 2));
          const s = Math.sin(ph * 1.65) * env;
          ey = amp * s * Math.cos(polRad);
          ez = amp * s * Math.sin(polRad);
        }

        // Apply optional linear polarizer downstream (x > filtX)
        if (hasPolarizer && x > filtX) {
          const ux = Math.cos(filtRad);
          const uz = Math.sin(filtRad);
          const proj = ey * ux + ez * uz;
          ey = proj * ux;
          ez = proj * uz;
        }

        // Exact Maxwell transversality in vacuum: B = (e_x × E) / c  =>  By = -Ez, Bz = +Ey
        return { ey, ez, by: -ez * 0.88, bz: ey * 0.88 };
      };

      // Exact transmitted intensity fraction (Malus law)
      let transmittedFrac = 1.0;
      if (hasPolarizer) {
        if (polMode === 'linear' || polMode === 'packet') {
          const c = Math.cos(polRad - filtRad);
          transmittedFrac = c * c;
        } else if (polMode === 'circular') {
          transmittedFrac = 0.5;
        } else {
          // Time-average of (sin(ph)*cos(a) + 0.72*sin(ph+lag)*sin(a))^2 / (0.5*(1 + 0.72^2))
          const ca = Math.cos(filtRad);
          const sa = Math.sin(filtRad);
          const numAvg = 0.5 * (ca * ca + 0.5184 * sa * sa + 2 * 0.72 * ca * sa * Math.cos(lagRad));
          transmittedFrac = Math.min(1, Math.max(0, numAvg / (0.5 * (1 + 0.5184))));
        }
      }

      const bodies: SceneBody3D[] = [
        // Optical rail bench
        { id: 'emw-rail', kind: 'box', position: [0, 0.1, 0], scale: [8.0, 0.2, 0.72], material: 'darkSteel', layer: 'apparatus' },
        { id: 'emw-axis', kind: 'cylinder', position: [0, yAxis, 0], rotation: [0, 0, Math.PI / 2], scale: [0.022, 7.1, 0.022], material: 'enamelSilver', layer: 'measuring' },
        // Source laser / dipole emitter on left
        ...buildLabStand('emw-src-st', -3.65, 0, yAxis - 0.34, 0.36),
        { id: 'emw-src-housing', kind: 'cylinder', position: [-3.65, yAxis, 0], rotation: [0, 0, Math.PI / 2], scale: [0.34, 0.52, 0.34], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'emw-src-lens', kind: 'disc', position: [-3.38, yAxis, 0], rotation: [0, Math.PI / 2, 0], scale: [0.24, 0.24, 1], material: 'glow:electric', spectralNm: lambdaNm, layer: 'micro' },
        // Receiver detector on right
        ...buildLabStand('emw-det-st', 3.65, 0, yAxis - 0.36, 0.36),
        { id: 'emw-det-body', kind: 'box', position: [3.65, yAxis, 0], scale: [0.28, 0.85, 0.85], material: 'darkSteel', layer: 'apparatus' },
        { id: 'emw-det-face', kind: 'box', position: [3.5, yAxis, 0], scale: [0.04, 0.66, 0.66], material: transmittedFrac > 0.08 ? 'glow:electric' : 'matteObsidian', spectralNm: transmittedFrac > 0.08 ? lambdaNm : undefined, layer: 'micro' },
      ];

      // Optional rotatable linear polarizer filter mounted along optical rail
      if (hasPolarizer) {
        bodies.push(
          ...buildLabStand('emw-pol-st', filtX, 0, yAxis - 1.02, 0.32),
          { id: 'emw-pol-ring', kind: 'torus', position: [filtX, yAxis, 0], rotation: [0, Math.PI / 2, 0], scale: [1.04, 1.04, 0.08], material: 'brass', layer: 'apparatus' },
          { id: 'emw-pol-glass', kind: 'cylinder', position: [filtX, yAxis, 0], rotation: [0, 0, Math.PI / 2], scale: [0.98, 0.04, 0.98], material: 'labGlass', layer: 'housing' },
          // Transmission axis bar rotated to filtRad!
          {
            id: 'emw-pol-axis',
            kind: 'box',
            position: [filtX, yAxis, 0],
            rotation: [filtRad, 0, 0],
            scale: [0.07, 1.92, 0.045],
            material: 'glow:electric',
            layer: 'measuring',
          }
        );
      }

      // 26 orthogonal 3D E-field & B-field comb bars along propagation axis!
      const eTips: Vec3[] = [];
      const bTips: Vec3[] = [];
      const N = 26;
      for (let i = 0; i <= N; i++) {
        const x = -3.25 + (i / N) * 6.5;
        const { ey, ez, by, bz } = evalField(x);
        const eMag = Math.hypot(ey, ez);
        const bMag = Math.hypot(by, bz);
        eTips.push([x, yAxis + ey, ez]);
        bTips.push([x, yAxis + by, bz]);

        if (eMag > 0.05) {
          const eRotX = Math.atan2(ez, ey);
          bodies.push({
            id: `emw-e-${i}`,
            kind: 'cylinder',
            position: [x, yAxis + ey * 0.5, ez * 0.5],
            rotation: [eRotX, 0, 0],
            scale: [0.024, eMag, 0.024],
            material: 'glow:electric',
            spectralNm: lambdaNm,
            layer: 'fieldVectors',
          });
        }
        if (bMag > 0.05) {
          const bRotX = Math.atan2(bz, by);
          bodies.push({
            id: `emw-b-${i}`,
            kind: 'cylinder',
            position: [x, yAxis + by * 0.5, bz * 0.5],
            rotation: [bRotX, 0, 0],
            scale: [0.02, bMag, 0.02],
            material: 'glow:magnetic',
            layer: 'fieldVectors',
          });
        }
      }

      const trails: Trail3D[] = [
        { id: 'emw-tr-e', points: eTips, accent: 'electric', spectralNm: lambdaNm, layer: 'trajectory' },
        { id: 'emw-tr-b', points: bTips, accent: 'magnetic', layer: 'trajectory' },
      ];

      // Sample live vectors at x = -1.2 (upstream) for interactive vector inspection
      const sampleX = -1.2;
      const sf = evalField(sampleX);
      const eLen = Math.max(0.15, Math.hypot(sf.ey, sf.ez));
      const bLen = Math.max(0.15, Math.hypot(sf.by, sf.bz));
      const vectors: Vector3D[] = [
        {
          id: 'emw-vec-k',
          origin: [-2.8, yAxis + 1.22, 0],
          dir: [1, 0, 0],
          length: 1.35,
          accent: 'motion',
          label: '\\vec{S} \\parallel \\vec{c}',
          layer: 'kinematicVectors',
          formula: '\\vec{S} = \\frac{1}{\\mu_0}(\\vec{E} \\times \\vec{B})',
          magnitudeText: `c = 3,00 · 10⁸ m/s`,
          description: 'Poynting-Vektor (Energiefluss) und Ausbreitungsrichtung stehen stets senkrecht auf E und B.',
        },
        {
          id: 'emw-vec-e',
          origin: [sampleX, yAxis, 0],
          dir: [0, sf.ey / eLen, sf.ez / eLen],
          length: Math.max(0.25, eLen),
          accent: 'electric',
          label: '\\vec{E}(x,t)',
          layer: 'fieldVectors',
          formula: 'E_0 = c \\cdot B_0',
          description: 'Elektrischer Feldvektor — bestimmt die Polarisationsebene der Welle.',
        },
        {
          id: 'emw-vec-b',
          origin: [sampleX, yAxis, 0],
          dir: [0, sf.by / bLen, sf.bz / bLen],
          length: Math.max(0.25, bLen),
          accent: 'magnetic',
          label: '\\vec{B}(x,t)',
          layer: 'fieldVectors',
          formula: '\\vec{E} \\perp \\vec{B} \\perp \\vec{c}',
          description: 'Magnetischer Feldvektor — schwingt stets exakt in Phase, aber um 90° gedreht zum E-Feld.',
        },
      ];

      // Plot: E_y(x) and E_z(x) transverse components along axis
      const ptsEy: Array<[number, number]> = [];
      const ptsEz: Array<[number, number]> = [];
      for (let i = 0; i <= 72; i++) {
        const x = -3.25 + (i / 72) * 6.5;
        const f = evalField(x);
        ptsEy.push([x, f.ey]);
        ptsEz.push([x, f.ez]);
      }

      const ePhotonEv = (CONST.h * CONST.c) / (lambdaNm * 1e-9 * CONST.e);
      const freqThz = CONST.c / (lambdaNm * 1e-9) / 1e12;
      const modeName =
        polMode === 'circular'
          ? 'Zirkular polarisiert (3D-Kino)'
          : polMode === 'elliptical'
            ? 'Elliptisch polarisiert'
            : polMode === 'packet'
              ? 'Photonen-Wellenpaket'
              : 'Linear polarisiert';

      return {
        experimentId: 'app-em-wave-3d',
        time: t,
        bodies,
        vectors,
        trails,
        annotations: [
          {
            id: 'emw-ann-ortho',
            position: [sampleX, yAxis + 1.15, 0],
            title: 'Transversalität ($\\vec{E} \\perp \\vec{B} \\perp \\vec{c}$)',
            detail: 'Beide Felder schwingen in Phase quer zur Ausbreitungsrichtung und bedingen sich wechselseitig nach den Maxwell-Gleichungen.',
          },
          ...(hasPolarizer
            ? [
                {
                  id: 'emw-ann-pol',
                  position: [filtX, yAxis + 1.18, 0] as Vec3,
                  title: `Polarisationsfilter ($\\alpha = ${polarizerAngleDeg.toFixed(0)}^\\circ$)`,
                  detail: `Lässt nur die Komponente parallel zur Durchlassachse hindurch → Transmission $${(transmittedFrac * 100).toFixed(1).replace('.', ',')}\\,\\%$ (Gesetz von Malus).`,
                },
              ]
            : []),
        ],
        cameraPresets: [
          { id: 'overview', label: '3D-Schrägansicht', position: [3.2, 3.6, 5.8], target: [0, yAxis, 0] },
          { id: 'front', label: 'Blick in den Strahl (Polarisation!)', position: [6.2, yAxis + 0.1, 0.05], target: [0, yAxis, 0] },
          { id: 'side', label: 'Seitenansicht E(x)', position: [0, yAxis + 0.3, 6.4], target: [0, yAxis, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Ausbreitung c', yAxis: '+y: Vertikal', zAxis: '+z: Querachse' },
        view2D: {
          kind: 'application2D',
          title: `2D-Polarisations- & Feldschnitt (${modeName})`,
          variant: 'emWave3D',
          emWave3D: {
            polMode,
            polAngleDeg,
            phaseLagDeg,
            lambdaNm,
            hasPolarizer,
            polarizerAngleDeg,
            transmittedFrac,
            time: t,
          },
        },
        plot: {
          title: `Querkomponenten E_y(x) & E_z(x) (${modeName})`,
          xLabel: 'Ausbreitungsachse x [rel.]',
          yLabel: 'Feldamplitude [rel.]',
          xMin: -3.25,
          xMax: 3.25,
          yMin: -1.15,
          yMax: 1.15,
          cursorX: hasPolarizer ? filtX : undefined,
          series: [
            { id: 'ey', label: 'E_y(x) [rel.]', accent: 'electric', points: ptsEy },
            { id: 'ez', label: 'E_z(x) [rel.]', accent: 'magnetic', points: ptsEz },
          ],
        },
        readouts: [
          { label: 'Wellenlänge $\\lambda$', value: lambdaNm.toFixed(0), unit: 'nm', accent: 'electric' },
          { label: 'Frequenz $f$', value: freqThz.toFixed(0), unit: 'THz', accent: 'magnetic' },
          { label: 'Photonenenergie $E_{\\text{Ph}}$', value: ePhotonEv.toFixed(2), unit: 'eV', accent: 'lorentz' },
          { label: 'Transmission $I/I_0$', value: (transmittedFrac * 100).toFixed(1), unit: '%', accent: 'motion' },
        ],
        causalStepIndex: hasPolarizer ? 3 : polMode === 'circular' ? 2 : polMode === 'packet' ? 1 : 0,
        statusText: `${modeName} · $\\lambda = ${lambdaNm.toFixed(0)}\\,\\text{nm}$ ($E_{\\text{Ph}} = ${ePhotonEv.toFixed(2).replace('.', ',')}\\,\\text{eV}$) · $\\vec{E} \\perp \\vec{B} \\perp \\vec{S}$.`,
        metrics: { transmittedFrac, lambdaNm, ePhotonEv, isCircular: polMode === 'circular' ? 1 : 0 },
      };
    },
  };
}

/**
 * 3. Induktionskochfeld & ICE-Wirbelstrombremse (Hochfrequenz-Induktion & Lenzsche Regel)
 */
export function createInductionCooktopRuntime(): ExperimentRuntime {
  let t = 0;
  let tempC = 22;
  let histT: Array<[number, number]> = [[0, 22]];

  const MATERIALS: Record<string, { label: string; muR: number; rhoOhmM: number; matToken: SceneBody3D['material'] }> = {
    ferriteSteel: { label: 'Edelstahl (ferromagnetisch)', muR: 180, rhoOhmM: 7.2e-7, matToken: 'enamelSilver' },
    castIron: { label: 'Gusseisen (Pfanne)', muR: 260, rhoOhmM: 9.8e-7, matToken: 'graphiteDark' },
    aluminum: { label: 'Aluminium (nicht magn.)', muR: 1.0, rhoOhmM: 2.8e-8, matToken: 'brushedAlu' },
    copper: { label: 'Kupfer (nicht magn.)', muR: 1.0, rhoOhmM: 1.7e-8, matToken: 'brushedCopper' },
    glass: { label: 'Glas / Keramik (Isolator)', muR: 1.0, rhoOhmM: 1e12, matToken: 'labGlass' },
  };

  return {
    reset() {
      t = 0;
      tempC = 22;
      histT = [[0, 22]];
    },
    step(dt, params) {
      t += dt;
      const mode = str(params, 'mode', 'cooktop');
      const matKey = str(params, 'material', 'ferriteSteel');
      const freqKhz = num(params, 'freqKhz', 25);
      const powerLevel = num(params, 'powerLevel', 7);
      const m = MATERIALS[matKey] ?? MATERIALS.ferriteSteel;

      // Exact Skin Depth δ = √(2ρ / (ω μ0 μr)) and Joule heating power P ∝ √(f · μr · ρ) * (level/9)^2
      const omega = 2 * Math.PI * freqKhz * 1e3;
      const skinM = m.rhoOhmM > 1e6 ? 999 : Math.sqrt((2 * m.rhoOhmM) / (omega * CONST.mu0 * m.muR));
      const powerW =
        m.rhoOhmM > 1e6
          ? 0
          : mode === 'cooktop'
            ? Math.min(2600, 185 * (powerLevel / 9) * (powerLevel / 9) * Math.sqrt((freqKhz / 25) * m.muR * (m.rhoOhmM / 1e-7)))
            : 0;

      // Thermal dynamics of 1 L water + pan (C_th ≈ 4500 J/K, sped up 18× for live lab classroom visibility)
      const cooling = 18 * (tempC - 22);
      const dT = ((powerW - cooling) / 4500) * dt * 18;
      tempC = Math.max(22, Math.min(100, tempC + dT));

      if (histT.length === 0 || t - histT[histT.length - 1][0] >= 0.08) {
        histT.push([t, mode === 'cooktop' ? tempC : skinM * 1000]);
        if (histT.length > 180) histT.shift();
      }
    },
    snapshot(params): ExperimentSnapshot {
      const mode = 'cooktop' as const;
      const matKey = str(params, 'material', 'ferriteSteel');
      const freqKhz = num(params, 'freqKhz', 25);
      const powerLevel = num(params, 'powerLevel', 7);
      const trainKmh = num(params, 'trainKmh', 200);
      const m = MATERIALS[matKey] ?? MATERIALS.ferriteSteel;

      const omega = 2 * Math.PI * freqKhz * 1e3;
      const skinDepthMm = m.rhoOhmM > 1e6 ? 999 : Math.sqrt((2 * m.rhoOhmM) / (omega * CONST.mu0 * m.muR)) * 1000;
      const powerW =
        m.rhoOhmM > 1e6
          ? 0
          : Math.min(2600, 185 * (powerLevel / 9) * (powerLevel / 9) * Math.sqrt((freqKhz / 25) * m.muR * (m.rhoOhmM / 1e-7)));

      // ICE linear eddy-current brake: F_brake ∝ v * B^2 * (level/9)^2 / (1 + (v/v_c)^2)
      const vMs = trainKmh / 3.6;
      const bNorm = powerLevel / 9;
      const brakingForceKn = m.rhoOhmM > 1e6 ? 0 : (145 * bNorm * bNorm * (vMs / 65)) / (1 + Math.pow(vMs / 95, 2));

      const acPhase = Math.sin(t * (3.2 + freqKhz * 0.08));
      const bodies: SceneBody3D[] = [];
      const vectors: Vector3D[] = [];
      const trails: Trail3D[] = [];

      if (mode === 'cooktop') {
        bodies.push(
          // Induction hob chassis
          { id: 'indc-base', kind: 'box', position: [0, 0.16, 0], scale: [5.4, 0.32, 4.4], material: 'matteObsidian', layer: 'apparatus' },
          // 6 radial dark ferrite flux concentrators underneath pancake coil
          ...Array.from({ length: 6 }, (_, i) => {
            const ang = (i / 6) * Math.PI * 2;
            return {
              id: `indc-ferrite-${i}`,
              kind: 'box' as const,
              position: [Math.cos(ang) * 0.88, 0.38, Math.sin(ang) * 0.88] as Vec3,
              rotation: [0, -ang, 0] as Vec3,
              scale: [1.32, 0.1, 0.16] as Vec3,
              material: 'ironCore' as const,
              layer: 'apparatus' as const,
            };
          }),
          // Flat concentric Litz-wire copper induction pancake coil (5 rings)
          ...Array.from({ length: 5 }, (_, i) => ({
            id: `indc-coil-${i}`,
            kind: 'torus' as const,
            position: [0, 0.5, 0] as Vec3,
            rotation: [Math.PI / 2, 0, 0] as Vec3,
            scale: [0.38 + i * 0.28, 0.38 + i * 0.28, 0.055] as Vec3,
            material: 'brushedCopper' as const,
            layer: 'apparatus' as const,
          })),
          // Glass-ceramic Ceran top plate (auto-fades on close zoom so coil shines through!)
          {
            id: 'indc-ceran',
            kind: 'box',
            position: [0, 0.66, 0],
            scale: [5.2, 0.09, 4.2],
            material: 'labGlass',
            layer: 'housing',
            autoFade: { focusPoint: [0, 0.52, 0], nearDist: 2.2, farDist: 5.5, minOpacity: 0.14 },
          },
          // Cooking pot resting flush on Ceran plate (y = 0.71..2.1)
          {
            id: 'indc-pot-base',
            kind: 'cylinder',
            position: [0, 0.79, 0],
            scale: [1.42, 0.16, 1.42],
            material: powerW > 700 && tempC > 50 ? 'tungstenWarm' : m.matToken,
            layer: 'apparatus',
          },
          {
            id: 'indc-pot-wall',
            kind: 'hollowCylinder',
            position: [0, 1.42, 0],
            scale: [1.42, 1.12, 1.42],
            material: m.matToken,
            geo: { innerRadius: 0.9, cutaway: true },
            layer: 'housing',
            autoFade: { focusPoint: [0, 1.1, 0], nearDist: 2.4, farDist: 5.2, minOpacity: 0.25 },
          },
          // Pot handles
          { id: 'indc-hdl-l', kind: 'box', position: [-1.62, 1.72, 0], scale: [0.38, 0.12, 0.34], material: 'bakeliteDark', layer: 'apparatus' },
          { id: 'indc-hdl-r', kind: 'box', position: [1.62, 1.72, 0], scale: [0.38, 0.12, 0.34], material: 'bakeliteDark', layer: 'apparatus' },
          // Water volume inside pot
          {
            id: 'indc-water',
            kind: 'cylinder',
            position: [0, 1.24, 0],
            scale: [1.26, 0.72, 1.26],
            material: 'translucent:magnetic',
            layer: 'micro',
          }
        );

        // Animated circular eddy currents inside ferromagnetic pot base
        if (powerW > 20) {
          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2 + t * 3.8 * Math.sign(acPhase || 1);
            bodies.push({
              id: `indc-eddy-${i}`,
              kind: 'sphere',
              position: [Math.cos(ang) * 0.96, 0.84, Math.sin(ang) * 0.96],
              scale: [0.07, 0.07, 0.07],
              material: 'glow:electric',
              layer: 'micro',
            });
          }
        }

        // Oscillating magnetic flux vectors penetrating Ceran plate into pot bottom
        for (const rOff of [-0.75, 0, 0.75]) {
          vectors.push({
            id: `indc-b-${rOff}`,
            origin: [rOff, 0.48, 0],
            dir: [0, acPhase >= 0 ? 1 : -1, 0],
            length: Math.max(0.25, 0.85 * Math.abs(acPhase) * bNorm),
            accent: 'magnetic',
            label: rOff === 0 ? '\\vec{B}(t)' : undefined,
            layer: 'fieldVectors',
            thickness: 0.78,
            formula: 'U_{\\text{ind}} = -\\dot{\\Phi}(t) \\propto f \\cdot B_0',
            description: 'Hochfrequentes magnetisches Wechselfeld (20–50 kHz) durchdringt die isolierende Glaskeramik verlustfrei.',
          });
        }
      } else {
        // ICE linear eddy-current rail brake!
        const railShift = ((t * (0.4 + vMs * 0.035)) % 1.2) - 0.6;
        bodies.push(
          { id: 'ice-bed', kind: 'box', position: [0, 0.1, 0], scale: [7.8, 0.2, 2.6], material: 'bakeliteDark', layer: 'apparatus' },
          // Continuous steel rail underneath
          { id: 'ice-rail-web', kind: 'box', position: [0, 0.44, 0], scale: [7.6, 0.48, 0.26], material: 'ironCore', layer: 'apparatus' },
          { id: 'ice-rail-head', kind: 'box', position: [0, 0.74, 0], scale: [7.6, 0.18, 0.46], material: 'enamelSilver', layer: 'apparatus' },
          // Moving rail sleepers / motion markers
          ...Array.from({ length: 7 }, (_, i) => ({
            id: `ice-mark-${i}`,
            kind: 'box' as const,
            position: [-3.6 + i * 1.2 - railShift, 0.23, 0] as Vec3,
            scale: [0.24, 0.08, 1.9] as Vec3,
            material: 'darkSteel' as const,
            layer: 'apparatus' as const,
          })),
          // Linear eddy-current brake frame hovering 7 mm above rail (zero mechanical friction!)
          { id: 'ice-yoke', kind: 'box', position: [0, 1.98, 0], scale: [4.2, 0.36, 0.72], material: 'brushedAlu', layer: 'apparatus' },
          ...Array.from({ length: 4 }, (_, i) => {
            const px = -1.35 + i * 0.9;
            return {
              id: `ice-pole-${i}`,
              kind: 'box' as const,
              position: [px, 1.42, 0] as Vec3,
              scale: [0.44, 0.82, 0.44] as Vec3,
              material: (i % 2 === 0 ? 'enamelRed' : 'enamelBlue') as SceneBody3D['material'],
              layer: 'apparatus' as const,
            };
          }),
          ...Array.from({ length: 4 }, (_, i) => {
            const px = -1.35 + i * 0.9;
            return {
              id: `ice-coil-${i}`,
              kind: 'helix' as const,
              position: [px, 1.42, 0] as Vec3,
              scale: [0.3, 0.62, 0.3] as Vec3,
              material: 'brushedCopper' as const,
              geo: { turns: 6, tubeRadius: 0.045 },
              layer: 'apparatus' as const,
            };
          })
        );
        // Glowing eddy current rings in rail head directly under poles
        for (let i = 0; i < 4; i++) {
          const px = -1.35 + i * 0.9;
          bodies.push({
            id: `ice-eddy-${i}`,
            kind: 'torus',
            position: [px, 0.85, 0],
            rotation: [Math.PI / 2, 0, 0],
            scale: [0.28, 0.28, 0.03],
            material: brakingForceKn > 5 ? 'glow:electric' : 'darkSteel',
            layer: 'micro',
          });
        }
        vectors.push(
          {
            id: 'ice-v',
            origin: [-2.2, 2.35, 0],
            dir: [1, 0, 0],
            length: 0.5 + (trainKmh / 300) * 1.1,
            accent: 'motion',
            label: '\\vec{v}_{\\text{ICE}}',
            layer: 'kinematicVectors',
            magnitudeText: `${trainKmh.toFixed(0)} km/h`,
          },
          {
            id: 'ice-f',
            origin: [1.6, 1.2, 0.45],
            dir: [-1, 0, 0],
            length: Math.max(0.25, Math.min(1.6, brakingForceKn / 65)),
            accent: 'lorentz',
            label: '\\vec{F}_{\\text{Lenz}}',
            layer: 'forceVectors',
            formula: 'F_{\\text{B}} \\propto v \\cdot B^2 / \\rho',
            magnitudeText: `${brakingForceKn.toFixed(1).replace('.', ',')} kN`,
            description: 'Verschleißfreie Lenzsche Wirbelstrom-Bremskraft entgegen der Fahrtrichtung.',
          }
        );
      }

      // Plot: for cooktop -> heating curve T(t); for ICE -> braking force F_B(v) curve
      const iceCurve: Array<[number, number]> = [];
      for (let v = 0; v <= 300; v += 15) {
        const vm = v / 3.6;
        const fb = m.rhoOhmM > 1e6 ? 0 : (145 * bNorm * bNorm * (vm / 65)) / (1 + Math.pow(vm / 95, 2));
        iceCurve.push([v, fb]);
      }

      return {
        experimentId: 'app-induction-cooktop',
        time: t,
        bodies,
        vectors,
        trails,
        annotations:
          mode === 'cooktop'
            ? [
                { id: 'indc-ann-coil', position: [0, 0.42, 1.35], title: `Kupfer-Flachspule (${freqKhz} kHz)`, detail: 'Wechselstrom erzeugt ein starkes, schnell wechselndes Magnetfeld durch die kalte Glaskeramik.' },
                { id: 'indc-ann-pot', position: [0, 1.1, 1.45], title: `Topfboden: ${m.label}`, detail: powerW > 50 ? `Wirbelströme heizen direkt im Metall ($P = ${powerW.toFixed(0)}\\,\\text{W}$, Skin-Tiefe $\\delta = ${skinDepthMm.toFixed(2).replace('.', ',')}\\,\\text{mm}$).` : 'Kein ferromagnetischer Leiter — nahezu keine Induktionsheizung!' },
              ]
            : [
                { id: 'ice-ann-gap', position: [0, 0.96, 0.55], title: '7 mm Luftspalt (verschleißfrei)', detail: 'Kein mechanischer Kontakt: Die Wirbelströme in der Stahlschiene erzeugen nach Lenz die Bremskraft.' },
              ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamtansicht', position: [4.2, 3.6, 5.2], target: [0, 1.05, 0] },
          { id: 'coil', label: mode === 'cooktop' ? 'Spule unter Ceranfeld' : 'Luftspalt & Wirbelströme', position: [1.8, 1.75, 2.5], target: [0, 0.85, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Länge', yAxis: '+y: Feld B(t)', zAxis: '+z: Tiefe' },
        view2D: {
          kind: 'application2D',
          title: mode === 'cooktop' ? '2D-Induktionsschnitt & Materialvergleich' : '2D-ICE-Wirbelstrombremse',
          variant: 'inductionCooktop',
          inductionCooktop: {
            mode,
            materialLabel: m.label,
            freqKhz,
            powerW,
            tempC,
            skinDepthMm: Math.min(50, skinDepthMm),
            brakingForceKn,
            trainKmh,
            time: t,
          },
        },
        plot:
          mode === 'cooktop'
            ? {
                title: `Aufheizkurve T(t) (${m.label})`,
                xLabel: 'Zeit t [s]',
                yLabel: 'Temperatur T [°C]',
                xMin: Math.max(0, t - 25),
                xMax: Math.max(25, t),
                yMin: 15,
                yMax: 105,
                series: [{ id: 'temp', label: 'Topftemperatur T(t) [°C]', accent: 'forceEl', points: histT }],
              }
            : {
                title: 'ICE-Wirbelstrombremse: Bremskraft F_B(v)',
                xLabel: 'Geschwindigkeit v [km/h]',
                yLabel: 'Bremskraft F [kN]',
                xMin: 0,
                xMax: 300,
                yMin: 0,
                yMax: 110,
                cursorX: trainKmh,
                series: [{ id: 'fb', label: 'Bremskraft F_B(v) [kN]', accent: 'lorentz', points: iceCurve }],
              },
        readouts:
          mode === 'cooktop'
            ? [
                { label: 'Heizleistung $P$', value: powerW.toFixed(0), unit: 'W', accent: powerW > 500 ? 'forceEl' : 'neutral' },
                { label: 'Temperatur $T$', value: tempC.toFixed(1), unit: '°C', accent: 'electric' },
                { label: 'Skin-Tiefe $\\delta$', value: skinDepthMm > 100 ? '∞' : skinDepthMm.toFixed(2), unit: skinDepthMm > 100 ? '' : 'mm', accent: 'magnetic' },
                { label: 'Frequenz $f$', value: freqKhz.toFixed(0), unit: 'kHz', accent: 'motion' },
              ]
            : [
                { label: 'Bremskraft $F_{\\text{B}}$', value: brakingForceKn.toFixed(1), unit: 'kN', accent: 'lorentz' },
                { label: 'Zugtempo $v$', value: trainKmh.toFixed(0), unit: 'km/h', accent: 'motion' },
                { label: 'Bremsleistung $P$', value: ((brakingForceKn * vMs) / 1000).toFixed(2), unit: 'MW', accent: 'forceEl' },
                { label: 'Luftspalt', value: '7,0', unit: 'mm', accent: 'magnetic' },
              ],
        causalStepIndex: powerW > 600 ? 2 : powerW === 0 ? 0 : 1,
        statusText:
          mode === 'cooktop'
            ? powerW === 0
              ? `${m.label} leitet keinen Strom — das Kochfeld erkennt keinen Topf und bleibt kalt ($P = 0\\,\\text{W}$).`
              : `${m.label}: Induzierte Wirbelströme liefern $P = ${powerW.toFixed(0)}\\,\\text{W}$ bei Skin-Tiefe $\\delta = ${skinDepthMm.toFixed(2).replace('.', ',')}\\,\\text{mm}$.`
            : `ICE-Wirbelstrombremse bei $v = ${trainKmh.toFixed(0)}\\,\\text{km/h}$: $F_{\\text{B}} = ${brakingForceKn.toFixed(1).replace('.', ',')}\\,\\text{kN}$ völlig verschleißfrei!`,
        metrics: { powerW, tempC, skinDepthMm, brakingForceKn },
      };
    },
  };
}

/**
 * 4. Knautschzone, Airbag & Kraftstoß (Crashtest-Labor — Mechanik)
 */
export function createCrumpleZoneRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const v0Kmh = num(params, 'v0Kmh', 50);
      const massKg = num(params, 'massKg', 1400);
      const stopDistCm = num(params, 'stopDistCm', 65);
      const hasAirbag = bool(params, 'hasAirbag', true);

      const v0 = v0Kmh / 3.6;
      const stopDistM = Math.max(0.04, stopDistCm / 100);
      const effDistM = stopDistM + (hasAirbag ? 0.28 : 0);
      const impulseNs = massKg * v0;
      const eKinKj = (0.5 * massKg * v0 * v0) / 1000;
      const avgAccel = (v0 * v0) / (2 * effDistM);
      const avgForceKn = (massKg * avgAccel) / 1000;
      // Half-sine realistic pulse peak is π/2 ≈ 1.57× average!
      const peakG = (avgAccel * (Math.PI / 2)) / CONST.g;
      const durationMs = ((2 * effDistM) / Math.max(0.1, v0)) * 1000;

      // Repeating slow-motion crash cycle (4.2 s cycle: 0..2.0 approach, 2.0..2.8 crumple+airbag, 2.8..4.2 hold)
      const cycle = t % 4.2;
      let carX = -3.1;
      let crushFrac = 0;
      let airbagFrac = 0;
      let curForceFrac = 0;
      if (cycle < 1.9) {
        carX = -3.1 + (cycle / 1.9) * 3.85;
      } else if (cycle < 2.8) {
        const u = (cycle - 1.9) / 0.9;
        crushFrac = Math.sin(u * Math.PI * 0.5);
        airbagFrac = hasAirbag ? Math.min(1, u * 1.9) : 0;
        curForceFrac = Math.sin(u * Math.PI);
        carX = 0.75 + crushFrac * (0.18 + Math.min(0.65, stopDistM * 0.75));
      } else {
        crushFrac = 1;
        airbagFrac = hasAirbag ? 1 : 0;
        carX = 0.75 + (0.18 + Math.min(0.65, stopDistM * 0.75));
      }

      const noseLen = Math.max(0.18, 0.25 + stopDistM * 0.78 * (1 - 0.72 * crushFrac));
      const noseCenterX = carX + 0.76 + noseLen * 0.5;
      const wallFaceX = 2.15;

      const bodies: SceneBody3D[] = [
        // Crash test track & concrete barrier
        { id: 'cr-track', kind: 'box', position: [-0.3, 0.08, 0], scale: [8.4, 0.16, 2.4], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'cr-rail-f', kind: 'box', position: [-0.7, 0.2, 0.68], scale: [6.8, 0.08, 0.08], material: 'enamelSilver', layer: 'apparatus' },
        { id: 'cr-rail-b', kind: 'box', position: [-0.7, 0.2, -0.68], scale: [6.8, 0.08, 0.08], material: 'enamelSilver', layer: 'apparatus' },
        // Concrete crash barrier wall (x = 2.15..3.35)
        { id: 'cr-wall', kind: 'box', position: [2.75, 1.25, 0], scale: [1.2, 2.2, 2.3], material: 'darkSteel', layer: 'apparatus' },
        { id: 'cr-wall-plate', kind: 'box', position: [wallFaceX - 0.03, 1.05, 0], scale: [0.06, 1.5, 1.8], material: 'brass', layer: 'apparatus' },
        // Sled chassis & passenger safety cell
        { id: 'cr-chassis', kind: 'box', position: [carX, 0.48, 0], scale: [1.52, 0.24, 1.12], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'cr-cabin-back', kind: 'box', position: [carX - 0.64, 1.08, 0], scale: [0.16, 0.96, 1.08], material: 'darkSteel', layer: 'apparatus' },
        { id: 'cr-cabin-roof', kind: 'box', position: [carX - 0.06, 1.56, 0], scale: [1.28, 0.1, 1.08], material: 'brushedAlu', layer: 'apparatus' },
        // 4 wheels
        { id: 'cr-w1', kind: 'cylinder', position: [carX - 0.48, 0.32, 0.62], rotation: [Math.PI / 2, 0, 0], scale: [0.22, 0.14, 0.22], material: 'rubberFoot', layer: 'apparatus' },
        { id: 'cr-w2', kind: 'cylinder', position: [carX - 0.48, 0.32, -0.62], rotation: [Math.PI / 2, 0, 0], scale: [0.22, 0.14, 0.22], material: 'rubberFoot', layer: 'apparatus' },
        { id: 'cr-w3', kind: 'cylinder', position: [carX + 0.48, 0.32, 0.62], rotation: [Math.PI / 2, 0, 0], scale: [0.22, 0.14, 0.22], material: 'rubberFoot', layer: 'apparatus' },
        { id: 'cr-w4', kind: 'cylinder', position: [carX + 0.48, 0.32, -0.62], rotation: [Math.PI / 2, 0, 0], scale: [0.22, 0.14, 0.22], material: 'rubberFoot', layer: 'apparatus' },
        // Collapsible aluminum front crumple zone ribs!
        {
          id: 'cr-crumple-core',
          kind: 'box',
          position: [Math.min(wallFaceX - noseLen * 0.5 - 0.04, noseCenterX), 0.72, 0],
          scale: [noseLen, 0.44, 0.96],
          material: crushFrac > 0.2 ? 'tungstenWarm' : 'brushedCopper',
          layer: 'apparatus',
        },
        // Test dummy torso + head inside safety cell
        { id: 'cr-dummy-torso', kind: 'box', position: [carX - 0.18 + crushFrac * (hasAirbag ? 0.14 : 0.04), 0.96, 0], scale: [0.24, 0.56, 0.38], material: 'brass', layer: 'apparatus' },
        { id: 'cr-dummy-head', kind: 'sphere', position: [carX - 0.15 + crushFrac * (hasAirbag ? 0.22 : 0.06), 1.38, 0], scale: [0.16, 0.18, 0.16], material: 'brass', layer: 'apparatus' },
        // Steering wheel / dashboard
        { id: 'cr-dash', kind: 'box', position: [carX + 0.58, 0.98, 0], scale: [0.18, 0.52, 1.0], material: 'matteObsidian', layer: 'apparatus' },
      ];

      // Deploying airbag cushion!
      if (hasAirbag && airbagFrac > 0.04) {
        const r = 0.08 + airbagFrac * 0.24;
        bodies.push({
          id: 'cr-airbag',
          kind: 'sphere',
          position: [carX + 0.32, 1.24, 0],
          scale: [r * 1.05, r * 1.15, r * 1.25],
          material: 'ceramicWhite',
          layer: 'micro',
        });
      }

      const vectors: Vector3D[] = [
        {
          id: 'cr-v',
          origin: [carX, 1.85, 0],
          dir: [1, 0, 0],
          length: Math.max(0.12, (v0 / 30) * 1.2 * (1 - crushFrac)),
          accent: 'motion',
          label: '\\vec{v}_0',
          layer: 'kinematicVectors',
          formula: 'p = m \\cdot v_0',
          magnitudeText: `${v0Kmh.toFixed(0)} km/h`,
        },
        {
          id: 'cr-f',
          origin: [carX + 0.6, 1.85, 0],
          dir: [-1, 0, 0],
          length: Math.max(0.25, Math.min(2.0, (peakG / 45) * (0.25 + 0.95 * curForceFrac))),
          accent: peakG > 40 ? 'forceEl' : 'electric',
          label: '\\vec{F}_{\\text{Brems}}',
          layer: 'forceVectors',
          formula: '\\Delta p = \\int F(t)\\,\\mathrm{d}t = \\bar{F}\\cdot\\Delta t',
          magnitudeText: `${(avgForceKn * (Math.PI / 2)).toFixed(0)} kN (${peakG.toFixed(0)} g)`,
          description: 'Bremskraft beim Aufprall: Je länger der Bremsweg s bzw. Δt, desto kleiner die Spitzenkraft bei identischem Impuls Δp!',
        },
      ];

      // Plot: exact F(t) half-sine pulse vs rigid reference (0.12 m) showing equal shaded impulse area!
      const tMaxMs = Math.max(120, Math.ceil(durationMs * 1.35));
      const ptsCurrent: Array<[number, number]> = [];
      const ptsRigid: Array<[number, number]> = [];
      const rigidDurMs = ((2 * 0.12) / Math.max(0.1, v0)) * 1000;
      const rigidPeakKn = ((massKg * v0 * v0) / (2 * 0.12) * (Math.PI / 2)) / 1000;
      const curPeakKn = avgForceKn * (Math.PI / 2);

      for (let i = 0; i <= 72; i++) {
        const ms = (i / 72) * tMaxMs;
        const fc = ms <= durationMs ? curPeakKn * Math.sin((Math.PI * ms) / Math.max(1, durationMs)) : 0;
        const fr = ms <= rigidDurMs ? rigidPeakKn * Math.sin((Math.PI * ms) / Math.max(1, rigidDurMs)) : 0;
        ptsCurrent.push([ms, fc]);
        ptsRigid.push([ms, Math.min(curPeakKn * 2.5 + 300, fr)]);
      }

      return {
        experimentId: 'app-crumple-zone',
        time: t,
        bodies,
        vectors,
        trails: [],
        annotations: [
          {
            id: 'cr-ann-zone',
            position: [carX + 0.9, 1.15, 0.55],
            title: `Knautschzone ($s = ${stopDistCm}\\,\\text{cm}$)`,
            detail: `Wandelt $E_{\\text{kin}} = ${eKinKj.toFixed(0)}\\,\\text{kJ}$ durch plastische Verformung um und dehnt die Stoßzeit auf $\\Delta t = ${durationMs.toFixed(0)}\\,\\text{ms}$.`,
          },
          {
            id: 'cr-ann-bag',
            position: [carX + 0.22, 1.65, 0],
            title: hasAirbag ? 'Airbag aktiv (+28 cm Bremsweg)' : 'Ohne Airbag!',
            detail: `Spitzenbelastung: $${peakG.toFixed(1).replace('.', ',')}\\,g$ (kritische Grenze für Insassen $\\approx 40\\,g$).`,
          },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Seitenansicht Crashtest', position: [0.3, 2.5, 6.8], target: [0.4, 0.95, 0] },
          { id: 'cabin', label: 'Insasse & Airbag', position: [0.8, 1.8, 2.9], target: [0.9, 1.1, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Fahrtrichtung', yAxis: '+y: Höhe', zAxis: '+z: Breite' },
        view2D: {
          kind: 'application2D',
          title: '2D-Kraftstoß-Analyse: Gleiches Δp, drastisch kleinere Spitzenkraft',
          variant: 'crumpleZone',
          crumpleZone: {
            v0Kmh,
            massKg,
            stopDistM: effDistM,
            hasAirbag,
            impulseNs,
            peakG,
            avgForceKn,
            durationMs,
            impactProgress: crushFrac,
          },
        },
        plot: {
          title: `Kraft-Zeit-Stoß F(t) (Δp = ${(impulseNs / 1000).toFixed(1).replace('.', ',')} kN·s)`,
          xLabel: 'Stoßzeit t [ms]',
          yLabel: 'Kraft F [kN]',
          xMin: 0,
          xMax: tMaxMs,
          yMin: 0,
          yMax: Math.max(250, Math.ceil(curPeakKn * 1.35)),
          series: [{ id: 'ft', label: 'Aktueller Aufbau F(t) [kN]', accent: peakG > 40 ? 'forceEl' : 'motion', points: ptsCurrent }],
        },
        readouts: [
          { label: 'Spitzenlast', value: peakG.toFixed(1), unit: 'g', accent: peakG > 40 ? 'forceEl' : 'motion' },
          { label: 'Stoßdauer $\\Delta t$', value: durationMs.toFixed(1), unit: 'ms', accent: 'magnetic' },
          { label: 'Kraftstoß $\\Delta p$', value: (impulseNs / 1000).toFixed(1), unit: 'kN·s', accent: 'electric' },
          { label: 'Mittlere Kraft $\\bar{F}$', value: avgForceKn.toFixed(0), unit: 'kN', accent: 'lorentz' },
        ],
        causalStepIndex: peakG > 40 ? 0 : hasAirbag ? 3 : 2,
        statusText: `Aufprall bei $${v0Kmh}\\,\\text{km/h}$ ($\\Delta p = ${(impulseNs / 1000).toFixed(1).replace('.', ',')}\\,\\text{kN}\\cdot\\text{s}$): Bremsweg $${(effDistM * 100).toFixed(0)}\\,\\text{cm}$ → $${peakG.toFixed(1).replace('.', ',')}\\,g$ (${peakG > 40 ? 'lebensgefährlich!' : 'überlebbar'}).`,
        metrics: { peakG, durationMs, impulseNs, avgForceKn, effDistM },
      };
    },
  };
}

/**
 * 5. GPS-Satellitennavigation & Relativistische Zeitkorrektur (SRT + ART)
 */
export function createGpsRelativityRuntime(): ExperimentRuntime {
  let t = 0;

  const M_EARTH = 5.9722e24;
  const R_EARTH = 6.371e6;
  const SEC_DAY = 86400;

  function calcDrift(altKm: number): {
    vOrbKms: number;
    srtUsDay: number;
    artUsDay: number;
    netUsDay: number;
    driftKmDay: number;
  } {
    const r = R_EARTH + altKm * 1000;
    const v = Math.sqrt((CONST.G * M_EARTH) / r);
    const srtUsDay = -SEC_DAY * ((v * v) / (2 * CONST.c * CONST.c)) * 1e6;
    const artUsDay = SEC_DAY * ((CONST.G * M_EARTH) / (CONST.c * CONST.c)) * (1 / R_EARTH - 1 / r) * 1e6;
    const netUsDay = srtUsDay + artUsDay;
    const driftKmDay = (Math.abs(netUsDay) * 1e-6 * CONST.c) / 1000;
    return { vOrbKms: v / 1000, srtUsDay, artUsDay, netUsDay, driftKmDay };
  }

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const altitudeKm = num(params, 'altitudeKm', 20200);
      const correctionOn = bool(params, 'correctionOn', true);

      const { vOrbKms, srtUsDay, artUsDay, netUsDay, driftKmDay } = calcDrift(altitudeKm);
      const effectiveDriftKm = correctionOn ? 0.003 : driftKmDay;

      const earthY = 1.85;
      const earthR = 1.05;
      // Visually mapped orbit radius (1.42 for LEO 400 km up to 3.35 for GEO 35 786 km)
      const orbR = 1.38 + (Math.log10(Math.max(350, altitudeKm) / 350) / Math.log10(36000 / 350)) * 1.92;
      const orbAng = t * (0.38 + (1.5 / orbR) * 0.42);
      const satX = Math.cos(orbAng) * orbR;
      const satZ = Math.sin(orbAng) * orbR;
      const satY = earthY + Math.sin(orbAng * 0.5) * 0.55;

      // Receiver pin on Earth surface facing +X/+Z
      const rxX = earthR * 0.72;
      const rxY = earthY + earthR * 0.42;
      const rxZ = earthR * 0.55;

      const bodies: SceneBody3D[] = [
        // Pedestal base
        { id: 'gps-base', kind: 'cylinder', position: [0, 0.06, 0], scale: [3.6, 0.12, 3.6], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'gps-stem', kind: 'cylinder', position: [0, 0.44, 0], scale: [0.1, 0.72, 0.1], material: 'brass', layer: 'apparatus' },
        // Earth sphere + equator & meridian coordinate rings
        { id: 'gps-earth', kind: 'sphere', position: [0, earthY, 0], scale: [earthR, earthR, earthR], material: 'enamelBlue', layer: 'apparatus' },
        { id: 'gps-eq', kind: 'torus', position: [0, earthY, 0], rotation: [Math.PI / 2, 0, 0], scale: [earthR + 0.03, earthR + 0.03, 0.02], material: 'enamelSilver', layer: 'measuring' },
        { id: 'gps-mer', kind: 'torus', position: [0, earthY, 0], scale: [earthR + 0.03, earthR + 0.03, 0.02], material: 'enamelSilver', layer: 'measuring' },
        // Orbital ring
        { id: 'gps-orbit', kind: 'torus', position: [0, earthY, 0], rotation: [Math.PI / 2, 0, 0], scale: [orbR, orbR, 0.022], material: 'glow:magnetic', layer: 'measuring' },
        // Detailed multi-part GPS Satellite (gold bus, twin solar wings, dish, atomic clock pulse)
        { id: 'gps-sat-bus', kind: 'box', position: [satX, satY, satZ], rotation: [0, -orbAng, 0], scale: [0.34, 0.34, 0.34], material: 'brass', layer: 'apparatus' },
        { id: 'gps-sat-wing1', kind: 'box', position: [satX + Math.sin(orbAng) * 0.65, satY, satZ - Math.cos(orbAng) * 0.65], rotation: [0, -orbAng, 0], scale: [0.24, 0.04, 0.85], material: 'enamelBlue', layer: 'apparatus' },
        { id: 'gps-sat-wing2', kind: 'box', position: [satX - Math.sin(orbAng) * 0.65, satY, satZ + Math.cos(orbAng) * 0.65], rotation: [0, -orbAng, 0], scale: [0.24, 0.04, 0.85], material: 'enamelBlue', layer: 'apparatus' },
        { id: 'gps-sat-dish', kind: 'cone', position: [satX * 0.9, satY - 0.14, satZ * 0.9], scale: [0.16, 0.14, 0.16], material: 'ceramicWhite', layer: 'apparatus' },
        {
          id: 'gps-sat-clk',
          kind: 'sphere',
          position: [satX, satY + 0.26, satZ],
          scale: [0.085, 0.085, 0.085],
          material: Math.sin(t * 9) > 0 ? 'glow:electric' : 'tungstenWarm',
          layer: 'micro',
        },
        // Smartphone GPS receiver pin on Earth surface
        { id: 'gps-rx-pin', kind: 'sphere', position: [rxX, rxY, rxZ], scale: [0.09, 0.09, 0.09], material: 'glow:motion', layer: 'apparatus' },
        // Visible GPS error drift ring on Earth when correction is turned OFF!
        {
          id: 'gps-err-ring',
          kind: 'torus',
          position: [rxX, rxY, rxZ],
          rotation: [0.55, 0.72, 0],
          scale: [correctionOn ? 0.13 : Math.min(0.62, 0.18 + driftKmDay * 0.032), correctionOn ? 0.13 : Math.min(0.62, 0.18 + driftKmDay * 0.032), 0.025],
          material: correctionOn ? 'glow:motion' : 'glow:forceEl',
          layer: 'measuring',
        },
      ];

      const trails: Trail3D[] = [
        { id: 'gps-rf-beam', points: [[satX, satY, satZ], [rxX, rxY, rxZ]], accent: correctionOn ? 'motion' : 'forceEl', layer: 'trajectory' },
      ];

      const vectors: Vector3D[] = [
        {
          id: 'gps-v-orb',
          origin: [satX, satY, satZ],
          dir: [-Math.sin(orbAng), 0, Math.cos(orbAng)],
          length: Math.max(0.45, vOrbKms / 6.5),
          accent: 'motion',
          label: '\\vec{v}_{\\text{Orb}}',
          layer: 'kinematicVectors',
          formula: 'v = \\sqrt{G M_{\\text{E}} / r}',
          magnitudeText: `${vOrbKms.toFixed(2).replace('.', ',')} km/s`,
          description: 'Bahngeschwindigkeit des Satelliten — verursacht die SRT-Zeitdilatation (Uhr geht langsamer).',
        },
        {
          id: 'gps-g',
          origin: [satX, satY, satZ],
          dir: [-satX / orbR, -(satY - earthY) / orbR, -satZ / orbR],
          length: 0.75,
          accent: 'electric',
          label: '\\vec{g}(r)',
          layer: 'fieldVectors',
          formula: '\\Delta t_{\\text{ART}} = \\frac{G M_{\\text{E}}}{c^2}(\\frac{1}{R_{\\text{E}}} - \\frac{1}{r})',
          description: 'Schwächeres Gravitationspotential im Orbit lässt die Satelliten-Atomuhr nach ART schneller ticken!',
        },
      ];

      // Plot: SRT, ART, and Net drift (µs/Tag) vs altitude (0..36 000 km)
      const ptsNet: Array<[number, number]> = [];
      const ptsArt: Array<[number, number]> = [];
      const ptsSrt: Array<[number, number]> = [];
      for (let h = 200; h <= 36000; h += 600) {
        const d = calcDrift(h);
        ptsNet.push([h / 1000, d.netUsDay]);
        ptsArt.push([h / 1000, d.artUsDay]);
        ptsSrt.push([h / 1000, d.srtUsDay]);
      }

      return {
        experimentId: 'app-gps-relativity',
        time: t,
        bodies,
        vectors,
        trails,
        annotations: [
          {
            id: 'gps-ann-sat',
            position: [satX, satY + 0.55, satZ],
            title: `Satellit ($h = ${altitudeKm.toFixed(0)}\\,\\text{km}$)`,
            detail: `SRT: $${srtUsDay.toFixed(2).replace('.', ',')}\\,\\mu\\text{s/d}$ · ART: $+${artUsDay.toFixed(2).replace('.', ',')}\\,\\mu\\text{s/d}$ → Netto: $${netUsDay >= 0 ? '+' : ''}${netUsDay.toFixed(2).replace('.', ',')}\\,\\mu\\text{s/d}$.`,
          },
          {
            id: 'gps-ann-rx',
            position: [rxX + 0.25, rxY + 0.35, rxZ],
            title: correctionOn ? 'GPS-Empfänger (Relativität KORRIGIERT)' : `OHNE Korrektur: ${driftKmDay.toFixed(1).replace('.', ',')} km/Tag Drift!`,
            detail: 'Ohne Werksverstimmung der Atomuhr (10,22999999543 MHz statt 10,23 MHz) wäre GPS nach einem Tag unbrauchbar.',
          },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Orbit & Erde', position: [4.6, 4.2, 5.4], target: [0, earthY, 0] },
          { id: 'earth', label: 'Empfänger & Drift-Kreis', position: [2.6, 2.8, 2.9], target: [rxX, rxY, rxZ] },
        ],
        coordinateLegend: { xAxis: '+x: Äquatorebene', yAxis: '+y: Erdachse', zAxis: '+z: Orbit' },
        view2D: {
          kind: 'application2D',
          title: '2D-Relativitätsbilanz: SRT vs. ART nach Bahnhöhe',
          variant: 'gpsRelativity',
          gpsRelativity: {
            altitudeKm,
            srtUsDay,
            artUsDay,
            netUsDay,
            driftKmDay,
            correctionOn,
          },
        },
        plot: {
          title: 'Uhrgang-Drift Δt(h): SRT (blau) vs. Netto (orange)',
          xLabel: 'Bahnhöhe h [1000 km]',
          yLabel: 'Drift Δt [µs/Tag]',
          xMin: 0,
          xMax: 36,
          yMin: -32,
          yMax: 55,
          cursorX: altitudeKm / 1000,
          series: [
            { id: 'net', label: 'Netto-Drift Δt_ges [µs/d]', accent: 'electric', points: ptsNet },
            { id: 'srt', label: 'SRT-Anteil [µs/d]', accent: 'magnetic', points: ptsSrt },
          ],
        },
        readouts: [
          { label: 'Netto-Zeitdrift', value: `${netUsDay >= 0 ? '+' : ''}${netUsDay.toFixed(2)}`, unit: 'µs/d', accent: 'electric' },
          { label: 'Ortsfehler / Tag', value: effectiveDriftKm < 0.01 ? '0,003' : effectiveDriftKm.toFixed(2), unit: 'km/d', accent: correctionOn ? 'motion' : 'forceEl' },
          { label: 'SRT (Tempo)', value: srtUsDay.toFixed(2), unit: 'µs/d', accent: 'magnetic' },
          { label: 'ART (Gravitation)', value: `+${artUsDay.toFixed(2)}`, unit: 'µs/d', accent: 'lorentz' },
        ],
        causalStepIndex: !correctionOn ? 3 : Math.abs(netUsDay) < 2 ? 2 : netUsDay < 0 ? 0 : 1,
        statusText: correctionOn
          ? `Relativitätskorrektur aktiv: Netto-Drift ($${netUsDay >= 0 ? '+' : ''}${netUsDay.toFixed(2).replace('.', ',')}\\,\\mu\\text{s/d}$) kompensiert → GPS-Genauigkeit $\\approx 3\\,\\text{m}$.`
          : `Korrektur AUS: Nach nur 1 Tag entsteht ein Positionsfehler von $c \\cdot |\\Delta t| = ${driftKmDay.toFixed(2).replace('.', ',')}\\,\\text{km}$!`,
        metrics: { srtUsDay, artUsDay, netUsDay, driftKmDay, correctionOn: correctionOn ? 1 : 0 },
      };
    },
  };
}

/**
 * 6. Solarzelle, LED & Quanten-Bandlücke (Angewandte Quantenphysik)
 */
export function createSolarLedRuntime(fixedMode?: 'solar' | 'led'): ExperimentRuntime {
  let t = 0;

  const SEMIS: Record<string, { label: string; egEv: number }> = {
    si: { label: 'Silizium (Solarzelle)', egEv: 1.12 },
    gaas: { label: 'GaAs (Infrarot)', egEv: 1.42 },
    gap_red: { label: 'GaP / AlGaAs (Rot-LED)', egEv: 1.9 },
    ingan_green: { label: 'InGaN (Grün-LED)', egEv: 2.35 },
    ingan_blue: { label: 'InGaN (Blau-LED)', egEv: 2.85 },
  };

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const deviceMode = (fixedMode ?? str(params, 'deviceMode', 'solar')) as 'solar' | 'led';
      const matKey = str(params, 'material', deviceMode === 'solar' ? 'si' : 'ingan_blue');
      const lambdaNm = num(params, 'lambdaNm', 520);
      const forwardV = num(params, 'forwardV', 3.1);

      const semi = SEMIS[matKey] ?? SEMIS.si;
      const egEv = semi.egEv;
      const emitLambdaNm = Math.min(1150, Math.max(380, (CONST.h * CONST.c) / (egEv * CONST.e) * 1e9));
      const activeLambdaNm = deviceMode === 'led' ? emitLambdaNm : lambdaNm;
      const photonEv = ((CONST.h * CONST.c) / (activeLambdaNm * 1e-9)) / CONST.e;

      const thresholdV = egEv; // U_Schwelle ≈ E_g / e
      const solarAbsorbed = photonEv >= egEv;
      const efficiencyPct =
        deviceMode === 'solar'
          ? solarAbsorbed
            ? (egEv / photonEv) * 100
            : 0
          : forwardV >= thresholdV
            ? Math.min(95, (egEv / Math.max(egEv, forwardV)) * 100)
            : 0;
      const currentMa =
        deviceMode === 'led'
          ? forwardV <= thresholdV - 0.08
            ? 0
            : Math.min(45, 28 * Math.pow(Math.max(0, forwardV - thresholdV + 0.08), 1.65))
          : solarAbsorbed
            ? 32 * (egEv / photonEv)
            : 0;

      const emitting = deviceMode === 'led' && currentMa > 0.5;
      const specVisNm = Math.max(390, Math.min(730, activeLambdaNm));

      const bodies: SceneBody3D[] = [
        // Lab optical/electrical mount
        { id: 'sl-base', kind: 'box', position: [0, 0.08, 0], scale: [6.4, 0.16, 3.6], material: 'bakeliteDark', layer: 'apparatus' },
        // Bottom copper anode plate
        { id: 'sl-cathode', kind: 'box', position: [0, 0.26, 0], scale: [3.2, 0.18, 2.2], material: 'brushedCopper', layer: 'apparatus' },
        // p-doped semiconductor layer
        { id: 'sl-p-layer', kind: 'box', position: [0, 0.62, 0], scale: [3.0, 0.52, 2.0], material: 'enamelRed', layer: 'apparatus' },
        // p-n depletion junction layer (glows on LED recombination or solar excitation!)
        {
          id: 'sl-pn-zone',
          kind: 'box',
          position: [0, 0.94, 0],
          scale: [3.02, 0.14, 2.02],
          material: emitting || (deviceMode === 'solar' && solarAbsorbed) ? 'glow:electric' : 'ceramicWhite',
          spectralNm: emitting ? specVisNm : undefined,
          layer: 'micro',
        },
        // n-doped emitter layer
        { id: 'sl-n-layer', kind: 'box', position: [0, 1.18, 0], scale: [3.0, 0.34, 2.0], material: 'enamelBlue', layer: 'apparatus' },
        // Silver top contact finger grid (4 fine bars)
        ...Array.from({ length: 4 }, (_, i) => ({
          id: `sl-grid-${i}`,
          kind: 'box' as const,
          position: [-1.05 + i * 0.7, 1.38, 0] as Vec3,
          scale: [0.06, 0.05, 1.92] as Vec3,
          material: 'enamelSilver' as const,
          layer: 'apparatus' as const,
        })),
        // Protective optical dome / anti-reflective glass window
        {
          id: 'sl-glass',
          kind: deviceMode === 'led' ? 'dome' : 'box',
          position: [0, deviceMode === 'led' ? 1.42 : 1.48, 0],
          scale: deviceMode === 'led' ? [1.25, 1.35, 1.25] : [3.08, 0.08, 2.08],
          material: 'labGlass',
          layer: 'housing',
          autoFade: { focusPoint: [0, 1.1, 0], nearDist: 2.0, farDist: 4.5, minOpacity: 0.16 },
        },
        // External power/meter banana terminals
        ...buildBananaPost('sl-pos', -2.4, 0.16, 1.1, 'pos'),
        ...buildBananaPost('sl-neg', 2.4, 0.16, 1.1, 'neg'),
      ];

      // Animated photons (falling down in solar mode, radiating up in LED mode!)
      for (let i = 0; i < 6; i++) {
        const prog = (t * 0.9 + i / 6) % 1;
        const px = -1.0 + (i % 3) * 1.0;
        const pz = i < 3 ? -0.45 : 0.45;
        if (deviceMode === 'solar') {
          const py = 3.2 - prog * 2.25;
          // If E_Ph < E_g, photon passes right through wafer cleanly (transparent!)
          const yShow = solarAbsorbed ? Math.max(0.95, py) : 3.2 - prog * 2.95;
          bodies.push({
            id: `sl-ph-${i}`,
            kind: 'sphere',
            position: [px, yShow, pz],
            scale: [0.095, 0.095, 0.095],
            material: 'glow:electric',
            spectralNm: specVisNm,
            layer: 'micro',
          });
        } else if (emitting) {
          const py = 1.05 + prog * 2.15;
          bodies.push({
            id: `sl-ph-${i}`,
            kind: 'sphere',
            position: [px * (0.4 + prog * 0.8), py, pz * (0.4 + prog * 0.8)],
            scale: [0.095, 0.095, 0.095],
            material: 'glow:electric',
            spectralNm: specVisNm,
            layer: 'micro',
          });
        }
      }

      const vectors: Vector3D[] = [
        {
          id: 'sl-vec-e',
          origin: [-1.85, 1.3, 0],
          dir: [0, -1, 0],
          length: 0.72,
          accent: 'electric',
          label: '\\vec{E}_{\\text{pn}}',
          layer: 'fieldVectors',
          formula: 'U_{\\text{S}} = E_{\\text{g}} / e',
          description: 'Internes elektrisches Feld der Raumladungszone trennt Ladungsträger (Solarzelle) bzw. muss von U_F überwunden werden (LED).',
        },
      ];

      // Plot: LED I(U) characteristic curve OR Solar efficiency η(λ) spectral curve
      const curve: Array<[number, number]> = [];
      if (deviceMode === 'led') {
        for (let u = 0; u <= 4.0; u += 0.08) {
          const cur = u <= thresholdV - 0.08 ? 0 : Math.min(45, 28 * Math.pow(u - thresholdV + 0.08, 1.65));
          curve.push([u, cur]);
        }
      } else {
        for (let l = 350; l <= 1200; l += 15) {
          const eph = 1239.84 / l;
          curve.push([l, eph >= egEv ? (egEv / eph) * 100 : 0]);
        }
      }

      return {
        experimentId: fixedMode === 'led' ? 'app-led-diode' : 'app-solar-led',
        time: t,
        bodies,
        vectors,
        trails: [],
        statusBadge:
          deviceMode === 'led'
            ? emitting
              ? { label: `LED aktiv (${emitLambdaNm.toFixed(0)} nm)`, detail: `U > U_S = ${thresholdV.toFixed(2).replace('.', ',')} V`, tone: 'ok' }
              : { label: 'Unter Schwellenspannung U_S', detail: `Benötigt U ≥ ${thresholdV.toFixed(2).replace('.', ',')} V`, tone: 'neutral' }
            : solarAbsorbed
              ? { label: 'Innerer Photoeffekt aktiv', detail: `η = ${efficiencyPct.toFixed(0)} % (E_Ph ≥ E_g)`, tone: 'ok' }
              : { label: 'Halbleiter transparent (E_Ph < E_g)', detail: 'Kein Photostrom', tone: 'warn' },
        annotations: [
          {
            id: 'sl-ann-pn',
            position: [0, 1.02, 1.15],
            title: `p-n-Übergang ($E_{\\text{g}} = ${egEv.toFixed(2).replace('.', ',')}\\,\\text{eV}$)`,
            detail:
              deviceMode === 'led'
                ? `Schwellenspannung $U_{\\text{S}} \\approx ${thresholdV.toFixed(2).replace('.', ',')}\\,\\text{V}$ → Emission bei $\\lambda = ${emitLambdaNm.toFixed(0)}\\,\\text{nm}$.`
                : solarAbsorbed
                  ? `Photon ($${photonEv.toFixed(2).replace('.', ',')}\\,\\text{eV} \\ge E_{\\text{g}}$) erzeugt Elektron-Loch-Paar; Überschuss $${(photonEv - egEv).toFixed(2).replace('.', ',')}\\,\\text{eV}$ wird Wärme.`
                  : `Photon ($${photonEv.toFixed(2).replace('.', ',')}\\,\\text{eV} < E_{\\text{g}}$) durchdringt den Halbleiter ohne Absorption!`,
          },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Halbleiter-Aufbau', position: [3.6, 3.1, 4.8], target: [0, 1.15, 0] },
          { id: 'junction', label: 'p-n-Sperrschicht Detail', position: [0.4, 1.45, 2.9], target: [0, 1.0, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Wafer-Breite', yAxis: '+y: Schichtaufbau / Photonen', zAxis: '+z: Tiefe' },
        view2D: {
          kind: 'application2D',
          title: `2D-Bändermodell & Kennlinie (${semi.label})`,
          variant: 'solarLed',
          solarLed: {
            deviceMode,
            materialLabel: semi.label,
            bandgapEv: egEv,
            photonEv,
            lambdaNm: activeLambdaNm,
            forwardV,
            thresholdV,
            efficiencyPct,
            currentMa,
            time: t,
          },
        },
        plot:
          deviceMode === 'led'
            ? {
                title: `LED-Kennlinie I(U) (U_S = ${thresholdV.toFixed(2).replace('.', ',')} V)`,
                xLabel: 'Spannung U [V]',
                yLabel: 'Strom I [mA]',
                xMin: 0,
                xMax: 4.0,
                yMin: 0,
                yMax: 48,
                cursorX: forwardV,
                series: [{ id: 'iu', label: 'Diodenstrom I(U) [mA]', accent: 'electric', points: curve }],
              }
            : {
                title: `Spektrale Quantenausbeute η(λ) (${semi.label})`,
                xLabel: 'Wellenlänge λ [nm]',
                yLabel: 'Ausbeute η [%]',
                xMin: 350,
                xMax: 1200,
                yMin: 0,
                yMax: 105,
                cursorX: lambdaNm,
                series: [{ id: 'eta', label: 'Umwandlung η(λ) [%]', accent: 'motion', points: curve }],
              },
        readouts: [
          { label: 'Bandlücke $E_{\\text{g}}$', value: egEv.toFixed(2), unit: 'eV', accent: 'lorentz' },
          { label: 'Photon $\\lambda$', value: activeLambdaNm.toFixed(0), unit: 'nm', accent: 'electric' },
          { label: 'Strom $I$', value: currentMa.toFixed(1), unit: 'mA', accent: 'motion' },
          { label: deviceMode === 'led' ? 'Schwelle $U_{\\text{S}}$' : 'Wirkungsgrad', value: deviceMode === 'led' ? thresholdV.toFixed(2) : efficiencyPct.toFixed(1), unit: deviceMode === 'led' ? 'V' : '%', accent: 'magnetic' },
        ],
        causalStepIndex: deviceMode === 'led' ? (emitting ? 3 : 1) : solarAbsorbed ? 2 : 0,
        statusText:
          deviceMode === 'led'
            ? emitting
              ? `LED leuchtet bei $\\lambda = ${emitLambdaNm.toFixed(0)}\\,\\text{nm}$: Mit $e \\cdot U_{\\text{S}} \\approx h \\cdot f$ lässt sich das Plancksche Wirkungsquantum $h$ bestimmen!`
              : `Spannung $U = ${forwardV.toFixed(2).replace('.', ',')}\\,\\text{V}$ liegt unter der Schwellenspannung $U_{\\text{S}} = ${thresholdV.toFixed(2).replace('.', ',')}\\,\\text{V}$ — noch keine Emission.`
            : solarAbsorbed
              ? `Innerer Photoeffekt aktiv ($E_{\\text{Ph}} = ${photonEv.toFixed(2).replace('.', ',')}\\,\\text{eV} \\ge ${egEv.toFixed(2).replace('.', ',')}\\,\\text{eV}$): ${efficiencyPct.toFixed(0)} % nutzbare Bandlückenenergie.`
              : `Photonenenergie $${photonEv.toFixed(2).replace('.', ',')}\\,\\text{eV} < E_{\\text{g}}$ — Licht geht verlustlos durch den Silizium-Wafer hindurch!`,
        metrics: { egEv, photonEv, thresholdV, currentMa, efficiencyPct, activeLambdaNm },
      };
    },
  };
}

/**
 * 7. Medizintechnik: PET-Scanner (Antimaterie / 511-keV-Koinzidenz) & MRT-Kernspin (Larmor-Resonanz)
 */
export function createMriPetRuntime(fixedMode?: 'pet' | 'mrt'): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const modality = (fixedMode ?? str(params, 'modality', 'pet')) as 'pet' | 'mrt';
      const hotspotX = num(params, 'hotspotX', 0.35);
      const hotspotZ = num(params, 'hotspotZ', -0.2);
      const b0Tesla = num(params, 'b0Tesla', 1.5);
      const rfMhz = num(params, 'rfMhz', 63.9);

      // Exact 1H proton Larmor frequency: f_L = (γ / 2π) * B_0 = 42.577 MHz/T * B_0
      const larmorMhz = 42.577 * b0Tesla;
      const detuneMhz = rfMhz - larmorMhz;
      const resonanceScore = 1 / (1 + Math.pow(detuneMhz / 2.2, 2));

      // PET geometry: 16 BGO crystal blocks on radius R = 1.65 around (0, 2.05, 0) clearing base pedestal cleanly
      const gantryY = 2.05;
      const gantryR = 1.65;
      const lorAngles = [0.22, 0.95, 1.72, 2.38, 2.85];
      const activeLorIdx = Math.floor(t * 1.4) % lorAngles.length;
      const phi = lorAngles[activeLorIdx];
      const dx = Math.cos(phi);
      const dy = Math.sin(phi);

      // Intersect ray from (hotspotX, hotspotZ) in direction (dx, dy) with circle of radius gantryR
      const hx = hotspotX * 0.85;
      const hy = hotspotZ * 0.85;
      const bCoef = hx * dx + hy * dy;
      const cCoef = hx * hx + hy * hy - gantryR * gantryR;
      const disc = Math.sqrt(Math.max(0.01, bCoef * bCoef - cCoef));
      const sPos = -bCoef + disc;
      const sNeg = -bCoef - disc; // negative
      const p1x = hx + sPos * dx;
      const p1y = hy + sPos * dy;
      const p2x = hx + sNeg * dx;
      const p2y = hy + sNeg * dy;

      // Exact Time-of-Flight difference Δt = (d1 - d2) / c (scaled to clinical 0.45 m bore radius)
      const d1M = Math.abs(sPos) * (0.45 / gantryR);
      const d2M = Math.abs(sNeg) * (0.45 / gantryR);
      const tofPs = ((d1M - d2M) / CONST.c) * 1e12;

      const detIdx1 = ((Math.round((Math.atan2(p1y, p1x) / (Math.PI * 2)) * 16) % 16) + 16) % 16;
      const detIdx2 = ((Math.round((Math.atan2(p2y, p2x) / (Math.PI * 2)) * 16) % 16) + 16) % 16;

      const bodies: SceneBody3D[] = [
        // Clinical scanner floor plinth & patient table
        { id: 'mp-base', kind: 'box', position: [0, 0.08, 0], scale: [5.4, 0.16, 6.2], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'mp-ped', kind: 'box', position: [0, 0.52, 0], scale: [2.8, 0.72, 1.35], material: 'ceramicWhite', layer: 'apparatus' },
        // Outer cylindrical clinical gantry housing (auto-fades to show BGO crystal ring / superconducting coils)
        {
          id: 'mp-gantry',
          kind: 'hollowCylinder',
          position: [0, gantryY, 0],
          rotation: [Math.PI / 2, 0, 0],
          scale: [2.15, 1.15, 2.15],
          material: 'ceramicWhite',
          geo: { innerRadius: 0.78, cutaway: true },
          layer: 'housing',
          autoFade: { focusPoint: [0, gantryY, 0], nearDist: 2.8, farDist: 5.8, minOpacity: 0.2 },
        },
        // Patient couch extending into scanner bore cleanly beneath phantom
        { id: 'mp-couch-leg', kind: 'box', position: [0, 0.62, 2.0], scale: [0.65, 1.04, 0.65], material: 'darkSteel', layer: 'apparatus' },
        { id: 'mp-couch-top', kind: 'box', position: [0, 1.16, 0.85], scale: [0.95, 0.1, 3.8], material: 'brushedAlu', layer: 'apparatus' },
        // Translucent patient tissue phantom inside bore
        { id: 'mp-phantom', kind: 'cylinder', position: [0, gantryY, 0], rotation: [Math.PI / 2, 0, 0], scale: [0.95, 1.5, 0.95], material: 'labGlass', layer: 'housing' },
      ];

      // 16 discrete scintillator detector crystals (PET) OR superconducting magnet coils (MRT)
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        const bx = Math.cos(ang) * gantryR;
        const by = gantryY + Math.sin(ang) * gantryR;
        const hit = modality === 'pet' && (i === detIdx1 || i === detIdx2);
        bodies.push({
          id: `mp-det-${i}`,
          kind: 'box',
          position: [bx, by, 0],
          rotation: [0, 0, ang],
          scale: [0.24, 0.34, 0.72],
          material: modality === 'pet' ? (hit ? 'glow:electric' : 'darkSteel') : 'brushedCopper',
          layer: 'apparatus',
        });
      }

      const trails: Trail3D[] = [];
      const vectors: Vector3D[] = [];

      if (modality === 'pet') {
        // Radio-tracer hotspot (F-18 FDG)
        bodies.push({
          id: 'mp-hotspot',
          kind: 'sphere',
          position: [hx, gantryY + hy, 0],
          scale: [0.13, 0.13, 0.13],
          material: 'glow:forceEl',
          layer: 'micro',
        });
        // Two flying antiparallel 511-keV gamma photons racing outward at 180°!
        const frac = (t * 1.4) % 1;
        bodies.push(
          {
            id: 'mp-gam-1',
            kind: 'sphere',
            position: [hx + sPos * frac * dx, gantryY + hy + sPos * frac * dy, 0],
            scale: [0.085, 0.085, 0.085],
            material: 'glow:electric',
            layer: 'micro',
          },
          {
            id: 'mp-gam-2',
            kind: 'sphere',
            position: [hx + sNeg * frac * dx, gantryY + hy + sNeg * frac * dy, 0],
            scale: [0.085, 0.085, 0.085],
            material: 'glow:electric',
            layer: 'micro',
          }
        );
        // Line of Response (LOR) connecting the two triggered detectors
        trails.push({
          id: 'mp-lor',
          points: [
            [p2x, gantryY + p2y, 0],
            [p1x, gantryY + p1y, 0],
          ],
          accent: 'electric',
          layer: 'trajectory',
        });
        vectors.push(
          {
            id: 'mp-g1-v',
            origin: [hx, gantryY + hy, 0],
            dir: [dx, dy, 0],
            length: 0.72,
            accent: 'electric',
            label: '\\gamma_1\\,(511\\,\\text{keV})',
            layer: 'kinematicVectors',
            formula: 'E_\\gamma = m_{\\text{e}} c^2 = 511\\,\\text{keV}',
            description: 'Vernichtungsstrahlung (e⁺ + e⁻ → 2γ) wird wegen Impulserhaltung exakt im 180°-Winkel ausgesandt.',
          },
          {
            id: 'mp-g2-v',
            origin: [hx, gantryY + hy, 0],
            dir: [-dx, -dy, 0],
            length: 0.72,
            accent: 'electric',
            label: '\\gamma_2\\,(180^\\circ)',
            layer: 'kinematicVectors',
          }
        );
      } else {
        // MRT: 5 precessing hydrogen proton spins inside phantom!
        const tilt = 0.18 + resonanceScore * 1.32; // flips to ~90° at Larmor resonance!
        const spinCoords: Vec3[] = [
          [0, gantryY, 0],
          [-0.45, gantryY + 0.3, 0],
          [0.45, gantryY + 0.3, 0],
          [-0.45, gantryY - 0.3, 0],
          [0.45, gantryY - 0.3, 0],
        ];
        spinCoords.forEach((pos, idx) => {
          const precess = t * (2.5 + b0Tesla * 1.4) + idx * 0.4;
          const sx = Math.sin(tilt) * Math.cos(precess);
          const sy = Math.sin(tilt) * Math.sin(precess);
          const sz = Math.cos(tilt);
          bodies.push({
            id: `mp-proton-${idx}`,
            kind: 'sphere',
            position: pos,
            scale: [0.09, 0.09, 0.09],
            material: resonanceScore > 0.75 ? 'glow:motion' : 'glow:magnetic',
            layer: 'micro',
          });
          vectors.push({
            id: `mp-spin-${idx}`,
            origin: pos,
            dir: [sx, sy, sz],
            length: 0.46,
            accent: resonanceScore > 0.75 ? 'motion' : 'magnetic',
            label: idx === 0 ? '\\vec{\\mu}_{\\text{p}}' : undefined,
            layer: 'fieldVectors',
            formula: 'f_{\\text{L}} = \\frac{\\gamma}{2\\pi} B_0',
            description: 'Protonen-Kernspin präzediert mit der Larmorfrequenz und kippt bei HF-Resonanz (f_HF = f_L)!',
          });
        });
        vectors.push({
          id: 'mp-b0',
          origin: [0, gantryY + 1.08, -0.75],
          dir: [0, 0, 1],
          length: 1.5,
          accent: 'magnetic',
          label: '\\vec{B}_0',
          layer: 'fieldVectors',
          magnitudeText: `${b0Tesla.toFixed(1).replace('.', ',')} T`,
          description: 'Starkes supraleitendes statisches Magnetfeld entlang der Körperachse (keine ionisierende Strahlung!).',
        });
      }

      // Plot: MRT resonance spectrum S(f_HF) OR PET coincidence energy spectrum peaking at 511 keV
      const plotPts: Array<[number, number]> = [];
      if (modality === 'mrt') {
        const fMin = Math.max(10, Math.floor(larmorMhz - 35));
        const fMax = Math.ceil(larmorMhz + 35);
        for (let i = 0; i <= 72; i++) {
          const f = fMin + (i / 72) * (fMax - fMin);
          plotPts.push([f, 100 / (1 + Math.pow((f - larmorMhz) / 2.2, 2))]);
        }
      } else {
        for (let e = 200; e <= 700; e += 7) {
          // Compton continuum + sharp 511 keV photopeak!
          const compton = e < 340 ? 22 * (e / 340) : 0;
          const peak = 100 * Math.exp(-Math.pow((e - 511) / 18, 2));
          plotPts.push([e, compton + peak]);
        }
      }

      return {
        experimentId: fixedMode === 'mrt' ? 'app-mrt-scanner' : 'app-mri-pet',
        time: t,
        bodies,
        vectors,
        trails,
        statusBadge:
          modality === 'pet'
            ? { label: '511-keV-Koinzidenz (180°)', detail: `Δt = ${tofPs.toFixed(0)} ps`, tone: 'ok' }
            : resonanceScore > 0.75
              ? { label: 'Larmor-Resonanz getroffen!', detail: `f_HF ≈ f_L = ${larmorMhz.toFixed(1).replace('.', ',')} MHz`, tone: 'ok' }
              : { label: 'Verstimmt (kein Kernspin-Signal)', detail: `Soll: f_L = ${larmorMhz.toFixed(1).replace('.', ',')} MHz`, tone: 'warn' },
        annotations:
          modality === 'pet'
            ? [
                { id: 'mp-ann-pet', position: [hx, gantryY + hy + 0.35, 0], title: '¹⁸F-Tracer (β⁺-Annihilation)', detail: 'Positron + Elektron vernichten sich zu zwei 511-keV-Gammaquanten im exakten 180°-Winkel ($E = m_{\\text{e}} c^2$).' },
                { id: 'mp-ann-ring', position: [p1x, gantryY + p1y + 0.35, 0], title: 'Koinzidenz-Detektorring', detail: `Zeitdifferenz $\\Delta t = ${tofPs.toFixed(0)}\\,\\text{ps}$ lokalisiert den Tumor entlang der Fluglinie (Time-of-Flight-PET).` },
              ]
            : [
                { id: 'mp-ann-mrt', position: [0, gantryY + 1.45, 0], title: `Supraleitender Magnet ($B_0 = ${b0Tesla.toFixed(1).replace('.', ',')}\\,\\text{T}$)`, detail: `Larmorfrequenz der $^1\\text{H}$-Protonen: $f_{\\text{L}} = ${larmorMhz.toFixed(1).replace('.', ',')}\\,\\text{MHz}$ — völlig strahlungsfreie Radiowellen!` },
              ],
        cameraPresets: [
          { id: 'overview', label: 'Scanner-Frontansicht', position: [0.6, 2.2, 5.8], target: [0, gantryY, 0] },
          { id: 'iso', label: '3D-Gantry & Liege', position: [3.8, 3.2, 4.8], target: [0, gantryY - 0.1, 0.2] },
        ],
        coordinateLegend: { xAxis: '+x: Querachse', yAxis: '+y: Vertikalachse', zAxis: '+z: Körperachse B₀' },
        view2D: {
          kind: 'application2D',
          title: modality === 'pet' ? '2D-PET-Koinzidenz-Rekonstruktion (LOR)' : '2D-MRT-Larmor-Resonanzkurve',
          variant: 'mriPet',
          mriPet: {
            modality,
            hotspotX: hx / gantryR,
            hotspotZ: hy / gantryR,
            tofPs,
            b0Tesla,
            larmorMhz,
            rfMhz,
            resonanceScore,
            lorAngles,
            time: t,
          },
        },
        plot:
          modality === 'pet'
            ? {
                title: 'PET-Gammaspektrum (511-keV-Annihilationspeak)',
                xLabel: 'Photonenenergie E [keV]',
                yLabel: 'Zählrate [%]',
                xMin: 200,
                xMax: 700,
                yMin: 0,
                yMax: 110,
                cursorX: 511,
                series: [{ id: 'pet', label: 'Koinzidenz-Spektrum [%]', accent: 'electric', points: plotPts }],
              }
            : {
                title: `MRT-Kernspinresonanz (f_L = ${larmorMhz.toFixed(1).replace('.', ',')} MHz)`,
                xLabel: 'HF-Pulsfrequenz f [MHz]',
                yLabel: 'Resonanzsignal [%]',
                xMin: Math.max(10, Math.floor(larmorMhz - 35)),
                xMax: Math.ceil(larmorMhz + 35),
                yMin: 0,
                yMax: 110,
                cursorX: rfMhz,
                series: [{ id: 'mrt', label: '¹H-Signal S(f) [%]', accent: 'motion', points: plotPts }],
              },
        readouts:
          modality === 'pet'
            ? [
                { label: 'Gamma-Energie $E_\\gamma$', value: '511,0', unit: 'keV', accent: 'electric' },
                { label: 'Winkel $\\alpha$', value: '180,0', unit: '°', accent: 'motion' },
                { label: 'ToF-Differenz $\\Delta t$', value: tofPs.toFixed(0), unit: 'ps', accent: 'magnetic' },
                { label: 'Tracer $T_{1/2}$ ($^{18}\\text{F}$)', value: '109,8', unit: 'min', accent: 'lorentz' },
              ]
            : [
                { label: 'Larmorfrequenz $f_{\\text{L}}$', value: larmorMhz.toFixed(2), unit: 'MHz', accent: 'motion' },
                { label: 'HF-Sender $f_{\\text{HF}}$', value: rfMhz.toFixed(1), unit: 'MHz', accent: 'electric' },
                { label: 'Resonanz-Signal', value: (resonanceScore * 100).toFixed(0), unit: '%', accent: resonanceScore > 0.75 ? 'motion' : 'neutral' },
                { label: 'Magnetfeld $B_0$', value: b0Tesla.toFixed(1), unit: 'T', accent: 'magnetic' },
              ],
        causalStepIndex: modality === 'pet' ? 2 : resonanceScore > 0.75 ? 3 : 1,
        statusText:
          modality === 'pet'
            ? `PET-Koinzidenz: $e^+ + e^- \\to 2\\gamma$ ($511\\,\\text{keV}$, $180^\\circ$) · Flugzeitdifferenz $\\Delta t = ${tofPs.toFixed(0)}\\,\\text{ps}$ rekonstruiert den Tracer-Ort.`
            : resonanceScore > 0.75
              ? `MRT-Resonanz getroffen ($f_{\\text{HF}} \\approx f_{\\text{L}} = ${larmorMhz.toFixed(1).replace('.', ',')}\\,\\text{MHz}$): $^1\\text{H}$-Kernspins kippen und liefern das Bildsignal!`
              : `Stimme $f_{\\text{HF}}$ auf die Larmorfrequenz $f_{\\text{L}} = ${larmorMhz.toFixed(1).replace('.', ',')}\\,\\text{MHz}$ ab, um Kernspinresonanz anzuregen.`,
        metrics: { larmorMhz, resonanceScore, tofPs, gammaKev: 511.0 },
      };
    },
  };
}

/**
 * 8. Dynamische ICE-3 Wirbelstrombremse (Verschleißfreie Linear-Wirbelstrombremse + Reibungs-Übergabe < 50 km/h!)
 */
export function createIceBrakeRuntime(): ExperimentRuntime {
  let t = 0;
  let vMs = 280 / 3.6;
  let sM = 0;
  let railTempC = 22;
  let sleeperOffset = 0;
  let histS: Array<[number, number]> = [[0, 0]];
  let histV: Array<[number, number]> = [[0, 280]];
  let histA: Array<[number, number]> = [[0, 0]];
  let histF: Array<[number, number]> = [[0, 0]];

  const evalForces = (v: number, bTesla: number, airGapMm: number, mechHandover: boolean, massT: number) => {
    // Eddy current force: F_eddy(v) = k * (B / gap)^2 * (v / v_c) / (1 + (v / v_c)^2) -> drops cleanly to 0 as v -> 0!
    const gapFactor = Math.pow(7 / Math.max(4, airGapMm), 1.6);
    const vCrit = 42; // m/s (~150 km/h characteristic skin-effect knee)
    const fEddyN = v > 0.05 ? 680000 * Math.pow(bTesla / 1.2, 2) * gapFactor * (v / vCrit) / (1 + Math.pow(v / vCrit, 2)) : 0;
    // Mechanical pneumatic disc brake takes over below 50 km/h (13.89 m/s) because eddy braking vanishes at v -> 0!
    const handoverActive = mechHandover && v < 13.89 && v > 0.05;
    const fMechN = handoverActive ? massT * 1000 * 0.92 : 0;
    // Aerodynamic + rolling resistance (~ 0.0015 m g + 0.5 c_w rho A v^2)
    const fAeroN = v > 0.05 ? 0.0015 * massT * 1000 * CONST.g + 6.8 * v * v : 0;
    const fTotalN = fEddyN + fMechN + fAeroN;
    const aMs2 = v > 0.05 ? -fTotalN / (massT * 1000) : 0;
    return { fEddyN, fMechN, fAeroN, fTotalN, aMs2, handoverActive };
  };

  return {
    reset(params) {
      t = 0;
      const v0Kmh = num(params, 'v0Kmh', 280);
      vMs = v0Kmh / 3.6;
      sM = 0;
      railTempC = 22;
      sleeperOffset = 0;
      const bTesla = num(params, 'bTesla', 1.2);
      const airGapMm = num(params, 'airGapMm', 7);
      const mechHandover = bool(params, 'mechHandover', true);
      const massT = num(params, 'massT', 410);
      const f0 = evalForces(vMs, bTesla, airGapMm, mechHandover, massT);
      histS = [[0, 0]];
      histV = [[0, v0Kmh]];
      histA = [[0, Math.abs(f0.aMs2)]];
      histF = [[0, f0.fEddyN / 1000]];
    },
    step(dt, params) {
      const bTesla = num(params, 'bTesla', 1.2);
      const airGapMm = num(params, 'airGapMm', 7);
      const mechHandover = bool(params, 'mechHandover', true);
      const massT = num(params, 'massT', 410);

      if (vMs <= 0.05) {
        vMs = 0;
        return;
      }

      // 4× real-time classroom pacing so a full 280->0 km/h stop (~70 s real) unfolds crisply in ~18 s!
      const dtSim = dt * 4.0;
      const sub = 4;
      const h = dtSim / sub;
      for (let i = 0; i < sub; i++) {
        if (vMs <= 0.05) {
          vMs = 0;
          break;
        }
        const f = evalForces(vMs, bTesla, airGapMm, mechHandover, massT);
        const vNext = Math.max(0, vMs + f.aMs2 * h);
        sM += 0.5 * (vMs + vNext) * h;
        // Rail Joule heating from eddy currents: P_eddy = F_eddy * v distributed across track steel
        railTempC = Math.min(280, railTempC + (f.fEddyN * vMs * h) / (1.8e6 * Math.max(1, sM * 0.04 + 6)));
        vMs = vNext;
        t += h;
      }
      sleeperOffset = (sleeperOffset + vMs * dt * 0.28) % 0.9;

      const fNow = evalForces(vMs, bTesla, airGapMm, mechHandover, massT);
      if (histV.length === 0 || t - histV[histV.length - 1][0] >= 0.4) {
        histS.push([t, sM]);
        histV.push([t, vMs * 3.6]);
        histA.push([t, Math.abs(fNow.aMs2)]);
        histF.push([t, fNow.fEddyN / 1000]);
        if (histV.length > 220) {
          histS.shift();
          histV.shift();
          histA.shift();
          histF.shift();
        }
      }
    },
    snapshot(params): ExperimentSnapshot {
      const v0Kmh = num(params, 'v0Kmh', 280);
      const bTesla = num(params, 'bTesla', 1.2);
      const brakePct = Math.max(0, Math.min(100, num(params, 'brakePct', 100)));
      const railMaterial = str(params, 'railMaterial', 'steel');
      const sigmaMul = railMaterial === 'copper' ? 1.85 : railMaterial === 'alu' ? 1.45 : 1.0;
      const bEff = bTesla * (brakePct / 100) * Math.sqrt(sigmaMul);
      const airGapMm = num(params, 'airGapMm', 7);
      const mechHandover = bool(params, 'mechHandover', true);
      const massT = num(params, 'massT', 410);

      const f = evalForces(vMs, bEff, airGapMm, mechHandover, massT);
      const vNowKmh = vMs * 3.6;
      const stopped = vMs <= 0.05;
      const eKinInitMJ = (0.5 * massT * 1000 * Math.pow(v0Kmh / 3.6, 2)) / 1e6;
      const eKinNowMJ = (0.5 * massT * 1000 * vMs * vMs) / 1e6;
      const gapVis = 0.04 + (airGapMm / 14) * 0.12;
      const glowHot = railTempC > 75;

      const bodies: SceneBody3D[] = [
        // Concrete slab track bed (Feste Fahrbahn)
        { id: 'ice-bed', kind: 'box', position: [0, 0.08, 0], scale: [8.8, 0.16, 3.2], material: 'bakeliteDark', layer: 'apparatus' },
        // Moving concrete sleepers conveying real deceleration!
        ...Array.from({ length: 10 }, (_, i) => ({
          id: `ice-slp-${i}`,
          kind: 'box' as const,
          position: [-4.05 + i * 0.9 - sleeperOffset, 0.2, 0] as Vec3,
          scale: [0.24, 0.1, 2.2] as Vec3,
          material: 'ceramicWhite' as const,
          layer: 'apparatus' as const,
        })),
        // Twin Vignoles steel/alu/copper rails (glowing warmly behind magnet shoe when railTempC rises!)
        { id: 'ice-rail-f', kind: 'box', position: [0, 0.34, 0.72], scale: [8.6, 0.18, 0.14], material: glowHot ? 'tungstenWarm' : railMaterial === 'copper' ? 'brushedCopper' : railMaterial === 'alu' ? 'brushedAlu' : 'ironCore', layer: 'apparatus' },
        { id: 'ice-rail-b', kind: 'box', position: [0, 0.34, -0.72], scale: [8.6, 0.18, 0.14], material: glowHot ? 'tungstenWarm' : railMaterial === 'copper' ? 'brushedCopper' : railMaterial === 'alu' ? 'brushedAlu' : 'ironCore', layer: 'apparatus' },
        // ICE-3 bogie frame (Drehgestell) & aerodynamic white coach skirt above
        { id: 'ice-bogie', kind: 'box', position: [0, 1.32, 0], scale: [4.2, 0.42, 1.85], material: 'darkSteel', layer: 'apparatus', castShadow: true },
        { id: 'ice-coach', kind: 'box', position: [0, 2.08, 0], scale: [5.2, 0.88, 2.15], material: 'ceramicWhite', layer: 'housing', autoFade: { focusPoint: [0, 0.75, 0.72], nearDist: 2.2, farDist: 5.5, minOpacity: 0.18 } },
        { id: 'ice-stripe', kind: 'box', position: [0, 1.76, 1.09], scale: [5.2, 0.12, 0.03], material: 'enamelRed', layer: 'housing' },
        // 4 flanged steel wheels
        ...([-1.45, 1.45] as const).flatMap((wx, wi) =>
          ([-0.72, 0.72] as const).map((wz, zi) => ({
            id: `ice-whl-${wi}-${zi}`,
            kind: 'cylinder' as const,
            position: [wx, 0.88, wz] as Vec3,
            rotation: [Math.PI / 2, 0, 0] as Vec3,
            scale: [0.46, 0.14, 0.46] as Vec3,
            material: (f.handoverActive ? 'tungstenHot' : 'enamelSilver') as SceneBody3D['material'],
            layer: 'apparatus' as const,
          }))
        ),
        // Linear eddy-current brake magnet beams suspended above both rails with exact air gap!
        ...([-0.72, 0.72] as const).flatMap((rz, rIdx) => [
          {
            id: `ice-shoe-${rIdx}`,
            kind: 'box' as const,
            position: [0, 0.58 + gapVis, rz] as Vec3,
            scale: [2.1, 0.24, 0.24] as Vec3,
            material: 'brushedCopper' as const,
            layer: 'apparatus' as const,
          },
          ...Array.from({ length: 4 }, (_, p) => ({
            id: `ice-pole-${rIdx}-${p}`,
            kind: 'box' as const,
            position: [-0.72 + p * 0.48, 0.48 + gapVis, rz] as Vec3,
            scale: [0.3, 0.12, 0.22] as Vec3,
            material: (p % 2 === 0 ? 'enamelRed' : 'enamelBlue') as SceneBody3D['material'],
            layer: 'apparatus' as const,
          })),
        ]),
      ];

      // Glowing eddy-current vortex rings induced inside BOTH steel rails while moving!
      const trails: Trail3D[] = [];
      if (!stopped && f.fEddyN > 5000) {
        const eddyScale = 0.14 + Math.min(0.1, (f.fEddyN / 220000) * 0.1);
        for (const rz of [-0.72, 0.72] as const) {
          for (let k = 0; k < 4; k++) {
            const xOff = -0.68 + k * 0.45 + ((t * Math.min(3, vMs * 0.08)) % 0.45) - 0.22;
            bodies.push({
              id: `ice-eddy-${rz > 0 ? 'f' : 'b'}-${k}`,
              kind: 'torus',
              position: [xOff, 0.43, rz],
              rotation: [Math.PI / 2, 0, 0],
              scale: [eddyScale, eddyScale, 0.038],
              material: 'glow:lorentz',
              layer: 'fieldVectors',
            });
          }
          // 3D magnetic field-line arches across the dynamic air gap from N/S poles into rail
          for (let p = 0; p < 3; p++) {
            const x0 = -0.72 + p * 0.48;
            const x1 = x0 + 0.48;
            const yPole = 0.45 + gapVis;
            trails.push({
              id: `ice-bfield-${rz > 0 ? 'f' : 'b'}-${p}`,
              points: [
                [x0, yPole, rz],
                [x0 + 0.12, 0.39, rz],
                [x0 + 0.24, 0.36, rz],
                [x0 + 0.36, 0.39, rz],
                [x1, yPole, rz],
              ],
              accent: 'magnetic',
              layer: 'fieldVectors',
            });
          }
        }
      }

      // Glowing friction sparks when mechanical disc brake takes over (< 50 km/h)
      if (!stopped && f.handoverActive) {
        for (let sp = 0; sp < 6; sp++) {
          const sx = -1.45 + (sp % 2) * 2.9 - ((t * 4.5 + sp * 0.23) % 0.9);
          const sy = 0.46 + ((sp * 0.17 + t * 2.1) % 0.28);
          bodies.push({
            id: `ice-spark-${sp}`,
            kind: 'sphere',
            position: [sx, sy, sp < 3 ? 0.76 : -0.76],
            scale: [0.035, 0.035, 0.035],
            material: 'glow:positive',
            layer: 'apparatus',
          });
        }
      }

      const vectors: Vector3D[] = [];
      if (!stopped) {
        vectors.push(
          {
            id: 'ice-v',
            origin: [1.5, 1.38, 1.1],
            dir: [1, 0, 0],
            length: Math.max(0.25, (vNowKmh / 320) * 1.8),
            accent: 'motion',
            label: '\\vec{v}(t)',
            layer: 'kinematicVectors',
            formula: 'v(t) = v_0 + \\int a(t)\\,\\text{d}t',
            magnitudeText: `${vNowKmh.toFixed(0)} km/h`,
            description: 'Momentane Zuggeschwindigkeit — sinkt kontinuierlich durch Wirbelstrom- und ab 50 km/h durch mechanische Bremskraft.',
          },
          {
            id: 'ice-fb',
            origin: [-0.3, 0.62, 1.05],
            dir: [-1, 0, 0],
            length: Math.max(0.25, Math.min(1.9, (f.fTotalN / 240000) * 1.6)),
            accent: 'lorentz',
            label: f.handoverActive ? '\\vec{F}_{\\text{Reib}} + \\vec{F}_{\\text{Wirbel}}' : '\\vec{F}_{\\text{Wirbel}}',
            layer: 'forceVectors',
            formula: 'F_{\\text{Wirbel}}(v) \\propto \\frac{v \\cdot B^2}{d^2}',
            magnitudeText: `${((f.fEddyN + f.fMechN) / 1000).toFixed(0)} kN`,
            description: 'Lenzsche Bremskraft: kontaktlos und verschleißfrei bei hohem Tempo — verschwindet aber bei v → 0!',
          }
        );
      }

      const tMaxPlot = Math.max(20, t + 2);
      const statusBadge = stopped
        ? { label: `Zug gestoppt (${sM.toFixed(0)} m in ${t.toFixed(1).replace('.', ',')} s)`, detail: 'Sicherer Stillstand', tone: 'ok' as const }
        : f.handoverActive
          ? { label: 'Übergabe an Reibungsbremse (< 50 km/h)', detail: `Wirbelkraft fällt ab (${(f.fEddyN / 1000).toFixed(0)} kN)`, tone: 'warn' as const }
          : !mechHandover && vNowKmh < 40
            ? { label: 'Keine Festhaltebremse! (v → 0 schleichend)', detail: 'Wirbelstrombremse kann Zug nicht anhalten', tone: 'alert' as const }
            : { label: 'Wirbelstrombremse aktiv (kontaktlos)', detail: `Wirbelkraft ${(f.fEddyN / 1000).toFixed(0)} kN · ${vNowKmh.toFixed(0)} km/h`, tone: 'ok' as const };

      return {
        experimentId: 'app-ice-brake',
        time: t,
        bodies,
        vectors,
        trails,
        annotations: [
          { id: 'ann-ice-shoe', position: [0, 0.92, 0.95], title: `Linear-Wirbelstrombremse ($B = ${bTesla.toFixed(2).replace('.', ',')}\\,\\text{T}$, Luftspalt $${airGapMm}\\,\\text{mm}$)`, detail: 'Alternierende N/S-Pole induzieren Wirbelströme in der Schiene, deren Gegenfeld nach Lenz berührungslos bremst.' },
          { id: 'ann-ice-rail', position: [-1.4, 0.56, 0.85], title: `Schienentemperatur ($${railTempC.toFixed(0)}\\,^\\circ\\text{C}$)`, detail: 'Die gesamte abgebaute Bewegungsenergie wird über ohmsche Wirbelstromwärme direkt in die Stahlschiene abgeführt.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Drehgestell Gesamt', position: [3.2, 2.5, 4.8], target: [0, 1.0, 0] },
          { id: 'gap', label: 'Luftspalt & Schiene', position: [1.4, 0.95, 2.3], target: [0, 0.45, 0.72] },
        ],
        coordinateLegend: { xAxis: '+x: Fahrtrichtung', yAxis: '+y: Luftspalt d', zAxis: '+z: Spurweite' },
        workflowMode: 'run',
        workflowActionLabel: stopped ? 'Erneut bremsen' : 'Bremsung starten',
        statusBadge,
        view2D: {
          kind: 'application2D',
          title: '2D-Dynamik: ICE-3 Linear-Wirbelstrombremse & Übergabe < 50 km/h',
          variant: 'iceBrake',
          iceBrake: {
            v0Kmh,
            vNowKmh,
            bTesla,
            airGapMm,
            fEddyKn: f.fEddyN / 1000,
            fMechKn: f.fMechN / 1000,
            aMs2: Math.abs(f.aMs2),
            sBrakeM: sM,
            tBrakeS: t,
            railTempC,
            handoverActive: f.handoverActive,
            stopped,
            time: t,
          },
        },
        plot: {
          title: 'Bremsverlauf: Tempo v(t) [km/h] & Wirbelstrom-Bremskraft F_B(t) [kN]',
          xLabel: 'Bremszeit t [s]',
          yLabel: 'v [km/h] / F_B [kN]',
          xMin: 0,
          xMax: tMaxPlot,
          yMin: 0,
          yMax: Math.max(320, v0Kmh * 1.08),
          cursorX: t,
          series: [
            { id: 'ice-v-curve', label: 'Geschwindigkeit v(t) [km/h]', accent: 'motion', points: histV },
            { id: 'ice-f-curve', label: 'Wirbelstromkraft F_B(t) [kN]', accent: 'lorentz', points: histF },
          ],
        },
        derivativeCascade: {
          title: 'Brems-Ableitungskaskade: Bremsweg s(t) → Geschwindigkeit v(t) → Verzögerung |a(t)|',
          xLabel: 'Bremszeit t [s]',
          xMin: 0,
          xMax: tMaxPlot,
          cursorX: t,
          channels: [
            { title: 'Bremsweg s(t)', yLabel: 's [m]', yMin: 0, yMax: Math.max(500, sM * 1.15), accent: 'electric', points: histS, currentValue: `${sM.toFixed(0)} m` },
            { title: 'Geschwindigkeit v(t)', yLabel: 'v [km/h]', yMin: 0, yMax: Math.max(300, v0Kmh * 1.08), accent: 'motion', points: histV, currentValue: `${vNowKmh.toFixed(0)} km/h` },
            { title: 'Verzögerung |a(t)| = |v̇(t)|', yLabel: '|a| [m/s²]', yMin: 0, yMax: 2.2, accent: 'lorentz', points: histA, currentValue: `${Math.abs(f.aMs2).toFixed(2).replace('.', ',')} m/s²` },
          ],
        },
        readouts: [
          { label: 'Tempo $v(t)$', value: vNowKmh.toFixed(0), unit: 'km/h', accent: 'motion' },
          { label: 'Bremsweg $s_{\\text{Brems}}$', value: sM.toFixed(0), unit: 'm', accent: 'electric' },
          { label: 'Bremszeit $t_{\\text{Brems}}$', value: t.toFixed(1).replace('.', ','), unit: 's', accent: 'neutral' },
          { label: 'Wirbelkraft $F_{\\text{B}}$', value: (f.fEddyN / 1000).toFixed(0), unit: 'kN', accent: 'lorentz' },
        ],
        causalStepIndex: stopped ? 3 : f.handoverActive ? 2 : 1,
        statusText: stopped
          ? `ICE-3 aus $${v0Kmh}\\,\\text{km/h}$ nach $${sM.toFixed(0)}\\,\\text{m}$ ($${t.toFixed(1).replace('.', ',')}\\,\\text{s}$) gestoppt — $${eKinInitMJ.toFixed(0)}\\,\\text{MJ}$ abgebaut (Schiene $${railTempC.toFixed(0)}\\,^\\circ\\text{C}$).`
          : f.handoverActive
            ? `Unter $50\\,\\text{km/h}$ bricht die Wirbelstromkraft ein ($${(f.fEddyN / 1000).toFixed(0)}\\,\\text{kN}$) — die pneumatische Scheibenbremse übernimmt bis zum Stillstand!`
            : `Kontaktlose Wirbelstrombremsung: $v = ${vNowKmh.toFixed(0)}\\,\\text{km/h}$, $F_{\\text{Wirbel}} = ${(f.fEddyN / 1000).toFixed(0)}\\,\\text{kN}$, Restenergie $${eKinNowMJ.toFixed(0)}\\,\\text{MJ}$ ($s = ${sM.toFixed(0)}\\,\\text{m}$).`,
        metrics: { vNowKmh, sM, tBrakeS: t, fEddyKn: f.fEddyN / 1000, railTempC, stopped: stopped ? 1 : 0 },
      };
    },
  };
}
