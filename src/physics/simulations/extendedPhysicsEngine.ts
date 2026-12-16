import { CONST } from '../constants';
import { rk4Step } from '../integrators/rk4';
import { buildBananaPost, buildLabStand, buildPowerBase, buildWireLoopCarriers } from './apparatusParts';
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

/** 1.3b Stromwaage & Leiterschaukel (F_L = I · l · B · sin(α) + Gleichgewichtswinkel tan φ = F_L / F_G!) */
export function createLeiterschaukelRuntime(): ExperimentRuntime {
  let t = 0;
  let phi = 0;
  let omega = 0;

  return {
    reset() {
      t = 0;
      phi = 0;
      omega = 0;
    },
    step(dt, params) {
      const currentA = num(params, 'current', 4.0); // -10..+10 A
      const bMt = num(params, 'bField', 120); // mT
      const lengthCm = num(params, 'wireLenCm', 8.0); // cm
      const massG = num(params, 'massG', 8.0); // g
      const pol = str(params, 'polarity', 'up') === 'down' ? -1 : 1; // B along +y or -y

      // Exact Right-Hand Rule: F_L = I * (l x B). With l along +z and B along +y: (+z) x (+y) = -x!
      const fL = -currentA * (lengthCm * 1e-2) * (bMt * 1e-3) * pol;
      const fG = massG * 1e-3 * CONST.g;
      const phiEq = Math.atan2(fL, Math.max(1e-4, fG));

      const w0 = 5.2;
      const zeta = 0.42;
      const next = rk4Step(
        (_tt, s) => [s[1], -2 * zeta * w0 * s[1] - w0 * w0 * (s[0] - phiEq)],
        t,
        [phi, omega],
        dt
      );
      t += dt;
      phi = Math.max(-0.95, Math.min(0.95, next[0]));
      omega = next[1];
    },
    snapshot(params): ExperimentSnapshot {
      const currentA = num(params, 'current', 4.0);
      const bMt = num(params, 'bField', 120);
      const lengthCm = num(params, 'wireLenCm', 8.0);
      const massG = num(params, 'massG', 8.0);
      const pol = str(params, 'polarity', 'up') === 'down' ? -1 : 1;

      const fL = -currentA * (lengthCm * 1e-2) * (bMt * 1e-3) * pol;
      const fG = massG * 1e-3 * CONST.g;
      const phiDeg = (phi * 180) / Math.PI;
      const armL = 2.1;
      const pivotY = 3.55;
      const barX = Math.sin(phi) * armL;
      const barY = pivotY - Math.cos(phi) * armL;
      const wireVisL = 1.2 + (lengthCm / 12) * 1.2;

      const bodies: SceneBody3D[] = [
        { id: 'ls-base', kind: 'box', position: [0, 0.08, 0], scale: [5.8, 0.16, 4.0], material: 'bakeliteDark', layer: 'apparatus' },
        // Support mast mounted cleanly behind magnet yoke (x = -2.15) with overhead cantilever arm so copper bar swings freely!
        ...buildLabStand('ls-st-f', -2.15, 0.16, 3.62, 0.28),
        { id: 'ls-cantilever', kind: 'box', position: [-1.05, pivotY + 0.06, 0], scale: [2.35, 0.12, 0.18], material: 'brushedAlu', layer: 'apparatus' },
        // Crossbar with brass knife-edge pivot clamps & insulating ceramic bushings
        { id: 'ls-top', kind: 'box', position: [0, pivotY + 0.06, 0], scale: [0.2, 0.12, wireVisL + 0.62], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'ls-clamp-f', kind: 'box', position: [0, pivotY + 0.04, wireVisL * 0.5], scale: [0.24, 0.16, 0.14], material: 'brass', layer: 'apparatus' },
        { id: 'ls-clamp-b', kind: 'box', position: [0, pivotY + 0.04, -wireVisL * 0.5], scale: [0.24, 0.16, 0.14], material: 'brass', layer: 'apparatus' },
        // Banana terminal supply posts on front of baseplate
        ...buildBananaPost('ls-bp-p', -1.8, 0.16, 1.55, 'pos'),
        ...buildBananaPost('ls-bp-n', -1.2, 0.16, 1.55, 'neg'),
        // Horseshoe magnet jaws (North red, South blue) with chamfered pole faces
        { id: 'ls-mag-back', kind: 'box', position: [-1.45, 1.45, 0], scale: [0.34, 1.62, 1.82], material: 'darkSteel', layer: 'apparatus' },
        { id: 'ls-pole-top', kind: 'box', position: [-0.2, 2.1, 0], scale: [2.2, 0.28, 1.8], material: pol > 0 ? 'enamelBlue' : 'enamelRed', layer: 'apparatus' },
        { id: 'ls-pole-bot', kind: 'box', position: [-0.2, 0.8, 0], scale: [2.2, 0.28, 1.8], material: pol > 0 ? 'enamelRed' : 'enamelBlue', layer: 'apparatus' },
        // Two suspension wires + horizontal copper swing rod + brass end ferrules
        { id: 'ls-wire-f', kind: 'cylinder', position: [barX * 0.5, (pivotY + barY) * 0.5, wireVisL * 0.5], rotation: [0, 0, phi], scale: [0.024, armL, 0.024], material: 'brushedCopper', layer: 'apparatus' },
        { id: 'ls-wire-b', kind: 'cylinder', position: [barX * 0.5, (pivotY + barY) * 0.5, -wireVisL * 0.5], rotation: [0, 0, phi], scale: [0.024, armL, 0.024], material: 'brushedCopper', layer: 'apparatus' },
        { id: 'ls-bar', kind: 'cylinder', position: [barX, barY, 0], rotation: [Math.PI / 2, 0, 0], scale: [0.068, wireVisL + 0.16, 0.068], material: 'brushedCopper', layer: 'apparatus' },
        { id: 'ls-cap-f', kind: 'cylinder', position: [barX, barY, wireVisL * 0.5 + 0.08], rotation: [Math.PI / 2, 0, 0], scale: [0.082, 0.08, 0.082], material: 'brass', layer: 'apparatus' },
        { id: 'ls-cap-b', kind: 'cylinder', position: [barX, barY, -wireVisL * 0.5 - 0.08], rotation: [Math.PI / 2, 0, 0], scale: [0.082, 0.08, 0.082], material: 'brass', layer: 'apparatus' },
      ];

      // Engraved brass angle protractor scale ticks (-40° .. +40°) behind front suspension arm
      for (let deg = -40; deg <= 40; deg += 10) {
        const rad = (deg * Math.PI) / 180;
        const rTick = armL + 0.14;
        bodies.push({
          id: `ls-deg-${deg}`,
          kind: 'box',
          position: [Math.sin(rad) * rTick, pivotY - Math.cos(rad) * rTick, wireVisL * 0.5 + 0.24],
          rotation: [0, 0, rad],
          scale: [0.02, deg === 0 ? 0.16 : 0.09, 0.02],
          material: deg === 0 ? 'enamelRed' : 'brass',
          layer: 'measuring',
        });
      }

      // Animated electrons drifting along the suspended copper swing rod opposite to technical current I!
      if (Math.abs(currentA) > 0.15) {
        const electronFlowPhase = -t * currentA * 0.18;
        bodies.push(
          ...buildWireLoopCarriers(
            'ls-e',
            [
              [barX, barY, -wireVisL * 0.48],
              [barX, barY, wireVisL * 0.48],
            ],
            6,
            electronFlowPhase,
            'glow:electron',
            0.046
          )
        );
      }

      const vectors: Vector3D[] = [
        {
          id: 'ls-b',
          origin: [-0.2, pol > 0 ? 0.98 : 1.92, 0.72],
          dir: [0, pol, 0],
          length: 0.9,
          accent: 'magnetic',
          label: '\\vec{B}',
          layer: 'fieldVectors',
          formula: 'F_{\\text{L}} = I \\cdot l \\cdot B',
          magnitudeText: `${bMt.toFixed(0)} mT`,
          description: 'Homogenes Magnetfeld zwischen Nord- und Südpol des Hufeisenmagneten.',
        },
        {
          id: 'ls-fg',
          origin: [barX, barY, 0],
          dir: [0, -1, 0],
          length: 0.78,
          accent: 'neutral',
          label: '\\vec{F}_{\\text{G}}',
          layer: 'forceVectors',
          formula: 'F_{\\text{G}} = m \\cdot g',
          magnitudeText: `${(fG * 1000).toFixed(1).replace('.', ',')} mN`,
          description: 'Gewichtskraft des Leiterstücks nach unten.',
        },
      ];
      if (Math.abs(fL) > 0.002) {
        vectors.push({
          id: 'ls-fl',
          origin: [barX, barY, 0],
          dir: [Math.sign(fL), 0, 0],
          length: Math.min(1.5, 0.22 + Math.abs(fL) * 10),
          accent: 'lorentz',
          label: '\\vec{F}_{\\text{L}}',
          layer: 'forceVectors',
          formula: 'F_{\\text{L}} = I \\cdot l \\cdot B',
          magnitudeText: `${(Math.abs(fL) * 1000).toFixed(1).replace('.', ',')} mN`,
          description: 'Lorentzkraft senkrecht zu Stromrichtung und Magnetfeld (UVW-Regel).',
        });
      }
      if (Math.abs(currentA) > 0.2) {
        vectors.push({
          id: 'ls-i',
          origin: [barX, barY + 0.18, 0],
          dir: [0, 0, Math.sign(currentA)],
          length: 0.75,
          accent: 'electric',
          label: '\\vec{I}',
          layer: 'kinematicVectors',
          formula: 'I = \\frac{Q}{t}',
          magnitudeText: `${currentA.toFixed(1).replace('.', ',')} A`,
          description: 'Technische Stromrichtung im schwingenden Kupferleiter.',
        });
      }

      const flCurve: Array<[number, number]> = [];
      for (let ii = -10; ii <= 10; ii += 0.5) {
        flCurve.push([ii, -ii * (lengthCm * 1e-2) * (bMt * 1e-3) * pol * 1000]);
      }

      return {
        experimentId: 'em-leiterschaukel',
        time: t,
        bodies,
        vectors,
        trails: [],
        annotations: [
          { id: 'ann-ls-bar', position: [barX, barY - 0.35, 0], title: `Auslenkung $\\varphi = ${phiDeg.toFixed(1).replace('.', ',')}^\\circ$`, detail: '$\\tan\\varphi = \\frac{F_{\\text{L}}}{F_{\\text{G}}} = \\frac{I \\cdot l \\cdot B}{m \\cdot g}$' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [1.4, 2.5, 6.2], target: [0, 1.8, 0] },
          { id: 'side', label: 'Seitenansicht', position: [0.2, 2.0, 5.2], target: [0, 1.7, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Auslenkung (F_L)', yAxis: '+y: Magnetfeld (B)', zAxis: '+z: Strom (I)' },
        plot: {
          title: 'Lorentzkraft F_L(I) = I · l · B (linearer Zusammenhang)',
          xLabel: 'Stromstärke I [A]',
          yLabel: 'F_L [mN]',
          xMin: -10,
          xMax: 10,
          yMin: -180,
          yMax: 180,
          cursorX: currentA,
          series: [{ id: 'fl', label: 'F_L(I) [mN]', accent: 'lorentz', points: flCurve }],
        },
        readouts: [
          { label: 'Lorentzkraft $F_{\\text{L}}$', value: (Math.abs(fL) * 1000).toFixed(1).replace('.', ','), unit: 'mN', accent: 'lorentz' },
          { label: 'Auslenkung $\\varphi$', value: phiDeg.toFixed(1).replace('.', ','), unit: '°', accent: 'electric' },
          { label: 'Gewichtskraft $F_{\\text{G}}$', value: (fG * 1000).toFixed(1).replace('.', ','), unit: 'mN', accent: 'neutral' },
          { label: 'Flussdichte $B$', value: bMt.toFixed(0), unit: 'mT', accent: 'magnetic' },
        ],
        causalStepIndex: Math.abs(currentA) > 0.2 ? 2 : 0,
        statusText: `Drei-Finger-Regel: Strom $I = ${currentA.toFixed(1).replace('.', ',')}\\,\\text{A}$ im Feld $B = ${bMt.toFixed(0)}\\,\\text{mT}$ erzeugt $F_{\\text{L}} = ${(Math.abs(fL) * 1000).toFixed(1).replace('.', ',')}\\,\\text{mN}$ ($\\varphi = ${phiDeg.toFixed(1).replace('.', ',')}^\\circ$).`,
        metrics: { fL, fG, phiDeg },
      };
    },
  };
}

/** 1.6b Thomsonscher Ringversuch (Lenzsche Regel & Wirbelströme: geschlossener vs. geschlitzter Al-Ring!) */
export function createThomsonRingRuntime(): ExperimentRuntime {
  let t = 0;
  const yRest = 1.72; // rests flush atop brass coil flange (y = 1.60 + 0.11 half-height)
  let yRing = yRest;
  let vRing = 0;
  let histY: Array<[number, number]> = [];

  return {
    reset() {
      t = 0;
      yRing = yRest;
      vRing = 0;
      histY = [[0, 0]];
    },
    step(dt, params) {
      const ringKind = str(params, 'ringKind', 'closed'); // 'closed' | 'slotted' | 'cold'
      const coilCurrent = num(params, 'coilCurrent', 8.0); // A RMS
      const powered = str(params, 'coilPower', 'on') === 'on';

      // Exact AC Thomson phase-lag impedance factor: F_avg ∝ I^2 * (ω^2 L) / (R^2 + ω^2 L^2)
      const omega = 2 * Math.PI * 50;
      const lRing = 1.8e-6; // H
      const rRing = ringKind === 'cold' ? 1.8e-4 : 1.1e-3; // Ohm (LN2 77 K reduces Al resistivity ~6x)
      const impFactor = ringKind === 'slotted' ? 0 : (omega * omega * lRing) / (rRing * rRing + omega * omega * lRing * lRing);
      const impRef = (omega * omega * lRing) / (1.1e-3 * 1.1e-3 + omega * omega * lRing * lRing);
      const condMult = impFactor / Math.max(1e-9, impRef);

      const h = Math.max(0, yRing - yRest);
      const fRepel = powered ? condMult * Math.pow(coilCurrent / 8.0, 2) * 3.1 * Math.exp(-h * 1.15) : 0;
      const gVis = 1.45;
      const acc = fRepel - gVis - 0.55 * vRing;

      t += dt;
      vRing += acc * dt;
      yRing += vRing * dt;
      if (yRing < yRest) {
        yRing = yRest;
        vRing = Math.max(0, -vRing * 0.2);
      }
      if (yRing > 4.25) {
        yRing = 4.25;
        vRing = Math.min(0, vRing);
      }
      histY.push([t, (yRing - yRest) * 18]); // cm height
      if (histY.length > 220) histY.shift();
    },
    snapshot(params): ExperimentSnapshot {
      const ringKind = str(params, 'ringKind', 'closed');
      const coilCurrent = num(params, 'coilCurrent', 8.0);
      const powered = str(params, 'coilPower', 'on') === 'on';
      const hCm = (yRing - yRest) * 18;
      const omega = 2 * Math.PI * 50;
      const lRing = 1.8e-6;
      const rRing = ringKind === 'cold' ? 1.8e-4 : 1.1e-3;
      const impFactor = ringKind === 'slotted' ? 0 : (omega * omega * lRing) / (rRing * rRing + omega * omega * lRing * lRing);
      const impRef = (omega * omega * lRing) / (1.1e-3 * 1.1e-3 + omega * omega * lRing * lRing);
      const condMult = impFactor / Math.max(1e-9, impRef);
      const iIndA = powered ? condMult * coilCurrent * 32 * Math.exp(-(yRing - yRest) * 0.8) : 0;

      const bodies: SceneBody3D[] = [
        { id: 'tr-base', kind: 'box', position: [0, 0.1, 0], scale: [4.8, 0.2, 3.4], material: 'bakeliteDark', layer: 'apparatus' },
        // AC supply terminal block & banana posts on left side of base
        ...buildPowerBase('tr-ac', -1.55, 0.55, 0.92, 0.85),
        { id: 'tr-ac-box', kind: 'box', position: [-1.55, 0.42, 0.55], scale: [0.82, 0.48, 0.72], material: 'darkSteel', layer: 'apparatus' },
        { id: 'tr-ac-led', kind: 'sphere', position: [-1.32, 0.55, 0.92], scale: [0.055, 0.055, 0.055], material: powered ? 'glow:motion' : 'enamelRed', layer: 'apparatus' },
        // Brass coil bobbin flange & tall laminated iron core protruding up
        { id: 'tr-flange-b', kind: 'cylinder', position: [0, 0.24, 0], scale: [0.84, 0.08, 0.84], material: 'brass', layer: 'apparatus' },
        { id: 'tr-flange-t', kind: 'cylinder', position: [0, 1.56, 0], scale: [0.84, 0.08, 0.84], material: 'brass', layer: 'apparatus' },
        { id: 'tr-core', kind: 'cylinder', position: [0, 2.25, 0], scale: [0.34, 4.15, 0.34], material: 'ironCore', layer: 'apparatus' },
        // Primary copper excitation coil at bottom
        { id: 'tr-coil', kind: 'helix', position: [0, 0.9, 0], scale: [0.68, 1.32, 0.68], material: 'brushedCopper', geo: { turns: 14, tubeRadius: 0.085 }, layer: 'apparatus' },
        // Aluminum ring (hollowCylinder; cutaway=true visually depicts the air slit in 'slotted' mode!)
        {
          id: 'tr-ring',
          kind: 'hollowCylinder',
          position: [0, yRing, 0],
          scale: [0.62, 0.22, 0.62],
          material: ringKind === 'cold' ? 'translucent:magnetic' : 'brushedAlu',
          geo: { innerRadius: 0.72, cutaway: ringKind === 'slotted' },
          layer: 'apparatus',
        },
      ];

      // Animated circulating eddy-current beads around the closed/cooled aluminum ring proportional to I_ind!
      if (powered && ringKind !== 'slotted') {
        const ringR = 0.54;
        const speed = ringKind === 'cold' ? 3.8 : 2.1;
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2 + t * speed;
          bodies.push({
            id: `tr-eddy-${k}`,
            kind: 'sphere',
            position: [Math.cos(ang) * ringR, yRing, Math.sin(ang) * ringR],
            scale: [0.052, 0.052, 0.052],
            material: ringKind === 'cold' ? 'glow:magnetic' : 'glow:electric',
            layer: 'micro',
          });
        }
      }

      const vectors: Vector3D[] = [];
      if (powered) {
        vectors.push({
          id: 'tr-b',
          origin: [0.85, 0.9, 0],
          dir: [0, 1, 0],
          length: 1.2,
          accent: 'magnetic',
          label: '\\vec{B}_{\\text{Spule}}',
          layer: 'fieldVectors',
          formula: 'U_{\\text{ind}} = -\\dot{\\Phi}(t)',
          magnitudeText: `I = ${coilCurrent.toFixed(1).replace('.', ',')} A`,
          description: 'Rasch ansteigendes Wechselfeld der Primärspule durchsetzt den Aluminiumring.',
        });
      }
      if (powered && ringKind !== 'slotted') {
        vectors.push({
          id: 'tr-flenz',
          origin: [0, yRing + 0.15, 0.62],
          dir: [0, 1, 0],
          length: Math.min(1.4, 0.35 + (iIndA / 400)),
          accent: 'lorentz',
          label: '\\vec{F}_{\\text{Lenz}}',
          layer: 'forceVectors',
          formula: 'F_{\\text{Lenz}} \\propto I_{\\text{Spule}} \\cdot I_{\\text{ind}}',
          magnitudeText: `I_ind ≈ ${iIndA.toFixed(0)} A`,
          description: 'Abstoßende Lenzsche Kraft: Der induzierte Ringstrom erzeugt ein entgegengesetztes Magnetfeld und schleudert den Ring nach oben!',
        });
      }

      return {
        experimentId: 'em-thomson-ring',
        time: t,
        bodies,
        vectors,
        trails: [],
        annotations: [
          {
            id: 'ann-tr-ring',
            position: [0.8, yRing + 0.25, 0],
            title: ringKind === 'slotted' ? 'Geschlitzter Ring (kein Stromkreis!)' : ringKind === 'cold' ? 'Gekühlter Al-Ring (77 K · kleineres R)' : 'Geschlossener Al-Ring',
            detail: ringKind === 'slotted' ? 'Ohne geschlossenen Strompfad fließt kein Induktionsstrom → keine Abstoßung!' : 'Induktionsstrom $I_{\\text{ind}}$ wirkt seiner Ursache (Flussänderung) entgegen.',
          },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.5, 2.7, 6.2], target: [0, 2.0, 0] },
          { id: 'ring', label: 'Ring Detail', position: [1.8, yRing + 0.4, 2.8], target: [0, yRing, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Radial', yAxis: '+y: Flughöhe h', zAxis: '+z: Tiefe' },
        plot: {
          title: 'Schwebe- / Flughöhe h(t) des Aluminiumrings',
          xLabel: 'Zeit t [s]',
          yLabel: 'Höhe h [cm]',
          xMin: histY[0]?.[0] ?? 0,
          xMax: Math.max(6, t),
          yMin: 0,
          yMax: 52,
          series: [{ id: 'h', label: 'Höhe h(t) [cm]', accent: 'lorentz', points: histY }],
        },
        readouts: [
          { label: 'Ringhöhe $h$', value: hCm.toFixed(1).replace('.', ','), unit: 'cm', accent: 'lorentz' },
          { label: 'Ringstrom $I_{\\text{ind}}$', value: iIndA.toFixed(0), unit: 'A', accent: 'electric' },
          { label: 'Spulenstrom $I$', value: (powered ? coilCurrent : 0).toFixed(1).replace('.', ','), unit: 'A', accent: 'magnetic' },
          { label: 'Ring-Typ', value: ringKind === 'slotted' ? 'Geschlitzt' : ringKind === 'cold' ? '77 K (LN₂)' : 'Geschlossen', unit: '', accent: 'neutral' },
        ],
        causalStepIndex: ringKind === 'slotted' ? 0 : powered ? 2 : 0,
        statusText:
          ringKind === 'slotted'
            ? 'Geschlitzter Ring: $U_{\\text{ind}}$ entsteht zwar, aber ohne geschlossenen Stromkreis ist $I_{\\text{ind}} = 0$ — der Ring bleibt liegen!'
            : `Lenzsche Regel aktiv: Induzierter Gegenstrom ($\\approx ${iIndA.toFixed(0)}\\,\\text{A}$) drückt den Ring auf $h = ${hCm.toFixed(1).replace('.', ',')}\\,\\text{cm}$.`,
        metrics: { hCm, iIndA, powered: powered ? 1 : 0 },
      };
    },
  };
}

/** 1.4b Massenspektrometer (Wien-Geschwindigkeitsfilter + Halbkreis-Analysator zur Isotopentrennung!) */
export function createMassSpecRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const sample = str(params, 'isotopePair', 'neon'); // 'neon' (20/22) | 'carbon' (12/13/14) | 'uranium' (235/238)
      const eKvM = num(params, 'eWien', 24); // kV/m
      const b1Mt = num(params, 'bFilter', 120); // mT
      const b2Mt = num(params, 'bAnalyzer', 350); // mT

      const vWien = (eKvM * 1e3) / Math.max(1e-4, b1Mt * 1e-3); // m/s
      const isotopes =
        sample === 'carbon'
          ? [
              { A: 12, label: '¹²C⁺', accent: 'electric' as const },
              { A: 13, label: '¹³C⁺', accent: 'magnetic' as const },
              { A: 14, label: '¹⁴C⁺', accent: 'lorentz' as const },
            ]
          : sample === 'uranium'
            ? [
                { A: 235, label: '²³⁵U⁺', accent: 'electric' as const },
                { A: 238, label: '²³⁸U⁺', accent: 'lorentz' as const },
              ]
            : [
                { A: 20, label: '²⁰Ne⁺', accent: 'electric' as const },
                { A: 22, label: '²²Ne⁺', accent: 'lorentz' as const },
              ];

      const b2T = b2Mt * 1e-3;
      const calcRadiusM = (A: number) => (A * CONST.u * vWien) / (CONST.e * Math.max(1e-4, b2T));
      const rList = isotopes.map((iso) => ({ ...iso, rM: calcRadiusM(iso.A) }));
      const rRef = rList[0].rM;
      const visScale = 1.35 / Math.max(0.02, rRef);

      const bodies: SceneBody3D[] = [
        { id: 'ms-base', kind: 'box', position: [0, 0.08, 0], scale: [8.6, 0.16, 4.6], material: 'bakeliteDark', layer: 'apparatus' },
        // Ionization chamber + brass extractor collar & high-voltage ceramic bushings on far left
        { id: 'ms-src', kind: 'box', position: [-3.5, 1.3, 0], scale: [0.68, 0.78, 0.78], material: 'darkSteel', layer: 'apparatus' },
        { id: 'ms-src-stand', kind: 'cylinder', position: [-3.5, 0.54, 0], scale: [0.14, 0.76, 0.14], material: 'ceramicWhite', layer: 'apparatus' },
        { id: 'ms-extract', kind: 'apertureDisk', position: [-3.08, 1.3, 0], rotation: [0, 0, Math.PI / 2], scale: [0.48, 0.08, 0.48], material: 'brass', geo: { innerRadius: 0.22 }, layer: 'apparatus' },
        ...buildBananaPost('ms-bp-p', -2.4, 0.16, 1.25, 'pos'),
        ...buildBananaPost('ms-bp-n', -1.2, 0.16, 1.25, 'neg'),
        // Wien filter plates (top & bottom) on insulated ceramic posts
        { id: 'ms-wien-top', kind: 'box', position: [-1.8, 1.75, 0], scale: [2.1, 0.1, 1.0], material: 'enamelRed', layer: 'apparatus' },
        { id: 'ms-wien-bot', kind: 'box', position: [-1.8, 0.85, 0], scale: [2.1, 0.1, 1.0], material: 'enamelBlue', layer: 'apparatus' },
        { id: 'ms-wien-iso', kind: 'cylinder', position: [-1.8, 0.48, 0], scale: [0.1, 0.64, 0.1], material: 'ceramicWhite', layer: 'apparatus' },
        // Slit aperture into magnetic chamber (rotated around Z so bore faces +X beam!)
        { id: 'ms-slit', kind: 'apertureDisk', position: [-0.4, 1.3, 0], rotation: [0, 0, Math.PI / 2], scale: [0.9, 0.12, 0.9], material: 'brushedAlu', geo: { innerRadius: 0.16 }, layer: 'apparatus' },
        // Semicircular analyzer magnetic field chamber + copper magnet yoke ring + auto-fading vacuum dome
        { id: 'ms-chamber', kind: 'box', position: [1.65, 1.3, 0.85], scale: [3.9, 0.18, 3.8], material: 'translucent:magnetic', layer: 'housing' },
        { id: 'ms-mag-bot', kind: 'cylinder', position: [1.55, 0.46, 1.15], scale: [1.85, 0.42, 1.85], material: 'brushedCopper', layer: 'apparatus' },
        {
          id: 'ms-vac-dome',
          kind: 'hollowCylinder',
          position: [1.55, 1.32, 1.15],
          scale: [1.95, 1.05, 1.95],
          material: 'labGlass',
          geo: { innerRadius: 0.95 },
          layer: 'housing',
          autoFade: { focusPoint: [1.55, 1.3, 1.15], nearDist: 1.8, farDist: 4.8, minOpacity: 0.1 },
        },
        { id: 'ms-vac-rim', kind: 'torus', position: [1.55, 1.84, 1.15], rotation: [Math.PI / 2, 0, 0], scale: [1.95, 1.95, 0.12], material: 'labGlassRim', layer: 'housing' },
        // Detector plate along x = -0.35 for z > 0 with brass calibration ticks
        { id: 'ms-det', kind: 'box', position: [-0.35, 1.3, 1.9], scale: [0.12, 0.68, 3.25], material: 'ceramicWhite', layer: 'measuring' },
        { id: 'ms-det-base', kind: 'box', position: [-0.35, 0.56, 1.9], scale: [0.22, 0.8, 0.3], material: 'darkSteel', layer: 'apparatus' },
      ];
      for (let zt = 0.5; zt <= 3.3; zt += 0.4) {
        bodies.push({
          id: `ms-tick-${zt.toFixed(1)}`,
          kind: 'box',
          position: [-0.28, 1.62, zt],
          scale: [0.03, 0.08, 0.025],
          material: 'brass',
          layer: 'measuring',
        });
      }

      const trails: Trail3D[] = [
        { id: 'ms-wien-ray', points: [[-3.15, 1.3, 0], [-0.4, 1.3, 0]], accent: 'motion', layer: 'trajectory' },
      ];

      const specCurve: Array<[number, number]> = [];
      const minD = Math.min(...rList.map((r) => 2 * r.rM * 100)) * 0.85;
      const maxD = Math.max(...rList.map((r) => 2 * r.rM * 100)) * 1.15;

      rList.forEach((iso, idx) => {
        const rVis = Math.max(0.42, Math.min(1.65, iso.rM * visScale));
        const pts: Vec3[] = [];
        for (let k = 0; k <= 28; k++) {
          const ang = (k / 28) * Math.PI;
          const px = -0.38 + Math.sin(ang) * rVis;
          const pz = rVis - Math.cos(ang) * rVis;
          pts.push([px, 1.3, pz]);
        }
        trails.push({ id: `ms-arc-${idx}`, points: pts, accent: iso.accent, layer: 'trajectory' });
        // Moving ion pulse along semicircle
        const u = ((t * 0.75 + idx * 0.25) % 1);
        const pIdx = Math.min(pts.length - 1, Math.floor(u * pts.length));
        bodies.push({
          id: `ms-ion-${idx}`,
          kind: 'sphere',
          position: pts[pIdx],
          scale: [0.1, 0.1, 0.1],
          material: `glow:${iso.accent}`,
          layer: 'apparatus',
        });
        // Detector peak spot at z = 2*rVis
        bodies.push({
          id: `ms-hit-${idx}`,
          kind: 'disc',
          position: [-0.28, 1.3, 2 * rVis],
          rotation: [0, Math.PI / 2, 0],
          scale: [0.1, 0.1, 1],
          material: `glow:${iso.accent}`,
          layer: 'measuring',
        });
      });

      for (let i = 0; i <= 80; i++) {
        const dCm = minD + (i / 80) * (maxD - minD);
        let peak = 0;
        for (const iso of rList) {
          const d0 = 2 * iso.rM * 100;
          const sig = Math.max(0.08, (maxD - minD) * 0.025);
          peak += Math.exp(-0.5 * Math.pow((dCm - d0) / sig, 2));
        }
        specCurve.push([dCm, peak]);
      }

      const deltaDCm = 2 * (rList[rList.length - 1].rM - rList[0].rM) * 100;

      return {
        experimentId: 'em-mass-spec',
        time: t,
        bodies,
        vectors: [
          {
            id: 'ms-e',
            origin: [-1.8, 1.65, 0],
            dir: [0, -1, 0],
            length: 0.65,
            accent: 'electric',
            label: '\\vec{E}',
            layer: 'fieldVectors',
            formula: 'v = \\frac{E}{B_1}',
            magnitudeText: `${eKvM.toFixed(0)} kV/m`,
            description: 'Elektrisches Querfeld im Wien-Filter selektiert genau die Geschwindigkeit v = E/B₁.',
          },
          {
            id: 'ms-b2',
            origin: [1.4, 1.3, 1.1],
            dir: [0, 1, 0],
            length: 0.9,
            accent: 'magnetic',
            label: '\\vec{B}_2',
            layer: 'fieldVectors',
            formula: 'r = \\frac{m \\cdot v}{q \\cdot B_2}',
            magnitudeText: `${b2Mt.toFixed(0)} mT`,
            description: 'Homogenes Analysator-Magnetfeld lenkt schwerere Isotope auf größere Halbkreise (r ∝ m).',
          },
        ],
        trails,
        annotations: [
          { id: 'ann-ms-wien', position: [-1.8, 2.1, 0], title: '1. Wien-Filter ($v = E/B_1$)', detail: `Nur Ionen mit $v = ${(vWien / 1e5).toFixed(2).replace('.', ',')}\\cdot 10^5\\,\\text{m/s}$ passieren die Blende.` },
          { id: 'ann-ms-det', position: [-0.35, 1.9, 1.9], title: '2. Isotopen-Detektor', detail: `Auftreffabstand $\\Delta(2r) = ${deltaDCm.toFixed(2).replace('.', ',')}\\,\\text{cm}$ trennt ${rList.map((x) => x.label).join(' & ')}.` },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.4, 4.8, 6.2], target: [0.2, 1.2, 0.6] },
          { id: 'top', label: 'Draufsicht', position: [0.2, 7.6, 0.8], target: [0.2, 1.2, 0.8] },
        ],
        coordinateLegend: { xAxis: '+x: Strahlachse', yAxis: '+y: Analysatorfeld B₂', zAxis: '+z: Detektor-Skala (2r)' },
        view2D: {
          kind: 'beamCrossSection',
          title: '2D-Draufsicht Massenspektrometer (Wien-Filter + Halbkreis-Analysator)',
          variant: 'massSpec',
          massSpec: {
            vWien,
            eKvM,
            b1Mt,
            b2Mt,
            isotopes: rList.map((iso) => ({ label: iso.label, rM: iso.rM, accent: iso.accent })),
          },
        },
        plot: {
          title: 'Massenspektrum am Detektor (Auftreffort 2r ∝ Masse m)',
          xLabel: 'Durchmesser 2r [cm]',
          yLabel: 'Ionenstrom [rel.]',
          xMin: minD,
          xMax: maxD,
          yMin: 0,
          yMax: 1.2,
          series: [{ id: 'spec', label: 'Isotopen-Peaks', accent: 'electric', points: specCurve }],
        },
        readouts: [
          { label: 'Filtertempo $v$', value: (vWien / 1e5).toFixed(2).replace('.', ','), unit: '·10⁵ m/s', accent: 'motion' },
          { label: `Radius ${rList[0].label}`, value: (rList[0].rM * 100).toFixed(2).replace('.', ','), unit: 'cm', accent: 'electric' },
          { label: `Radius ${rList[rList.length - 1].label}`, value: (rList[rList.length - 1].rM * 100).toFixed(2).replace('.', ','), unit: 'cm', accent: 'lorentz' },
          { label: 'Peak-Abstand', value: deltaDCm.toFixed(2).replace('.', ','), unit: 'cm', accent: 'magnetic' },
        ],
        causalStepIndex: 2,
        statusText: `Wien-Filter + Halbkreis-Analysator: Bei gleichem $v$ gilt $r \\propto m$ — ${rList.map((x) => x.label).join(' und ')} treffen im Abstand $\\Delta(2r) = ${deltaDCm.toFixed(2).replace('.', ',')}\\,\\text{cm}$ auf.`,
        metrics: { vWien, rFirstCm: rList[0].rM * 100, deltaDCm },
      };
    },
  };
}

/** 2.1b Gekoppelte Pendel & Schwebung (echter 4D-RK4-Löser: Gleichsinnig, Gegensinnig & Energie-Übertrag!) */
export function createCoupledPendulumRuntime(): ExperimentRuntime {
  let t = 0;
  let state = [0.65, 0, 0, 0]; // [th1, w1, th2, w2]
  let hist1: Array<[number, number]> = [];
  let hist2: Array<[number, number]> = [];
  let lastMode = 'beat';

  const initForMode = (mode: string) => {
    if (mode === 'inPhase') state = [0.55, 0, 0.55, 0];
    else if (mode === 'antiPhase') state = [0.55, 0, -0.55, 0];
    else state = [0.65, 0, 0, 0];
  };

  return {
    reset(params) {
      t = 0;
      lastMode = str(params, 'initMode', 'beat');
      initForMode(lastMode);
      hist1 = [[0, state[0]]];
      hist2 = [[0, state[2]]];
    },
    step(dt, params) {
      const mode = str(params, 'initMode', 'beat');
      if (mode !== lastMode) {
        this.reset(params);
        return;
      }
      const L = num(params, 'length', 1.2); // m
      const kCoup = num(params, 'coupling', 1.2); // coupling strength D_K / m (1/s^2)
      const w1Sq = CONST.g / Math.max(0.3, L);

      state = rk4Step(
        (_tt, s) => [
          s[1],
          -w1Sq * s[0] - kCoup * (s[0] - s[2]),
          s[3],
          -w1Sq * s[2] - kCoup * (s[2] - s[0]),
        ],
        t,
        state,
        dt
      );
      t += dt;
      hist1.push([t, state[0]]);
      hist2.push([t, state[2]]);
      if (hist1.length > 300) {
        hist1.shift();
        hist2.shift();
      }
    },
    snapshot(params): ExperimentSnapshot {
      const L = num(params, 'length', 1.2);
      const kCoup = num(params, 'coupling', 1.2);
      const w1 = Math.sqrt(CONST.g / Math.max(0.3, L));
      const w2 = Math.sqrt(w1 * w1 + 2 * kCoup);
      // Beat period T_S = 1 / |f_2 - f_1| = 2π / (ω_2 - ω_1) (one full energy transfer cycle P1 -> P2 -> P1!)
      const tBeat = (2 * Math.PI) / Math.max(0.01, w2 - w1);

      const pivotY = 4.2;
      const len3d = Math.max(1.6, Math.min(3.2, 1.4 + L * 0.95));
      const x1Base = -1.35;
      const x2Base = 1.35;
      const th1 = state[0];
      const th2 = state[2];
      const b1x = x1Base + Math.sin(th1) * len3d;
      const b1y = pivotY - Math.cos(th1) * len3d;
      const b2x = x2Base + Math.sin(th2) * len3d;
      const b2y = pivotY - Math.cos(th2) * len3d;

      // Coupling spring attached halfway down both rods
      const c1x = x1Base + Math.sin(th1) * (len3d * 0.52);
      const c1y = pivotY - Math.cos(th1) * (len3d * 0.52);
      const c2x = x2Base + Math.sin(th2) * (len3d * 0.52);
      const c2y = pivotY - Math.cos(th2) * (len3d * 0.52);
      const sprLen = Math.max(0.4, Math.hypot(c2x - c1x, c2y - c1y));
      const sprAng = Math.atan2(c2y - c1y, c2x - c1x);

      const bodies: SceneBody3D[] = [
        ...buildLabStand('cp-st-l', -2.4, 0, pivotY, 0.3),
        ...buildLabStand('cp-st-r', 2.4, 0, pivotY, 0.3),
        { id: 'cp-bar', kind: 'box', position: [0, pivotY + 0.06, 0], scale: [5.1, 0.14, 0.34], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'cp-rod1', kind: 'cylinder', position: [(x1Base + b1x) * 0.5, (pivotY + b1y) * 0.5, 0], rotation: [0, 0, th1], scale: [0.032, len3d, 0.032], material: 'enamelSilver', layer: 'apparatus' },
        { id: 'cp-bob1', kind: 'sphere', position: [b1x, b1y, 0], scale: [0.3, 0.3, 0.3], material: 'accent:electric', layer: 'apparatus', castShadow: true },
        { id: 'cp-rod2', kind: 'cylinder', position: [(x2Base + b2x) * 0.5, (pivotY + b2y) * 0.5, 0], rotation: [0, 0, th2], scale: [0.032, len3d, 0.032], material: 'enamelSilver', layer: 'apparatus' },
        { id: 'cp-bob2', kind: 'sphere', position: [b2x, b2y, 0], scale: [0.3, 0.3, 0.3], material: 'accent:magnetic', layer: 'apparatus', castShadow: true },
        {
          id: 'cp-spring',
          kind: 'helix',
          position: [(c1x + c2x) * 0.5, (c1y + c2y) * 0.5, 0],
          rotation: [0, 0, sprAng - Math.PI / 2],
          scale: [0.14, sprLen, 0.14],
          material: 'brushedCopper',
          geo: { turns: 12, tubeRadius: 0.1 },
          layer: 'apparatus',
        },
      ];

      const mBob = 0.5; // kg bob mass
      const fCoupN = mBob * L * kCoup * (th1 - th2); // exact spring coupling force in Newtons!
      const vectors: Vector3D[] = [];
      if (Math.abs(fCoupN) > 0.04) {
        vectors.push({
          id: 'cp-fc',
          origin: [c2x, c2y, 0.2],
          dir: [Math.sign(fCoupN), 0, 0],
          length: Math.min(1.1, Math.abs(fCoupN) * 0.9),
          accent: 'lorentz',
          label: '\\vec{F}_{\\text{Kopplung}}',
          layer: 'forceVectors',
          formula: 'F_{\\text{K}} = D_{\\text{K}} \\cdot (x_1 - x_2)',
          magnitudeText: `${Math.abs(fCoupN).toFixed(2).replace('.', ',')} N`,
          description: 'Die Koppelfeder überträgt periodisch die gesamte Schwingungsenergie von Pendel 1 auf Pendel 2 und zurück.',
        });
      }

      return {
        experimentId: 'wave-coupled',
        time: t,
        bodies,
        vectors,
        trails: [],
        annotations: [
          { id: 'ann-cp-spr', position: [(c1x + c2x) * 0.5, (c1y + c2y) * 0.5 + 0.45, 0], title: 'Koppelfeder ($D_{\\text{K}}$)', detail: 'Überlagert gleichsinnige ($\\omega_1$) und gegensinnige ($\\omega_2$) Eigenschwingung zur Schwebung.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0, 2.7, 7.6], target: [0, 2.3, 0] },
          { id: 'spring', label: 'Koppelfeder', position: [0, 2.8, 3.8], target: [0, 2.8, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Auslenkung', yAxis: '+y: Höhe', zAxis: '+z: Tiefe' },
        view2D: {
          kind: 'phasorOsc',
          title: '2D-Schwebungsdiagramm: Periodischer Energieaustausch Pendel 1 ↔ Pendel 2',
          variant: 'coupled',
          coupled: {
            y1: state[0],
            y2: state[2],
            hist1,
            hist2,
            tBeat,
          },
        },
        plot: {
          title: 'Gekoppelte Pendel: Auslenkungen φ₁(t) & φ₂(t) (Schwebung)',
          xLabel: 'Zeit t [s]',
          yLabel: 'Auslenkung φ [rad]',
          xMin: hist1[0]?.[0] ?? 0,
          xMax: Math.max(8, t),
          yMin: -0.8,
          yMax: 0.8,
          series: [
            { id: 'p1', label: 'Pendel 1 (φ₁)', accent: 'electric', points: hist1 },
            { id: 'p2', label: 'Pendel 2 (φ₂)', accent: 'magnetic', points: hist2 },
          ],
        },
        readouts: [
          { label: 'Gleichsinnig $\\omega_1$', value: w1.toFixed(2).replace('.', ','), unit: 'rad/s', accent: 'electric' },
          { label: 'Gegensinnig $\\omega_2$', value: w2.toFixed(2).replace('.', ','), unit: 'rad/s', accent: 'magnetic' },
          { label: 'Schwebungsdauer $T_{\\text{S}}$', value: tBeat.toFixed(1).replace('.', ','), unit: 's', accent: 'lorentz' },
          { label: 'Energie Pendel 1', value: `${Math.round(100 * (state[0] * state[0] + (state[1] / w1) ** 2) / Math.max(0.01, state[0] ** 2 + (state[1] / w1) ** 2 + state[2] ** 2 + (state[3] / w1) ** 2))}`, unit: '%', accent: 'motion' },
        ],
        causalStepIndex: 1,
        statusText: `Eigenfrequenzen $\\omega_1 = ${w1.toFixed(2).replace('.', ',')}\\,\\text{s}^{-1}$ und $\\omega_2 = ${w2.toFixed(2).replace('.', ',')}\\,\\text{s}^{-1}$ → Schwebungsdauer $T_{\\text{S}} = ${tBeat.toFixed(1).replace('.', ',')}\\,\\text{s}$.`,
        metrics: { w1, w2, tBeat },
      };
    },
  };
}

/** 2.8 Interferenz an dünnen Schichten (Seifenblase / Entspiegelung: Phasensprung λ/2 & Δs = 2 n d cos β!) */
export function createThinFilmRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const thicknessNm = num(params, 'thicknessNm', 240); // nm
      const nFilm = num(params, 'nFilm', 1.33); // 1.33 soap/water, 1.38 MgF2, 1.50 oil
      const nSub = num(params, 'nSub', 1.0); // 1.0 air (soap bubble), 1.52 glass (anti-reflection!)
      const angleDeg = num(params, 'angleDeg', 25);
      const lambdaNm = num(params, 'lambdaNm', 550);

      const sinAlpha = Math.sin((angleDeg * Math.PI) / 180);
      const sinBeta = sinAlpha / Math.max(1.0, nFilm);
      const cosBeta = Math.sqrt(Math.max(0.01, 1 - sinBeta * sinBeta));

      // Phase jumps at interfaces: reflection at optically denser medium adds λ/2 (π)!
      const jump1 = nFilm > 1.0 ? 0.5 : 0; // air -> film
      const jump2 = nSub > nFilm ? 0.5 : 0; // film -> substrate
      const netJumpHalfWaves = Math.abs(jump1 - jump2); // 0.5 for soap bubble (nSub=1), 0 for MgF2 on glass (nSub=1.52)!

      const calcReflectance = (nm: number): number => {
        const deltaPhase = ((2 * Math.PI) / nm) * (2 * nFilm * thicknessNm * cosBeta) + netJumpHalfWaves * 2 * Math.PI;
        return Math.pow(Math.cos(deltaPhase * 0.5), 2);
      };

      const reflAtLambda = calcReflectance(lambdaNm);
      const specPts: Array<[number, number]> = [];
      for (let nm = 380; nm <= 740; nm += 6) {
        specPts.push([nm, calcReflectance(nm) * 100]);
      }

      const dVis = 0.35 + (thicknessNm / 600) * 0.9;
      const yBot = 1.1;
      const yTop = yBot + dVis;
      const tanA = Math.tan((angleDeg * Math.PI) / 180);
      const tanB = sinBeta / cosBeta;
      const dxIn = dVis * tanB;

      const xHit1 = -0.8;
      const xStart = xHit1 - 1.6 * tanA - 0.6;
      const xRef1End = xHit1 + 1.6 * tanA + 0.6;
      const xBotHit = xHit1 + dxIn;
      const xHit2 = xBotHit + dxIn;
      const xRef2End = xHit2 + 1.6 * tanA + 0.6;

      const bodies: SceneBody3D[] = [
        // Optical goniometer bench base + precision specimen clamps flush at y = 0
        { id: 'tf-table', kind: 'box', position: [0, 0.08, 0], scale: [8.4, 0.16, 3.8], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'tf-sub', kind: 'box', position: [0, 0.62, 0], scale: [5.6, 0.92, 2.6], material: nSub > 1.05 ? 'darkSteel' : 'matteObsidian', layer: 'apparatus' },
        { id: 'tf-clamp-l', kind: 'box', position: [-2.85, 0.72, 0], scale: [0.18, 1.05, 0.45], material: 'brass', layer: 'apparatus' },
        { id: 'tf-clamp-r', kind: 'box', position: [2.85, 0.72, 0], scale: [0.18, 1.05, 0.45], material: 'brass', layer: 'apparatus' },
        // Thin optical film layer (auto-fades on close zoom) + live interference color patch on top
        {
          id: 'tf-film',
          kind: 'box',
          position: [0, yBot + dVis * 0.5, 0],
          scale: [5.5, dVis, 2.52],
          material: 'labGlass',
          layer: 'housing',
          autoFade: { focusPoint: [0, yBot + dVis * 0.5, 0], nearDist: 1.2, farDist: 3.4, minOpacity: 0.18 },
        },
        { id: 'tf-glow', kind: 'box', position: [dxIn, yTop + 0.025, 0], scale: [1.8, 0.04, 1.9], material: 'glow:electric', spectralNm: lambdaNm, opacity: 0.25 + reflAtLambda * 0.7, layer: 'apparatus' },
        // Articulated laser emitter arm (left) & photodiode receiver arm (right)
        ...buildLabStand('tf-src-st', xStart, 0, yTop + 1.55, 0.28),
        { id: 'tf-laser', kind: 'cylinder', position: [xStart, yTop + 1.8, 0], rotation: [0, 0, Math.atan2(-1.8, xHit1 - xStart) - Math.PI / 2], scale: [0.14, 0.78, 0.14], material: 'darkSteel', layer: 'apparatus' },
        { id: 'tf-laser-tip', kind: 'cylinder', position: [xStart + 0.25, yTop + 1.56, 0], rotation: [0, 0, Math.atan2(-1.8, xHit1 - xStart) - Math.PI / 2], scale: [0.11, 0.14, 0.11], material: 'brass', layer: 'apparatus' },
        // Photodiode receiver arm locked to angle of reflection (xRef1End — independent of nFilm!)
        ...buildLabStand('tf-det-st', xRef1End, 0, yTop + 1.55, 0.28),
        { id: 'tf-det-head', kind: 'box', position: [xRef1End, yTop + 1.8, 0], rotation: [0, 0, Math.atan2(1.8, xRef1End - xHit1)], scale: [0.56, 0.34, 0.42], material: 'darkSteel', layer: 'measuring' },
        // Optical normal indicator rod at first point of incidence
        { id: 'tf-normal', kind: 'cylinder', position: [xHit1, yTop + 0.65, 0], scale: [0.02, 1.3, 0.02], material: 'brass', layer: 'measuring' },
      ];

      const trails: Trail3D[] = [
        // Incident ray
        { id: 'tf-inc', points: [[xStart, yTop + 1.8, 0], [xHit1, yTop, 0]], accent: 'electric', spectralNm: lambdaNm, layer: 'trajectory' },
        // Reflected ray 1 (top surface)
        { id: 'tf-r1', points: [[xHit1, yTop, 0], [xRef1End, yTop + 1.8, 0]], accent: 'electric', spectralNm: lambdaNm, layer: 'trajectory' },
        // Refracted + internally reflected ray 2
        { id: 'tf-r2', points: [[xHit1, yTop, 0], [xBotHit, yBot, 0], [xHit2, yTop, 0], [xRef2End, yTop + 1.8, 0]], accent: 'magnetic', spectralNm: lambdaNm, layer: 'trajectory' },
      ];

      const deltaS = 2 * nFilm * thicknessNm * cosBeta;

      return {
        experimentId: 'wave-thin-film',
        time: t,
        bodies,
        vectors: [],
        trails,
        annotations: [
          { id: 'ann-tf-1', position: [xHit1, yTop + 0.35, 0], title: 'Reflexion 1 (Phasensprung $\\frac{\\lambda}{2}$)', detail: 'Am optisch dichteren Medium ($n_1 < n_{\\text{Schicht}}$) tritt ein Phasensprung von $\\pi$ auf.' },
          { id: 'ann-tf-2', position: [xBotHit, yBot - 0.2, 0], title: nSub > nFilm ? 'Reflexion 2 (mit Phasensprung $\\frac{\\lambda}{2}$)' : 'Reflexion 2 (kein Phasensprung)', detail: nSub > nFilm ? 'Entspiegelung ($n_{\\text{Luft}} < n_{\\text{Schicht}} < n_{\\text{Glas}}$): Beide Strahlen springen → Auslöschung bei $d = \\frac{\\lambda}{4 n}$!' : 'Seifenblase: Nur Strahl 1 springt → Verstärkung bei $2 n d \\cos\\beta = (k - \\frac{1}{2})\\lambda$.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.4, 2.9, 6.4], target: [0.2, 1.5, 0] },
          { id: 'film', label: 'Schicht Detail', position: [0.2, 1.8, 3.6], target: [0, 1.4, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Schichtebene', yAxis: '+y: Einfallslot', zAxis: '+z: Tiefe' },
        view2D: {
          kind: 'rayOptics',
          title: '2D-Strahlengang & Phasensprung an der dünnen Schicht',
          variant: 'thinFilm',
          thinFilm: {
            thicknessNm,
            nFilm,
            nSub,
            angleDeg,
            betaDeg: (Math.asin(Math.min(0.99, sinBeta)) * 180) / Math.PI,
            lambdaNm,
            reflectance: reflAtLambda,
            phaseJumps: (jump1 > 0 ? 1 : 0) + (jump2 > 0 ? 1 : 0),
            deltaSOptNm: deltaS,
          },
        },
        plot: {
          title: 'Reflexionsspektrum R(λ) [%] durch Zweistrahlinterferenz',
          xLabel: 'Wellenlänge λ [nm]',
          yLabel: 'Reflexion R [%]',
          xMin: 380,
          xMax: 740,
          yMin: 0,
          yMax: 105,
          cursorX: lambdaNm,
          series: [{ id: 'refl', label: 'Reflexion R(λ) [%]', accent: 'electric', points: specPts }],
        },
        readouts: [
          { label: 'Reflexion $R(\\lambda)$', value: (reflAtLambda * 100).toFixed(1).replace('.', ','), unit: '%', accent: 'electric' },
          { label: 'Gangunterschied $\\Delta s$', value: deltaS.toFixed(0), unit: 'nm', accent: 'magnetic' },
          { label: 'Phasensprung-Diff.', value: netJumpHalfWaves > 0.1 ? 'λ / 2' : '0', unit: '', accent: 'lorentz' },
          { label: 'Schichtdicke $d$', value: thicknessNm.toFixed(0), unit: 'nm', accent: 'neutral' },
        ],
        causalStepIndex: reflAtLambda < 0.15 ? 2 : 1,
        statusText: `${nSub > nFilm ? 'Entspiegelungsschicht ($n_1 < n_2 < n_3$)' : 'Seifenlamelle ($n_1 < n_2 > n_3$)'}: Bei $\\lambda = ${lambdaNm}\\,\\text{nm}$ beträgt die Reflexion ${(reflAtLambda * 100).toFixed(1).replace('.', ',')} %.`,
        metrics: { reflAtLambda, deltaS, netJumpHalfWaves },
      };
    },
  };
}

/** 3.5 Quantenmechanischer Tunneleffekt (Exakte analytische Transmission T(E, V₀, a) & exponentieller Abfall!) */
export function createQuantumTunnelRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const eEv = num(params, 'energyEv', 3.5); // eV
      const v0Ev = num(params, 'barrierEv', 5.0); // eV
      const widthNm = num(params, 'widthNm', 0.22); // nm

      const E = eEv * CONST.e;
      const V0 = v0Ev * CONST.e;
      const a = widthNm * 1e-9;
      const hbar = CONST.h / (2 * Math.PI);

      // Exact textbook transmission probability T for rectangular potential barrier!
      let T = 1.0;
      let kappaInvNm = 0;
      if (eEv < v0Ev - 1e-4) {
        const kappa = Math.sqrt(2 * CONST.m_e * (V0 - E)) / hbar;
        kappaInvNm = kappa * 1e-9;
        const ka = Math.min(20, kappa * a);
        const sh = Math.sinh(ka);
        T = 1 / (1 + (V0 * V0 * sh * sh) / (4 * E * (V0 - E)));
      } else if (eEv > v0Ev + 1e-4) {
        const k2 = Math.sqrt(2 * CONST.m_e * (E - V0)) / hbar;
        const s = Math.sin(k2 * a);
        T = 1 / (1 + (V0 * V0 * s * s) / (4 * E * (E - V0)));
      } else {
        const k0 = Math.sqrt(2 * CONST.m_e * E) / hbar;
        T = 1 / (1 + Math.pow(k0 * a, 2) / 4);
      }

      const R = 1 - T;
      const ampT = Math.sqrt(T);
      const ampR = Math.sqrt(R);

      // Build 3D animated wave trail Re[ψ(x, t)] & 2D probability density plot |ψ(x)|²
      const barHalf = Math.max(0.25, Math.min(1.6, widthNm * 2.8));
      const wavePts: Vec3[] = [];
      const probCurve: Array<[number, number]> = [];
      const kVis = 2.6 + Math.sqrt(eEv) * 1.1;
      const kappaVis = eEv < v0Ev ? 1.4 + Math.sqrt(v0Ev - eEv) * 1.1 : 0;

      for (let i = 0; i <= 96; i++) {
        const x = -4.0 + (i / 96) * 8.0;
        let psi = 0;
        let prob = 0;
        if (x < -barHalf) {
          psi = Math.cos(kVis * x - t * 4.5) + ampR * Math.cos(-kVis * x - t * 4.5 + 0.4);
          prob = 1 + R + 2 * ampR * Math.cos(2 * kVis * (x + barHalf));
        } else if (x <= barHalf) {
          const frac = (x + barHalf) / (2 * barHalf);
          if (eEv < v0Ev) {
            const env = Math.exp(-frac * Math.max(0.4, kappaVis * barHalf));
            const envNorm = 1 + (ampT - 1) * (1 - env) / Math.max(0.05, 1 - Math.exp(-Math.max(0.4, kappaVis * barHalf)));
            psi = envNorm * Math.cos(-kVis * barHalf - t * 4.5);
            prob = envNorm * envNorm;
          } else {
            psi = Math.cos(kVis * 0.65 * x - t * 4.5);
            prob = 1;
          }
        } else {
          psi = ampT * Math.cos(kVis * x - t * 4.5);
          prob = T;
        }
        wavePts.push([x, 1.55 + psi * 0.52, 0]);
        probCurve.push([x, prob]);
      }

      const barH = (v0Ev / 10) * 2.8;
      const bodies: SceneBody3D[] = [
        { id: 'tun-base', kind: 'box', position: [0, 0.08, 0], scale: [8.8, 0.16, 2.8], material: 'bakeliteDark', layer: 'apparatus' },
        // STM metallic sample & tungsten probe electrodes flanking the vacuum/potential barrier!
        { id: 'tun-elec-l', kind: 'box', position: [-barHalf - 1.55, 0.65, 0], scale: [2.7, 0.98, 1.8], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'tun-elec-r', kind: 'box', position: [barHalf + 1.55, 0.65, 0], scale: [2.7, 0.98, 1.8], material: 'brushedCopper', layer: 'apparatus' },
        { id: 'tun-tip-l', kind: 'cone', position: [-barHalf - 0.18, 1.55, 0], rotation: [0, 0, -Math.PI / 2], scale: [0.22, 0.36, 0.22], material: 'brass', layer: 'apparatus' },
        { id: 'tun-tip-r', kind: 'cone', position: [barHalf + 0.18, 1.55, 0], rotation: [0, 0, Math.PI / 2], scale: [0.22, 0.36, 0.22], material: 'brass', layer: 'apparatus' },
        ...buildBananaPost('tun-bp-l', -barHalf - 2.3, 0.16, 1.05, 'neg'),
        ...buildBananaPost('tun-bp-r', barHalf + 2.3, 0.16, 1.05, 'pos'),
        // Translucent potential barrier block (height proportional to V0, width proportional to widthNm)
        { id: 'tun-barrier', kind: 'box', position: [0, 0.16 + barH * 0.5, 0], scale: [barHalf * 2, barH, 1.8], material: 'translucent:lorentz', layer: 'housing' },
        { id: 'tun-bar-top', kind: 'box', position: [0, 0.16 + barH, 0], scale: [barHalf * 2 + 0.04, 0.05, 1.84], material: 'enamelRed', layer: 'measuring' },
        // Energy level reference bar E across full stage
        { id: 'tun-e-bar', kind: 'box', position: [0, 0.16 + (eEv / 10) * 2.8, -0.95], scale: [8.0, 0.045, 0.045], material: 'glow:electric', layer: 'measuring' },
        // Animated incident & transmitted quantum probability packets
        { id: 'tun-pkt-in', kind: 'sphere', position: [-3.6 + ((t * 1.1) % 1) * (3.6 - barHalf), 1.55, 0.2], scale: [0.12, 0.12, 0.12], material: 'glow:electron', layer: 'micro' },
        { id: 'tun-pkt-out', kind: 'sphere', position: [barHalf + ((t * 1.1) % 1) * (3.6 - barHalf), 1.55, 0.2], scale: [0.06 + Math.sqrt(T) * 0.09, 0.06 + Math.sqrt(T) * 0.09, 0.06 + Math.sqrt(T) * 0.09], material: 'glow:forceEl', layer: 'micro' },
      ];

      return {
        experimentId: 'q-tunnel',
        time: t,
        bodies,
        vectors: [],
        trails: [{ id: 'tun-psi', points: wavePts, accent: 'electric', layer: 'trajectory' }],
        annotations: [
          { id: 'ann-tun-bar', position: [0, 0.35 + (v0Ev / 10) * 2.8, 0], title: `Potentialbarriere ($V_0 = ${v0Ev.toFixed(1).replace('.', ',')}\\,\\text{eV}$)`, detail: eEv < v0Ev ? 'Klassisch verboten ($E < V_0$): $\\psi(x)$ klingt exponentiell ab ($\\propto e^{-\\kappa x}$), wird aber nicht null!' : 'Über der Barriere ($E > V_0$): Teilreflexion & Resonanztransmission.' },
          { id: 'ann-tun-tr', position: [2.5, 2.35, 0], title: `Getunnelte Welle ($T = ${(T * 100).toFixed(2).replace('.', ',')}\\,\\%$)`, detail: 'Schon eine minimale Änderung der Breite $a$ verändert $T$ exponentiell (Prinzip des Rastertunnelmikroskops!).' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0, 2.6, 7.6], target: [0, 1.4, 0] },
          { id: 'barrier', label: 'Barriere', position: [0.4, 2.0, 4.2], target: [0, 1.4, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Ort', yAxis: '+y: Wellenfunktion ψ / Energie', zAxis: '+z: Tiefe' },
        view2D: {
          kind: 'quantumWave',
          title: '2D-Quanten-Potentialbarriere: Exponentielles Abklingen e^(−κx) & Transmission T',
          variant: 'tunnel',
          tunnel: {
            energyEv: eEv,
            barrierEv: v0Ev,
            widthNm,
            transmission: T,
            phase: t * 4.5,
          },
        },
        plot: {
          title: 'Aufenthaltswahrscheinlichkeit |ψ(x)|² an der Potentialbarriere',
          xLabel: 'Ort x [rel.]',
          yLabel: '|ψ(x)|²',
          xMin: -4.0,
          xMax: 4.0,
          yMin: 0,
          yMax: 4.2,
          series: [{ id: 'prob', label: '|ψ(x)|²', accent: 'electric', points: probCurve }],
        },
        readouts: [
          { label: 'Transmission $T$', value: (T * 100).toFixed(2).replace('.', ','), unit: '%', accent: 'electric' },
          { label: 'Reflexion $R$', value: (R * 100).toFixed(2).replace('.', ','), unit: '%', accent: 'lorentz' },
          { label: 'Abklingrate $\\kappa$', value: kappaInvNm.toFixed(1).replace('.', ','), unit: 'nm⁻¹', accent: 'magnetic' },
          { label: 'Energie $E / V_0$', value: (eEv / Math.max(0.1, v0Ev)).toFixed(2).replace('.', ','), unit: '', accent: 'motion' },
        ],
        causalStepIndex: eEv < v0Ev ? 2 : 1,
        statusText: eEv < v0Ev
          ? `Klassisch unmöglich ($E = ${eEv.toFixed(1).replace('.', ',')}\\,\\text{eV} < V_0 = ${v0Ev.toFixed(1).replace('.', ',')}\\,\\text{eV}$), aber quantenmechanisch tunneln ${(T * 100).toFixed(2).replace('.', ',')} % der Elektronen!`
          : `Oberhalb der Barriere ($E > V_0$): Transmission $T = ${(T * 100).toFixed(1).replace('.', ',')}\\,\\%$ (Quanten-Teilreflexion).`,
        metrics: { T, R, kappaInvNm, eEv, v0Ev },
      };
    },
  };
}

/** 3.6 Stern-Gerlach-Versuch (Richtungsquantelung des Spins ±½ħ vs. klassische Erwartung!) */
export function createSternGerlachRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const model = str(params, 'spinModel', 'quantum'); // 'quantum' | 'classical'
      const gradTpm = num(params, 'bGrad', 350); // T/m inhomogeneous gradient
      // Strictly linear in ∂B/∂z with zero offset so doubling gradient doubles splitting!
      const spreadY = Math.min(1.22, (gradTpm / 550) * 1.22);

      const bodies: SceneBody3D[] = [
        { id: 'sg-base', kind: 'box', position: [0, 0.08, 0], scale: [8.4, 0.16, 2.8], material: 'bakeliteDark', layer: 'apparatus' },
        // Silver oven mounted solidly on pedestal at far left
        { id: 'sg-oven-ped', kind: 'box', position: [-3.5, 0.62, 0], scale: [0.58, 0.92, 0.62], material: 'darkSteel', layer: 'apparatus' },
        { id: 'sg-oven', kind: 'box', position: [-3.5, 1.5, 0], scale: [0.85, 0.9, 0.9], material: 'tungstenHot', layer: 'apparatus' },
        // Collimator slit rotated around Z so aperture bore faces +X beam cleanly, mounted on lab stand!
        ...buildLabStand('sg-slit-st', -2.35, 0, 0.85, 0.26),
        { id: 'sg-slit', kind: 'apertureDisk', position: [-2.35, 1.5, 0], rotation: [0, 0, Math.PI / 2], scale: [0.7, 0.1, 0.7], material: 'brushedAlu', geo: { innerRadius: 0.14 }, layer: 'apparatus' },
        // Inhomogeneous wedge-and-groove magnet poles joined by a solid rear C-yoke frame seated on sg-base!
        { id: 'sg-yoke-bot', kind: 'box', position: [-0.2, 0.32, 0], scale: [2.2, 0.32, 1.3], material: 'ironCore', layer: 'apparatus' },
        { id: 'sg-yoke-back', kind: 'box', position: [-0.2, 1.48, -0.95], scale: [2.2, 2.48, 0.32], material: 'ironCore', layer: 'apparatus' },
        { id: 'sg-yoke-top', kind: 'box', position: [-0.2, 2.66, -0.45], scale: [2.2, 0.24, 1.32], material: 'ironCore', layer: 'apparatus' },
        { id: 'sg-pole-n', kind: 'cone', position: [-0.2, 2.15, 0], rotation: [Math.PI, 0, 0], scale: [0.72, 0.82, 0.72], material: 'enamelRed', layer: 'apparatus' },
        { id: 'sg-pole-s', kind: 'box', position: [-0.2, 0.72, 0], scale: [2.2, 0.5, 1.3], material: 'enamelBlue', layer: 'apparatus' },
        // Detector glass plate mounted on bench base at right
        { id: 'sg-scr-base', kind: 'box', position: [3.4, 0.24, 0], scale: [0.42, 0.16, 1.9], material: 'darkSteel', layer: 'apparatus' },
        { id: 'sg-screen', kind: 'box', position: [3.4, 1.5, 0], scale: [0.1, 2.5, 1.8], material: 'ceramicWhite', layer: 'measuring' },
      ];

      const trails: Trail3D[] = [
        { id: 'sg-in', points: [[-3.1, 1.5, 0], [-1.3, 1.5, 0]], accent: 'neutral', layer: 'trajectory' },
      ];

      if (model === 'quantum') {
        const upPts: Vec3[] = [];
        const dnPts: Vec3[] = [];
        for (let i = 0; i <= 20; i++) {
          const u = i / 20;
          const x = -1.3 + u * 4.65;
          const bend = u < 0.5 ? (u * 2) * (u * 2) * 0.35 : 0.35 + (u - 0.5) * 1.3;
          upPts.push([x, 1.5 + bend * spreadY, 0]);
          dnPts.push([x, 1.5 - bend * spreadY, 0]);
        }
        trails.push(
          { id: 'sg-up', points: upPts, accent: 'electric', layer: 'trajectory' },
          { id: 'sg-dn', points: dnPts, accent: 'magnetic', layer: 'trajectory' }
        );
        // Two sharp discrete silver deposit spots on plate
        bodies.push(
          { id: 'sg-spot-up', kind: 'disc', position: [3.34, 1.5 + spreadY, 0], rotation: [0, -Math.PI / 2, 0], scale: [0.16, 0.16, 1], material: 'glow:electric', layer: 'measuring' },
          { id: 'sg-spot-dn', kind: 'disc', position: [3.34, 1.5 - spreadY, 0], rotation: [0, -Math.PI / 2, 0], scale: [0.16, 0.16, 1], material: 'glow:magnetic', layer: 'measuring' }
        );
        // Flying silver atoms quantized onto upper/lower branch
        for (let k = 0; k < 6; k++) {
          const u = (t * 0.7 + k / 6) % 1;
          const pts = k % 2 === 0 ? upPts : dnPts;
          const idx = Math.min(pts.length - 1, Math.floor(u * pts.length));
          bodies.push({
            id: `sg-ag-${k}`,
            kind: 'sphere',
            position: pts[idx],
            scale: [0.09, 0.09, 0.09],
            material: k % 2 === 0 ? 'glow:electric' : 'glow:magnetic',
            layer: 'apparatus',
          });
        }
      } else {
        // Classical prediction: continuous fan of all dipole orientations cos θ ∈ [-1, +1]
        for (let b = -3; b <= 3; b++) {
          const f = b / 3;
          trails.push({
            id: `sg-cl-${b}`,
            points: [[-1.3, 1.5, 0], [0.9, 1.5 + f * spreadY * 0.35, 0], [3.34, 1.5 + f * spreadY, 0]],
            accent: 'neutral',
            layer: 'trajectory',
          });
        }
        bodies.push({
          id: 'sg-smear',
          kind: 'box',
          position: [3.34, 1.5, 0],
          scale: [0.04, spreadY * 2.05, 0.24],
          material: 'glow:lorentz',
          layer: 'measuring',
        });
      }

      // Detector intensity profile I(z)
      const prof: Array<[number, number]> = [];
      for (let z = -1.4; z <= 1.4; z += 0.05) {
        const val =
          model === 'quantum'
            ? Math.exp(-Math.pow((z - spreadY) / 0.12, 2)) + Math.exp(-Math.pow((z + spreadY) / 0.12, 2))
            : Math.abs(z) <= spreadY
              ? 0.55
              : 0.02;
        prof.push([z * 10, val]);
      }

      return {
        experimentId: 'q-stern-gerlach',
        time: t,
        bodies,
        vectors: [
          {
            id: 'sg-fz-up',
            origin: [-0.2, 1.65, 0.4],
            dir: [0, 1, 0],
            length: 0.55,
            accent: 'electric',
            label: model === 'quantum' ? '\\vec{F}_z (+\\tfrac{1}{2}\\hbar)' : '\\vec{F}_{z,\\max} (+\\mu)',
            layer: 'forceVectors',
            formula: 'F_z = \\mu_z \\cdot \\frac{\\partial B_z}{\\partial z}',
            magnitudeText: `∂B/∂z = ${gradTpm.toFixed(0)} T/m`,
            description: 'Im inhomogenen Magnetfeld wirkt eine Kraft auf das magnetische Moment der neutralen Silberatome.',
          },
          {
            id: 'sg-fz-dn',
            origin: [-0.2, 1.35, 0.4],
            dir: [0, -1, 0],
            length: 0.55,
            accent: 'magnetic',
            label: model === 'quantum' ? '\\vec{F}_z (-\\tfrac{1}{2}\\hbar)' : '\\vec{F}_{z,\\min} (-\\mu)',
            layer: 'forceVectors',
            formula: model === 'quantum' ? 'S_z = \\pm \\frac{1}{2}\\hbar' : '\\mu_z = \\mu \\cos\\theta \\in [-\\mu, +\\mu]',
            description:
              model === 'quantum'
                ? 'Nur zwei diskrete Spin-Einstellungen (Up / Down) treten auf — kein kontinuierlicher Streifen!'
                : 'Klassisch wären alle Zwischenwinkel cos θ ∈ [−1, +1] möglich → kontinuierliches Band.',
          },
        ],
        trails,
        annotations: [
          { id: 'ann-sg-mag', position: [-0.2, 2.8, 0], title: 'Inhomogener Keil-Magnet', detail: 'Nur ein Feldgradient $\\frac{\\partial B_z}{\\partial z} \\neq 0$ übt eine Nettokraft auf neutrale magnetische Dipole aus.' },
          { id: 'ann-sg-scr', position: [3.4, 2.9, 0], title: model === 'quantum' ? '2 diskrete Flecken (Quantenspin)' : 'Klassische Erwartung (Streifen)', detail: 'Stern & Gerlach (1922) beobachteten zwei scharfe Lippen — direkter Beweis der Richtungsquantelung.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.4, 2.6, 7.6], target: [0, 1.5, 0] },
          { id: 'screen', label: 'Detektor', position: [5.4, 1.9, 2.2], target: [3.4, 1.5, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Atomstrahl', yAxis: '+y: Feldgradient ∂Bz/∂z', zAxis: '+z: Tiefe' },
        plot: {
          title: 'Silber-Verteilung auf dem Detektorschirm',
          xLabel: 'Ablenkung z [mm]',
          yLabel: 'Häufigkeit [rel.]',
          xMin: -14,
          xMax: 14,
          yMin: 0,
          yMax: 1.2,
          series: [{ id: 'sg', label: model === 'quantum' ? 'Quantenspin (±½ħ)' : 'Klassisch (stetig)', accent: model === 'quantum' ? 'electric' : 'lorentz', points: prof }],
        },
        statusBadge: model === 'quantum'
          ? { label: 'Richtungsquantelung (2 Flecken)', detail: 'S_z = ±½ ħ', tone: 'ok' }
          : { label: 'Klassische Erwartung (Streifen)', detail: 'Widerlegt durch Stern-Gerlach 1922', tone: 'warn' },
        readouts: [
          { label: 'Modell', value: model === 'quantum' ? 'Quantenspin' : 'Klassisch', unit: '', accent: 'electric' },
          { label: 'Spin $S_z$', value: model === 'quantum' ? '±½ ħ' : 'beliebig', unit: '', accent: 'magnetic' },
          { label: 'Aufspaltung $\\Delta z$', value: (spreadY * 20).toFixed(1).replace('.', ','), unit: 'mm', accent: 'lorentz' },
          { label: 'Gradient', value: gradTpm.toFixed(0), unit: 'T/m', accent: 'neutral' },
        ],
        causalStepIndex: model === 'quantum' ? 2 : 0,
        statusText: model === 'quantum'
          ? 'Quantenmechanik: Der Atomstrahl spaltet sich sauber in exakt 2 Teilstrahlen ($S_z = \\pm\\frac{1}{2}\\hbar$) auf.'
          : 'Klassische Physik würde eine kontinuierliche Verschmierung aller Dipolwinkel zwischen $-\\mu$ und $+\\mu$ vorhersagen.',
        metrics: { spreadMm: spreadY * 20, gradTpm, isQuantum: model === 'quantum' ? 1 : 0 },
      };
    },
  };
}

/** 4.1b Rutherfordscher Streuversuch (Exakte hyperbolische Coulomb-Streuung α an Goldkern Z = 79!) */
export function createRutherfordRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const eMeV = num(params, 'alphaMeV', 5.5); // MeV
      const bFm = num(params, 'impactFm', 35); // femtometers (10^-15 m)
      const zTarget = num(params, 'targetZ', 79); // Au = 79, Ag = 47, Al = 13

      const E = eMeV * 1e6 * CONST.e;
      // Closest head-on approach distance d0 = Z_alpha * Z * e^2 / (4 pi eps0 E)
      const d0M = (2 * zTarget * CONST.e * CONST.e) / (4 * Math.PI * CONST.epsilon0 * E);
      const d0Fm = d0M * 1e15;
      // Exact Rutherford scattering angle: cot(theta / 2) = 2 * b / d0 => theta = 2 * atan(d0 / (2 * b))
      const thetaRad = 2 * Math.atan2(d0Fm, Math.max(0.5, 2 * bFm));
      const thetaDeg = (thetaRad * 180) / Math.PI;
      const rMinFm = 0.5 * d0Fm + Math.sqrt(0.25 * d0Fm * d0Fm + bFm * bFm);

      // Exact REPULSIVE Coulomb hyperbolic orbit in x-z plane: r(ψ) = (2 b² / d₀) / (ε cos ψ − 1), |ψ| < arccos(1/ε)!
      // Incoming along +x from -x (ang → π at z = +bVis), repelled outward around focus (0,0) toward detector at ang = θ!
      const scaleFm = 26;
      const bVis = Math.max(0.08, bFm / scaleFm);
      const d0Vis = Math.max(0.04, d0Fm / scaleFm);
      const ecc = Math.sqrt(1 + Math.pow((2 * bVis) / d0Vis, 2));
      const psiAsymp = Math.acos(Math.min(0.9999, 1 / ecc));
      const psiMax = Math.max(0.08, psiAsymp - 0.1);
      const axisAngle = (Math.PI + thetaRad) * 0.5; // bisector pointing toward vertex on +z side!
      const pLatus = (2 * bVis * bVis) / d0Vis;

      const mainPts: Vec3[] = [];
      for (let i = 0; i <= 56; i++) {
        // Sweep psi from +psiMax (incoming from -x) -> 0 (closest approach r_min) -> -psiMax (outgoing toward θ!)
        const psi = psiMax - (i / 56) * (2 * psiMax);
        const denom = Math.max(0.04, ecc * Math.cos(psi) - 1);
        const rOrb = pLatus / denom;
        const rClamp = Math.min(3.9, rOrb);
        const ang = axisAngle + psi;
        mainPts.push([rClamp * Math.cos(ang), 1.4, rClamp * Math.sin(ang)]);
      }

      const detX = Math.cos(thetaRad) * 3.35;
      const detZ = Math.sin(thetaRad) * 3.35;
      const bodies: SceneBody3D[] = [
        // Geiger-Marsden circular vacuum scattering chamber base + graduated 360° brass goniometer ring
        { id: 'ru-base', kind: 'cylinder', position: [0, 0.1, 0], scale: [4.25, 0.2, 4.25], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'ru-gonio', kind: 'torus', position: [0, 0.24, 0], rotation: [Math.PI / 2, 0, 0], scale: [3.65, 3.65, 0.06], material: 'brass', layer: 'measuring' },
        // Auto-fading cylindrical glass vacuum bell chamber
        {
          id: 'ru-vac-dome',
          kind: 'hollowCylinder',
          position: [0, 1.45, 0],
          scale: [3.85, 2.3, 3.85],
          material: 'labGlass',
          geo: { innerRadius: 0.96 },
          layer: 'housing',
          autoFade: { focusPoint: [0, 1.4, 0], nearDist: 2.2, farDist: 6.0, minOpacity: 0.09 },
        },
        { id: 'ru-vac-rim', kind: 'torus', position: [0, 2.6, 0], rotation: [Math.PI / 2, 0, 0], scale: [3.85, 3.85, 0.08], material: 'labGlassRim', layer: 'housing' },
        // Lead-shielded alpha-source collimator block solidly mounted on pedestal at far left
        { id: 'ru-lead-ped', kind: 'box', position: [-3.55, 0.58, 0], scale: [0.56, 0.78, 0.56], material: 'ironCore', layer: 'apparatus' },
        { id: 'ru-lead-box', kind: 'box', position: [-3.55, 1.4, 0], scale: [0.85, 0.85, 0.85], material: 'darkSteel', layer: 'apparatus' },
        { id: 'ru-collimator', kind: 'cylinder', position: [-2.9, 1.4, 0], rotation: [0, 0, Math.PI / 2], scale: [0.12, 0.65, 0.12], material: 'brass', layer: 'apparatus' },
        // Ultra-thin gold foil target frame & dense gold nucleus at center
        { id: 'ru-foil-post', kind: 'cylinder', position: [0, 0.72, 0], scale: [0.06, 1.05, 0.06], material: 'brass', layer: 'apparatus' },
        { id: 'ru-foil-frame', kind: 'torus', position: [0, 1.4, 0], rotation: [0, Math.PI / 2, 0], scale: [0.85, 0.85, 0.04], material: 'brass', layer: 'apparatus' },
        { id: 'ru-nucleus', kind: 'sphere', position: [0, 1.4, 0], scale: [0.22, 0.22, 0.22], material: 'glow:lorentz', layer: 'apparatus' },
        { id: 'ru-cloud', kind: 'sphere', position: [0, 1.4, 0], scale: [1.5, 1.5, 1.5], material: 'translucent:electric', layer: 'housing' },
        // Rotatable ZnS scintillation microscope detector positioned at exact scattering angle θ!
        { id: 'ru-det-arm', kind: 'box', position: [detX * 0.5, 0.36, detZ * 0.5], rotation: [0, -thetaRad, 0], scale: [3.35, 0.08, 0.16], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'ru-det-post', kind: 'cylinder', position: [detX, 0.85, detZ], scale: [0.07, 0.98, 0.07], material: 'brass', layer: 'apparatus' },
        { id: 'ru-det-scope', kind: 'cylinder', position: [detX, 1.4, detZ], rotation: [0, -thetaRad, Math.PI / 2], scale: [0.18, 0.68, 0.18], material: 'brushedCopper', layer: 'measuring' },
        { id: 'ru-det-zns', kind: 'disc', position: [detX * 0.88, 1.4, detZ * 0.88], rotation: [0, -thetaRad + Math.PI / 2, 0], scale: [0.14, 0.14, 1], material: 'phosphorGlowCore', layer: 'measuring' },
      ];
      for (let d = 0; d < 12; d++) {
        const a = (d / 12) * Math.PI * 2;
        bodies.push({
          id: `ru-deg-${d}`,
          kind: 'box',
          position: [Math.cos(a) * 3.65, 0.28, Math.sin(a) * 3.65],
          rotation: [0, -a, 0],
          scale: [0.16, 0.03, 0.04],
          material: d === 0 ? 'enamelRed' : 'brass',
          layer: 'measuring',
        });
      }

      // Moving alpha particle along exact hyperbola
      const pIdx = Math.min(mainPts.length - 1, Math.floor(((t * 0.65) % 1) * mainPts.length));
      const aPos = mainPts[pIdx];
      bodies.push({
        id: 'ru-alpha',
        kind: 'sphere',
        position: aPos,
        scale: [0.12, 0.12, 0.12],
        material: 'glow:electric',
        layer: 'apparatus',
      });

      // Background ensemble showing that almost all alpha particles pass straight through!
      const trails: Trail3D[] = [{ id: 'ru-main', points: mainPts, accent: 'electric', layer: 'trajectory' }];
      for (const bOff of [-2.4, -1.6, 1.6, 2.4]) {
        const thOff = 2 * Math.atan2(d0Vis, 2 * Math.abs(bOff)) * Math.sign(bOff);
        trails.push({
          id: `ru-bg-${bOff}`,
          points: [
            [-3.8, 1.4, bOff],
            [0, 1.4, bOff],
            [3.8 * Math.cos(thOff), 1.4, bOff + 3.8 * Math.sin(thOff)],
          ],
          accent: 'neutral',
          layer: 'measuring',
        });
      }

      // Differential scattering cross-section ~ 1 / sin^4(theta/2) (log-capped)
      const crossCurve: Array<[number, number]> = [];
      for (let deg = 15; deg <= 180; deg += 5) {
        const s = Math.sin(((deg * Math.PI) / 180) * 0.5);
        crossCurve.push([deg, Math.min(100, 0.5 / Math.pow(s, 4))]);
      }

      const rNow = Math.max(0.25, Math.hypot(aPos[0], aPos[2]));
      const vectors: Vector3D[] = [
        {
          id: 'ru-fc',
          origin: aPos,
          dir: [aPos[0] / rNow, 0, aPos[2] / rNow],
          length: Math.min(1.2, 0.45 / (rNow * rNow + 0.15)),
          accent: 'lorentz',
          label: '\\vec{F}_{\\text{C}}',
          layer: 'forceVectors',
          formula: 'F_{\\text{C}} = \\frac{1}{4\\pi\\varepsilon_0} \\frac{2 Z e^2}{r^2}',
          description: 'Abstoßende Coulomb-Kraft zwischen α-Teilchen (+2e) und positivem Goldkern (+Ze).',
        },
      ];

      return {
        experimentId: 'nuc-rutherford',
        time: t,
        bodies,
        vectors,
        trails,
        annotations: [
          { id: 'ann-ru-nuc', position: [0, 1.95, 0], title: `Atomkern ($Z = ${zTarget}$)`, detail: `Minimalabstand bei zentralem Stoß: $d_0 = ${d0Fm.toFixed(1).replace('.', ',')}\\,\\text{fm}$.` },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Draufsicht', position: [0, 6.8, 2.2], target: [0, 1.4, 0] },
          { id: 'side', label: 'Schräg', position: [0.4, 3.8, 6.4], target: [0, 1.4, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Strahlrichtung', yAxis: '+y: Vertikal', zAxis: '+z: Stoßparameter b' },
        view2D: {
          kind: 'beamCrossSection',
          title: '2D-Rutherford-Streuquerschnitt (Hyperbel-Schar & Rückstreuung)',
          variant: 'rutherford',
          rutherford: {
            impactFm: bFm,
            thetaDeg,
            alphaMeV: eMeV,
            targetZ: zTarget,
            rMinFm,
          },
        },
        plot: {
          title: 'Rutherford-Streuverteilung N(θ) ∝ 1 / sin⁴(θ/2)',
          xLabel: 'Streuwinkel θ [°]',
          yLabel: 'Treffer N(θ) [rel.]',
          xMin: 15,
          xMax: 180,
          yMin: 0,
          yMax: 105,
          cursorX: Math.max(15, thetaDeg),
          series: [{ id: 'ruth', label: '1 / sin⁴(θ/2)', accent: 'lorentz', points: crossCurve }],
        },
        readouts: [
          { label: 'Streuwinkel $\\theta$', value: thetaDeg.toFixed(1).replace('.', ','), unit: '°', accent: 'electric' },
          { label: 'Minimalabstand $r_{\\min}$', value: rMinFm.toFixed(1).replace('.', ','), unit: 'fm', accent: 'lorentz' },
          { label: 'Stoßparameter $b$', value: bFm.toFixed(0), unit: 'fm', accent: 'magnetic' },
          { label: 'Kernladung $Z$', value: `${zTarget}`, unit: 'e', accent: 'neutral' },
        ],
        causalStepIndex: thetaDeg > 90 ? 2 : 1,
        statusText: `Stoßparameter $b = ${bFm.toFixed(0)}\\,\\text{fm}$ → Streuwinkel $\\theta = ${thetaDeg.toFixed(1).replace('.', ',')}^\\circ$ ($r_{\\min} = ${rMinFm.toFixed(1).replace('.', ',')}\\,\\text{fm}$). Nur winzige Kerne ermöglichen Rückstreuung!`,
        metrics: { thetaDeg, rMinFm, d0Fm },
      };
    },
  };
}

/** 4.5 Stimulierte Emission & Laser-Resonator (Besetzungsinversion N₂ > N₁ & kohärente Photonenlawine!) */
export function createLaserRuntime(): ExperimentRuntime {
  let t = 0;
  let n2 = 0.15; // fraction in metastable upper laser level
  let photons = 0.05;
  let histP: Array<[number, number]> = [];

  const stepLaserState = (dtStep: number, pump: number) => {
    const n1 = 1 - n2;
    const inversion = n2 - n1;
    const gain = Math.max(0, inversion) * 6.2;
    const loss = 1.1;
    const dn2 = pump * n1 - 0.55 * n2 - gain * photons * 0.15;
    const dPh = (gain - loss) * photons + 0.04 * n2;
    n2 = Math.max(0.02, Math.min(0.95, n2 + dn2 * dtStep));
    photons = Math.max(0.01, Math.min(3.5, photons + dPh * dtStep));
  };

  return {
    reset(params) {
      t = 0;
      const pump = num(params, 'pumpRate', 0.72);
      n2 = 0.15;
      photons = 0.05;
      // Pre-equilibrate laser presets that start above inversion threshold so active presets fire immediately!
      if (pump >= 0.78) {
        for (let i = 0; i < 120; i++) {
          stepLaserState(0.05, pump);
        }
      }
      histP = [[0, photons]];
    },
    step(dt, params) {
      const pump = num(params, 'pumpRate', 0.72); // 0..1.5
      stepLaserState(dt, pump);
      t += dt;
      histP.push([t, photons]);
      if (histP.length > 220) histP.shift();
    },
    snapshot(params): ExperimentSnapshot {
      const pump = num(params, 'pumpRate', 0.72);
      const lambdaNm = num(params, 'laserNm', 633); // He-Ne 633 nm default
      const n1 = 1 - n2;
      const inverted = n2 > n1;
      const lasing = inverted && photons > 0.25;

      const bodies: SceneBody3D[] = [
        { id: 'las-bench', kind: 'box', position: [0, 0.08, 0], scale: [8.4, 0.16, 2.4], material: 'bakeliteDark', layer: 'apparatus' },
        // Optical bench rail mounts grounding every mirror, laser tube & target flush on las-bench!
        ...buildLabStand('las-st-m1', -3.1, 0, 0.72, 0.24),
        ...buildLabStand('las-st-t1', -1.8, 0, 1.0, 0.24),
        ...buildLabStand('las-st-t2', 0.6, 0, 1.0, 0.24),
        ...buildLabStand('las-st-m2', 1.9, 0, 0.72, 0.24),
        ...buildLabStand('las-st-tg', 3.7, 0, 0.72, 0.24),
        // 100% rear mirror (left) & 95% output coupler (right)
        { id: 'las-m1', kind: 'box', position: [-3.1, 1.45, 0], scale: [0.14, 1.5, 1.5], material: 'enamelSilver', layer: 'apparatus' },
        { id: 'las-m2', kind: 'box', position: [1.9, 1.45, 0], scale: [0.1, 1.5, 1.5], material: 'labGlass', layer: 'housing' },
        // Active laser medium crystal/tube
        { id: 'las-tube', kind: 'hollowCylinder', position: [-0.6, 1.45, 0], rotation: [0, 0, Math.PI / 2], scale: [0.46, 3.8, 0.46], material: 'labGlass', geo: { innerRadius: 0.88 }, layer: 'housing' },
        // Output target screen
        { id: 'las-target', kind: 'box', position: [3.7, 1.45, 0], scale: [0.12, 1.5, 1.5], material: 'ceramicWhite', layer: 'measuring' },
      ];

      // 12 active atoms inside medium colored by level (excited = glowing, ground = dark steel)
      const excitedCount = Math.round(n2 * 12);
      for (let i = 0; i < 12; i++) {
        const ax = -2.1 + (i % 6) * 0.6;
        const ay = 1.25 + Math.floor(i / 6) * 0.4;
        const az = ((i % 3) - 1) * 0.16;
        bodies.push({
          id: `las-atom-${i}`,
          kind: 'sphere',
          position: [ax, ay, az],
          scale: [0.09, 0.09, 0.09],
          material: i < excitedCount ? 'glow:electric' : 'darkSteel',
          layer: 'micro',
        });
      }

      // Coherent stimulated photons bouncing inside cavity + output laser beam
      const trails: Trail3D[] = [];
      if (lasing) {
        trails.push({
          id: 'las-beam',
          points: [
            [-3.02, 1.45, 0],
            [3.64, 1.45, 0],
          ],
          accent: 'lorentz',
          spectralNm: lambdaNm,
          layer: 'trajectory',
        });
        bodies.push({
          id: 'las-spot',
          kind: 'disc',
          position: [3.63, 1.45, 0],
          rotation: [0, -Math.PI / 2, 0],
          scale: [0.14, 0.14, 1],
          material: 'glow:lorentz',
          spectralNm: lambdaNm,
          layer: 'measuring',
        });
      }

      const nPhVis = Math.min(8, Math.max(1, Math.round(photons * 4)));
      for (let k = 0; k < nPhVis; k++) {
        const phase = (t * 2.2 + k / nPhVis) % 2;
        const xPh = phase <= 1 ? -2.95 + phase * 4.75 : 1.8 - (phase - 1) * 4.75;
        bodies.push({
          id: `las-ph-${k}`,
          kind: 'sphere',
          position: [xPh, 1.45 + (lasing ? 0 : Math.sin(k * 2.1) * 0.25), 0],
          scale: [0.075, 0.075, 0.075],
          material: 'glow:lorentz',
          spectralNm: lambdaNm,
          layer: 'apparatus',
        });
      }

      return {
        experimentId: 'nuc-laser',
        time: t,
        bodies,
        vectors: [],
        trails,
        annotations: [
          { id: 'ann-las-cav', position: [-0.6, 2.25, 0], title: inverted ? 'Besetzungsinversion ($N_2 > N_1$)' : 'Unter Schwelle ($N_2 < N_1$)', detail: inverted ? 'Jedes Photon löst ein phasengleiches Zwillingsphoton aus (stimulierte Emission)!' : 'Erhöhe die Pumprate, bis mehr Atome im metastabilen Zustand $E_2$ als im Grundzustand sind.' },
          { id: 'ann-las-m2', position: [1.9, 2.35, 0], title: 'Auskoppelspiegel (95 %)', detail: '95 % verstärken die Lawine im Resonator, 5 % treten als kohärenter Laserstrahl aus.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.4, 2.7, 7.2], target: [0.2, 1.4, 0] },
          { id: 'cavity', label: 'Resonator', position: [-0.6, 2.1, 3.6], target: [-0.6, 1.45, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Resonatorachse', yAxis: '+y: Höhe', zAxis: '+z: Tiefe' },
        plot: {
          title: 'Photonenzahl im Laser-Resonator (Schwelle bei N₂ > N₁)',
          xLabel: 'Zeit t [s]',
          yLabel: 'Strahlungsleistung [rel.]',
          xMin: histP[0]?.[0] ?? 0,
          xMax: Math.max(6, t),
          yMin: 0,
          yMax: 3.6,
          series: [{ id: 'ph', label: 'Kohärente Photonen', accent: 'lorentz', points: histP }],
        },
        statusBadge: lasing
          ? { label: 'LASER AKTIV (Kohärenz)', detail: `N₂ = ${Math.round(n2 * 100)} % > N₁`, tone: 'ok' }
          : inverted
            ? { label: 'Inversion · unter Laserschwelle', detail: `N₂ = ${Math.round(n2 * 100)} % (Verstärkung < Verluste)`, tone: 'warn' }
            : { label: 'Spontane Emission', detail: `Keine Inversion (N₂ = ${Math.round(n2 * 100)} %)`, tone: 'neutral' },
        readouts: [
          { label: 'Besetzung $N_2$', value: `${Math.round(n2 * 100)}`, unit: '%', accent: inverted ? 'electric' : 'neutral' },
          { label: 'Inversion $N_2 - N_1$', value: `${Math.round((n2 - n1) * 100)}`, unit: '%', accent: inverted ? 'motion' : 'lorentz' },
          { label: 'Laser-Status', value: lasing ? 'AKTIV' : inverted ? 'Inversion (Schwelle)' : 'Spontan', unit: '', accent: lasing ? 'lorentz' : inverted ? 'electric' : 'neutral' },
          { label: 'Wellenlänge $\\lambda$', value: `${lambdaNm}`, unit: 'nm', accent: 'magnetic' },
        ],
        causalStepIndex: lasing ? 2 : inverted ? 1 : 0,
        statusText: lasing
          ? `Besetzungsinversion über der Schwelle ($N_2 = ${Math.round(n2 * 100)}\\,\\% > N_1$) — stimulierte Emission erzeugt einen kohärenten Laserstrahl ($\\lambda = ${lambdaNm}\\,\\text{nm}$)!`
          : inverted
            ? `Besetzungsinversion erreicht ($N_2 = ${Math.round(n2 * 100)}\\,\\% > N_1$), aber die Verstärkung liegt noch unter den Resonatorverlusten — Pumprate leicht erhöhen!`
            : `Pumprate (${pump.toFixed(2).replace('.', ',')}) reicht noch nicht für Inversion ($N_2 = ${Math.round(n2 * 100)}\\,\\%$) — nur spontane Emission.`,
        metrics: { n2, inversion: n2 - n1, photons, lasing: lasing ? 1 : 0 },
      };
    },
  };
}
