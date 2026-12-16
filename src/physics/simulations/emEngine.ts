import { CONST } from '../constants';
import { stepCircuitMNA, type CircuitElement } from '../circuits/mnaSolver';
import { rk4Integrate } from '../integrators/rk4';
import {
  classicalVelocityFromVoltage,
  lorentzGammaFromVoltage,
  relativisticMomentumFromVoltage,
  relativisticVelocityFromVoltage,
} from '../relativity';
import { buildBananaPost, buildElectronGun, buildLabStand, buildPowerBase, buildWireLoopCarriers } from './apparatusParts';
import type {
  Annotation3D,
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

/** 1.1 Elektrisches Feld & Coulomb-Gesetz (Präzisions-Schiene, Medium ε_r, Grießkörner-Dipole & 2D-Äquipotential-Schnitt) */
export function createCoulombRuntime(): ExperimentRuntime {
  let t = 0;

  const mediumMap: Record<string, { er: number; label: string; mat?: SceneBody3D['material'] }> = {
    vacuum: { er: 1.0, label: 'Vakuum / Luft (ε_r = 1)' },
    oil: { er: 4.7, label: 'Rizinusöl (ε_r = 4,7)', mat: 'translucent:electric' },
    water: { er: 80.0, label: 'Dest. Wasser (ε_r = 80)', mat: 'translucent:magnetic' },
  };

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params) {
      const q1 = num(params, 'q1', 4); // nC
      const q2 = num(params, 'q2', -4); // nC
      const rDist = num(params, 'distance', 3.2); // cm & scaled 3D units
      const mediumKey = str(params, 'medium', 'vacuum');
      const med = mediumMap[mediumKey] ?? mediumMap.vacuum;

      const x1 = -rDist * 0.5;
      const x2 = rDist * 0.5;
      const yQ = 1.75;
      const rM = rDist * 0.01;
      const epsEff = CONST.epsilon0 * med.er;
      const forceN = (1 / (4 * Math.PI * epsEff)) * (Math.abs(q1 * 1e-9 * q2 * 1e-9) / (rM * rM));
      const eMid = Math.abs(((q1 - q2) * 1e-9) / (4 * Math.PI * epsEff * Math.pow(rM * 0.5, 2)));
      const attractive = q1 * q2 < 0;

      const bodies: SceneBody3D[] = [
        // Anodized precision optical bench rail flush at y = 0
        { id: 'coul-rail', kind: 'box', position: [0, 0.08, 0], scale: [7.2, 0.16, 0.92], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'coul-bar-f', kind: 'box', position: [0, 0.17, 0.34], scale: [7.0, 0.03, 0.08], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'coul-bar-b', kind: 'box', position: [0, 0.17, -0.34], scale: [7.0, 0.03, 0.08], material: 'brushedAlu', layer: 'apparatus' },
        // Sliding vernier carriages under both charge columns
        { id: 'coul-car-1', kind: 'box', position: [x1, 0.23, 0], scale: [0.62, 0.12, 0.88], material: 'darkSteel', layer: 'apparatus' },
        { id: 'coul-car-2', kind: 'box', position: [x2, 0.23, 0], scale: [0.62, 0.12, 0.88], material: 'darkSteel', layer: 'apparatus' },
        // Insulated support rods & ceramic HV insulators up to sphere underside
        { id: 'q1-rod', kind: 'cylinder', position: [x1, 0.78, 0], scale: [0.055, 0.98, 0.055], material: 'enamelSilver', layer: 'apparatus' },
        { id: 'q2-rod', kind: 'cylinder', position: [x2, 0.78, 0], scale: [0.055, 0.98, 0.055], material: 'enamelSilver', layer: 'apparatus' },
        { id: 'q1-iso', kind: 'cylinder', position: [x1, yQ - 0.39, 0], scale: [0.095, 0.22, 0.095], material: 'ceramicWhite', layer: 'apparatus' },
        { id: 'q2-iso', kind: 'cylinder', position: [x2, yQ - 0.39, 0], scale: [0.095, 0.22, 0.095], material: 'ceramicWhite', layer: 'apparatus' },
        { id: 'q1-collar', kind: 'torus', position: [x1, yQ - 0.28, 0], rotation: [Math.PI / 2, 0, 0], scale: [0.11, 0.11, 0.08], material: 'brass', layer: 'apparatus' },
        { id: 'q2-collar', kind: 'torus', position: [x2, yQ - 0.28, 0], rotation: [Math.PI / 2, 0, 0], scale: [0.11, 0.11, 0.08], material: 'brass', layer: 'apparatus' },
        // High-voltage brass/coated charge spheres
        { id: 'q1', kind: 'sphere', position: [x1, yQ, 0], scale: [0.3, 0.3, 0.3], material: q1 >= 0 ? 'glow:positive' : 'glow:electron', layer: 'apparatus' },
        { id: 'q2', kind: 'sphere', position: [x2, yQ, 0], scale: [0.3, 0.3, 0.3], material: q2 >= 0 ? 'glow:positive' : 'glow:electron', layer: 'apparatus' },
        // Banana high-voltage feed terminals on carriages
        ...buildBananaPost('coul-term-1', x1, 0.29, 0.32, q1 >= 0 ? 'pos' : 'neg'),
        ...buildBananaPost('coul-term-2', x2, 0.29, 0.32, q2 >= 0 ? 'pos' : 'neg'),
      ];

      // Graduated cm ruler ticks along front edge of optical bench
      for (let cm = -3; cm <= 3; cm++) {
        bodies.push({
          id: `coul-tick-${cm}`,
          kind: 'box',
          position: [cm, 0.185, 0.43],
          scale: [0.025, 0.015, cm === 0 ? 0.14 : 0.08],
          material: 'brass',
          layer: 'measuring',
        });
      }

      // Dielectric bath trough + polarized Grießkörner / micro-dipoles aligned strictly along local E-field!
      if (med.mat) {
        bodies.push(
          {
            id: 'coul-bath-glass',
            kind: 'box',
            position: [0, yQ, 0],
            scale: [6.4, 1.32, 2.6],
            material: 'labGlass',
            layer: 'housing',
            autoFade: { focusPoint: [0, yQ, 0], nearDist: 1.5, farDist: 4.2, minOpacity: 0.1 },
          },
          {
            id: 'coul-bath-fluid',
            kind: 'box',
            position: [0, yQ - 0.05, 0],
            scale: [6.28, 1.16, 2.48],
            material: med.mat,
            layer: 'housing',
            autoFade: { focusPoint: [0, yQ, 0], nearDist: 1.5, farDist: 4.2, minOpacity: 0.08 },
          }
        );
      }

      // Microscopic Grießkörner / dipole needles in horizontal test plane aligning to local E-field
      const grainXs = [-2.5, -1.6, -0.8, 0, 0.8, 1.6, 2.5];
      const grainZs = [-0.95, -0.45, 0.45, 0.95];
      for (const gx of grainXs) {
        for (const gz of grainZs) {
          const dx1 = gx - x1;
          const dx2 = gx - x2;
          const r1sq = dx1 * dx1 + gz * gz;
          const r2sq = dx2 * dx2 + gz * gz;
          if (r1sq < 0.36 || r2sq < 0.36) continue;
          const r1 = Math.sqrt(r1sq);
          const r2 = Math.sqrt(r2sq);
          const ex = (q1 * dx1) / (r1sq * r1) + (q2 * dx2) / (r2sq * r2);
          const ez = (q1 * gz) / (r1sq * r1) + (q2 * gz) / (r2sq * r2);
          if (Math.hypot(ex, ez) < 0.05) continue;
          const yaw = -Math.atan2(ez, ex);
          bodies.push({
            id: `grain-${gx}-${gz}`,
            kind: 'box',
            position: [gx, yQ, gz],
            rotation: [0, yaw, 0],
            scale: [0.24, 0.032, 0.042],
            material: mediumKey === 'oil' ? 'dielectricPaper' : 'ceramicWhite',
            layer: 'micro',
          });
        }
      }

      const vectors: Vector3D[] = [];
      const fLen = Math.min(1.6, 0.32 + Math.log10(1 + forceN * 1e6) * 0.38);
      if (Math.abs(q1) > 0.01 && Math.abs(q2) > 0.01) {
        vectors.push(
          {
            id: 'fc1',
            origin: [x1, yQ + 0.44, 0],
            dir: [attractive ? 1 : -1, 0, 0],
            length: fLen,
            accent: 'forceEl',
            label: '\\vec{F}_{\\text{C},1}',
            layer: 'forceVectors',
            formula: 'F_{\\text{C}} = \\frac{1}{4\\pi\\varepsilon_0\\varepsilon_r}\\frac{|q_1 q_2|}{r^2}',
            magnitudeText: `${(forceN * 1e6).toFixed(1).replace('.', ',')} µN`,
            description: `Coulomb-Kraft auf Ladung 1 im Medium ${med.label}.`,
          },
          {
            id: 'fc2',
            origin: [x2, yQ + 0.44, 0],
            dir: [attractive ? -1 : 1, 0, 0],
            length: fLen,
            accent: 'forceEl',
            label: '\\vec{F}_{\\text{C},2}',
            layer: 'forceVectors',
            formula: '\\vec{F}_{\\text{C},2} = -\\vec{F}_{\\text{C},1}',
            magnitudeText: `${(forceN * 1e6).toFixed(1).replace('.', ',')} µN`,
            description: 'Gegenkraft nach Newton III (actio = reactio), exakt gleicher Betrag unabhängig von q₁ ≠ q₂.',
          }
        );
      }

      // 3D electric field vector lattice
      const xs = [-3.0, -1.5, 0, 1.5, 3.0];
      const ys = [0.75, yQ, 2.75];
      const zs = [-1.4, 0, 1.4];
      for (const gx of xs) {
        for (const gy of ys) {
          for (const gz of zs) {
            const dx1 = gx - x1;
            const dy1 = gy - yQ;
            const dz1 = gz;
            const r1sq = dx1 * dx1 + dy1 * dy1 + dz1 * dz1;
            const dx2 = gx - x2;
            const dy2 = gy - yQ;
            const dz2 = gz;
            const r2sq = dx2 * dx2 + dy2 * dy2 + dz2 * dz2;
            if (r1sq < 0.55 || r2sq < 0.55) continue;

            const r1 = Math.sqrt(r1sq);
            const r2 = Math.sqrt(r2sq);
            const ex = (q1 * dx1) / (r1sq * r1) + (q2 * dx2) / (r2sq * r2);
            const ey = (q1 * dy1) / (r1sq * r1) + (q2 * dy2) / (r2sq * r2);
            const ez = (q1 * dz1) / (r1sq * r1) + (q2 * dz2) / (r2sq * r2);
            const mag = Math.hypot(ex, ey, ez);
            if (mag < 0.08) continue;
            vectors.push({
              id: `ef-${gx}-${gy}-${gz}`,
              origin: [gx, gy, gz],
              dir: [ex / mag, ey / mag, ez / mag],
              length: Math.min(0.62, 0.2 + Math.log1p(mag / Math.sqrt(med.er)) * 0.16),
              accent: 'electric',
              label: gx === 0 && gy === yQ && gz === 0 ? '\\vec{E}' : undefined,
              layer: 'fieldVectors',
            });
          }
        }
      }

      const curve: Array<[number, number]> = [];
      for (let rCm = 1.0; rCm <= 6.0; rCm += 0.2) {
        const rm = rCm * 0.01;
        const fMicro = (1 / (4 * Math.PI * epsEff)) * (Math.abs(q1 * 1e-9 * q2 * 1e-9) / (rm * rm)) * 1e6;
        curve.push([rCm, Math.min(400, fMicro)]);
      }

      return {
        experimentId: 'em-coulomb',
        time: t,
        bodies,
        vectors,
        trails: [],
        annotations: [
          { id: 'ann-q1', position: [x1, yQ + 0.38, 0], title: `Kugelladung $q_1 = ${q1}\\,\\text{nC}$`, detail: `Auf Keramik-Isolator und Messingschiene; erzeugt Radialfeld $E \\propto \\frac{1}{\\varepsilon_r r^2}$ in ${med.label}.` },
          { id: 'ann-q2', position: [x2, yQ + 0.38, 0], title: `Kugelladung $q_2 = ${q2}\\,\\text{nC}$`, detail: attractive ? 'Ungleichnamige Ladungen: anziehendes Dipolfeld — Grießkörner richten sich längs der Feldlinien aus.' : 'Gleichnamige Ladungen: Abstoßung & feldfreier Punkt dazwischen!' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.4, 3.3, 7.6], target: [0, yQ, 0] },
          { id: 'mid', label: 'Feldzentrum & Dipole', position: [0, yQ + 1.4, 3.0], target: [0, yQ, 0] },
        ],
        view2D: {
          kind: 'fieldCut',
          title: '2D-Äquipotentiallinien & E-Feld-Schnitt',
          variant: 'dipoles',
          charges: [
            { x: x1, y: 0, q: q1 },
            { x: x2, y: 0, q: q2 },
          ],
        },
        plot: {
          title: `Coulomb-Kraft F_C(r) ∝ 1/(ε_r·r²) · ${med.label}`,
          xLabel: 'Abstand r [cm]',
          yLabel: 'F_C [µN]',
          xMin: 1,
          xMax: 6,
          yMin: 0,
          yMax: Math.max(40, Math.min(400, forceN * 1e6 * 1.45)),
          cursorX: rDist,
          series: [{ id: 'fc', label: 'F_C(r) [µN]', accent: 'forceEl', points: curve }],
        },
        coordinateLegend: { xAxis: '+x: Messschiene (r)', yAxis: '+y: Höhe', zAxis: '+z: Tiefe' },
        readouts: [
          { label: 'Coulomb-Kraft $F_{\\text{C}}$', value: (forceN * 1e6).toFixed(1), unit: 'µN', accent: 'forceEl' },
          { label: 'Medium $\\varepsilon_{\\text{r}}$', value: med.er.toFixed(1).replace('.', ','), unit: '', accent: 'magnetic' },
          { label: 'Abstand $r$', value: rDist.toFixed(1), unit: 'cm', accent: 'neutral' },
          { label: 'Feld in Mitte $E$', value: (eMid / 1e5).toFixed(2), unit: '·10⁵ V/m', accent: 'electric' },
        ],
        causalStepIndex: attractive ? 1 : 2,
        statusText: `Medium: ${med.label} · $F_{\\text{C}} = ${(forceN * 1e6).toFixed(1).replace('.', ',')}\\,\\mu\\text{N}$ bei $r = ${rDist.toFixed(1).replace('.', ',')}\\,\\text{cm}$ · Aktiviere „Mikro“ für Grießkörner-Dipole.`,
        metrics: { forceMicroN: forceN * 1e6, rDist, epsR: med.er },
      };
    },
  };
}

/** 1.2 Plattenkondensator (Präzisions-Schiene, Mikrometerschraube, Oberflächenladungen, polarisierte Mikro-Dipole & Schichtkondensator!) */
export function createCapacitorRuntime(): ExperimentRuntime {
  let t = 0;
  let storedQ = 0;

  const epsMap: Record<string, { er: number; mat: SceneBody3D['material']; label: string }> = {
    air: { er: 1.0, mat: 'labGlass', label: 'Luft (ε_r = 1)' },
    paper: { er: 2.3, mat: 'dielectricPaper', label: 'Papier (ε_r = 2,3)' },
    glass: { er: 6.0, mat: 'dielectricGlass', label: 'Glas (ε_r = 6,0)' },
    ceramic: { er: 12.0, mat: 'dielectricCeramic', label: 'Keramik (ε_r = 12)' },
    water: { er: 80.0, mat: 'translucent:magnetic', label: 'Dest. Wasser (ε_r = 80)' },
  };

  return {
    reset(params) {
      t = 0;
      const u = num(params, 'voltage', 200);
      const dMm = num(params, 'spacingMm', 12);
      const areaCm2 = num(params, 'areaCm2', 400);
      const cAir = CONST.epsilon0 * ((areaCm2 * 1e-4) / (dMm * 1e-3));
      storedQ = cAir * u;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params) {
      const uSet = num(params, 'voltage', 200);
      const dMm = num(params, 'spacingMm', 12);
      const areaCm2 = num(params, 'areaCm2', 400);
      const diel = str(params, 'dielectric', 'glass');
      const insertFrac = num(params, 'insertFrac', 0.65);
      const lockMode = str(params, 'lockMode', 'U');
      const seriesLayer = bool(params, 'seriesLayer', false);

      const info = epsMap[diel] ?? epsMap.glass;
      const A = areaCm2 * 1e-4;
      const d = dMm * 1e-3;

      let C: number;
      if (seriesLayer && insertFrac > 0.01 && info.er > 1.01) {
        const d1 = Math.max(1e-6, insertFrac * d);
        const d2 = Math.max(0, (1 - insertFrac) * d);
        C = (CONST.epsilon0 * A) / (d1 / info.er + d2);
      } else {
        const erEff = 1 + insertFrac * (info.er - 1);
        C = CONST.epsilon0 * erEff * (A / d);
      }

      const erEff = (C * d) / (CONST.epsilon0 * A);
      if (lockMode === 'U') {
        storedQ = C * uSet;
      }
      const Q = storedQ;
      const U = lockMode === 'U' ? uSet : Q / Math.max(1e-15, C);
      const E = U / d;
      const eFieldJ = 0.5 * C * U * U;
      const areaScale = Math.sqrt(Math.max(0.125, areaCm2 / 400));
      const plateW = 2.6 * areaScale;
      const plateD = 2.0 * areaScale;
      const gap = 0.65 + (dMm / 24) * 1.4;
      const yMid = 1.85;
      const yTop = yMid + gap * 0.5;
      const yBot = yMid - gap * 0.5;
      // Power supply and lab rail scale cleanly so plates never clip into the PSU or rear stand!
      const psuX = -Math.max(3.15, plateW * 0.5 + 1.15);
      const standZ = -(plateD * 0.5 + 0.38);

      const bodies: SceneBody3D[] = [
        // Precision anodized bench rail flush at y = 0
        { id: 'cap-rail', kind: 'box', position: [0, 0.06, 0], scale: [Math.max(7.8, plateW + 4.8), 0.12, Math.max(2.75, plateD + 0.95)], material: 'bakeliteDark', layer: 'apparatus' },
        // Bottom stand + ceramic HV collar
        ...buildLabStand('cap-st-b', 0, 0, yBot - 0.14, 0.44),
        { id: 'cap-iso-b', kind: 'cylinder', position: [0, yBot - 0.1, 0], scale: [0.16, 0.12, 0.16], material: 'ceramicWhite', layer: 'apparatus' },
        // High-voltage laboratory PSU box with brass banana jacks (or visibly disconnected switch when Q=const!)
        ...buildPowerBase('cap-psu', psuX, 0, 1.05, 0.95),
        { id: 'cap-psu-body', kind: 'box', position: [psuX, 0.42, 0], scale: [0.95, 0.56, 0.85], material: 'darkSteel', layer: 'apparatus' },
        { id: 'cap-psu-led', kind: 'sphere', position: [psuX + 0.28, 0.54, 0.44], scale: [0.055, 0.055, 0.055], material: lockMode === 'U' ? 'glow:motion' : 'enamelRed', layer: 'apparatus' },
        // Bottom (-) and Top (+) machined aluminum plates (width & depth scale with sqrt(A))
        { id: 'plate-bot', kind: 'box', position: [0, yBot, 0], scale: [plateW, 0.1, plateD], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'plate-top', kind: 'box', position: [0, yTop, 0], scale: [plateW, 0.1, plateD], material: 'brushedAlu', layer: 'apparatus' },
        // Insulated rear pillar + precision brass micrometer screw holding top plate cleanly behind sliding dielectric path!
        ...buildLabStand('cap-st-t', 0, standZ, yTop + 0.34, 0.28),
        { id: 'cap-arm-t', kind: 'box', position: [0, yTop, standZ + 0.2], scale: [0.18, 0.09, 0.46], material: 'ceramicWhite', layer: 'apparatus' },
        { id: 'cap-micro-knob', kind: 'cylinder', position: [0, yTop + 0.4, standZ], scale: [0.14, 0.12, 0.14], material: 'brass', layer: 'apparatus' },
        // Red (+) and Blue (-) polarity strips & 4 mm brass banana posts on plate tabs
        { id: 'pol-pos', kind: 'box', position: [0, yTop + 0.06, plateD * 0.48], scale: [plateW * 0.9, 0.03, 0.08], material: 'enamelRed', layer: 'apparatus' },
        { id: 'pol-neg', kind: 'box', position: [0, yBot - 0.06, plateD * 0.48], scale: [plateW * 0.9, 0.03, 0.08], material: 'enamelBlue', layer: 'apparatus' },
        ...buildBananaPost('cap-bp-pos', -plateW * 0.5 + 0.16, yTop + 0.05, plateD * 0.4, 'pos'),
        ...buildBananaPost('cap-bp-neg', -plateW * 0.5 + 0.16, yBot + 0.05, -plateD * 0.4, 'neg'),
      ];

      // Live surface charge markers (+ red on top inner face, - blue on bottom inner face) proportional to Q
      const qCount = Math.max(2, Math.min(9, Math.round(2 + (Q * 1e9) / 14)));
      for (let i = 0; i < qCount; i++) {
        const xq = -plateW * 0.4 + (qCount > 1 ? (i / (qCount - 1)) * (plateW * 0.8) : 0);
        bodies.push(
          { id: `qpos-${i}`, kind: 'sphere', position: [xq, yTop - 0.065, 0.62], scale: [0.045, 0.045, 0.045], material: 'glow:positive', layer: 'micro' },
          { id: `qneg-${i}`, kind: 'sphere', position: [xq, yBot + 0.065, 0.62], scale: [0.045, 0.045, 0.045], material: 'glow:electron', layer: 'micro' }
        );
      }

      // Dielectric slab + insulated pusher handle + microscopic polarized electric dipoles!
      if (diel !== 'air' && insertFrac > 0.02) {
        if (seriesLayer) {
          const slabH = Math.max(0.08, (gap - 0.16) * insertFrac);
          const ySlab = yBot + 0.08 + slabH * 0.5;
          bodies.push({
            id: 'dielectric-slab',
            kind: 'box',
            position: [0, ySlab, 0],
            scale: [plateW - 0.06, slabH, plateD * 0.96],
            material: info.mat,
            layer: 'housing',
            autoFade: { focusPoint: [0, ySlab, 0], nearDist: 1.2, farDist: 3.4, minOpacity: 0.2 },
          });
          // Polarized microscopic dipoles inside series layer
          const sep = Math.min(slabH * 0.32, 0.045 + ((info.er - 1) / info.er) * 0.075);
          for (let ix = -2; ix <= 2; ix++) {
            const dx = ix * (plateW * 0.18);
            bodies.push(
              { id: `dip-n-${ix}`, kind: 'sphere', position: [dx, ySlab + sep, 0.45], scale: [0.036, 0.036, 0.036], material: 'glow:electron', layer: 'micro' },
              { id: `dip-p-${ix}`, kind: 'sphere', position: [dx, ySlab - sep, 0.45], scale: [0.036, 0.036, 0.036], material: 'glow:positive', layer: 'micro' },
              { id: `dip-b-${ix}`, kind: 'cylinder', position: [dx, ySlab, 0.45], scale: [0.014, sep * 1.9, 0.014], material: 'ceramicWhite', layer: 'micro' }
            );
          }
        } else {
          const slabW = plateW * 0.94;
          const xOffset = (1 - insertFrac) * (plateW * 0.96);
          const slabH = Math.max(0.1, gap - 0.18);
          bodies.push(
            {
              id: 'dielectric-slab',
              kind: 'box',
              position: [xOffset, yMid, 0],
              scale: [slabW, slabH, plateD * 0.96],
              material: info.mat,
              layer: 'housing',
              autoFade: { focusPoint: [xOffset, yMid, 0], nearDist: 1.2, farDist: 3.4, minOpacity: 0.2 },
            },
            // Ceramic handle attached cleanly to outer right face of sliding dielectric slab
            { id: 'diel-handle', kind: 'cylinder', position: [xOffset + slabW * 0.5 + 0.18, yMid, 0], rotation: [0, 0, Math.PI / 2], scale: [0.06, 0.36, 0.06], material: 'ceramicWhite', layer: 'apparatus' }
          );
          // Microscopic polarized dipoles inside the overlapping section of the dielectric slab!
          const sep = Math.min(slabH * 0.28, 0.045 + ((info.er - 1) / info.er) * 0.08);
          for (let ix = -2; ix <= 2; ix++) {
            const dx = xOffset + ix * (slabW * 0.18);
            const inField = Math.abs(dx) <= plateW * 0.49;
            const localSep = inField ? sep : 0.025;
            const tilt = inField ? 0 : (ix * 0.7 + 0.4);
            bodies.push(
              { id: `dip-n-${ix}`, kind: 'sphere', position: [dx + Math.sin(tilt) * localSep, yMid + Math.cos(tilt) * localSep, 0.45], scale: [0.038, 0.038, 0.038], material: 'glow:electron', layer: 'micro' },
              { id: `dip-p-${ix}`, kind: 'sphere', position: [dx - Math.sin(tilt) * localSep, yMid - Math.cos(tilt) * localSep, 0.45], scale: [0.038, 0.038, 0.038], material: 'glow:positive', layer: 'micro' },
              { id: `dip-b-${ix}`, kind: 'cylinder', position: [dx, yMid, 0.45], rotation: [0, 0, -tilt], scale: [0.015, localSep * 1.9, 0.015], material: 'ceramicWhite', layer: 'micro' }
            );
          }
        }
      }

      const trails: Trail3D[] = lockMode === 'U'
        ? [
            { id: 'cap-wire-pos', points: [[psuX + 0.27, 0.7, 0.26], [psuX + 0.27, yTop + 0.22, plateD * 0.4], [-plateW * 0.5 + 0.16, yTop + 0.22, plateD * 0.4]], accent: 'positive' },
            { id: 'cap-wire-neg', points: [[psuX - 0.27, 0.7, -0.26], [psuX - 0.27, yBot + 0.22, -plateD * 0.4], [-plateW * 0.5 + 0.16, yBot + 0.22, -plateD * 0.4]], accent: 'electron' },
          ]
        : [];

      const vectors: Vector3D[] = [];
      for (let i = -2; i <= 2; i++) {
        vectors.push({
          id: `ecap-${i}`,
          origin: [i * (plateW * 0.18), yTop - 0.1, 0],
          dir: [0, -1, 0],
          length: Math.max(0.25, gap - 0.2),
          accent: 'electric',
          label: i === 0 ? '\\vec{E}' : undefined,
          layer: 'fieldVectors',
          thickness: 0.78,
          formula: 'E = \\frac{U}{d}',
          magnitudeText: `${(E / 1000).toFixed(1).replace('.', ',')} kV/m`,
          description: 'Homogenes elektrisches Feld zwischen den Kondensatorplatten (von + nach −).',
        });
      }

      const curve: Array<[number, number]> = [];
      for (let dm = 4; dm <= 24; dm += 1) {
        const cPf = CONST.epsilon0 * erEff * (A / (dm * 1e-3)) * 1e12;
        curve.push([dm, cPf]);
      }

      return {
        experimentId: 'em-capacitor',
        time: t,
        bodies,
        vectors,
        trails,
        annotations: [
          { id: 'ann-top', position: [0, yTop + 0.22, 0], title: `Kondensatorplatte ($+U = ${U.toFixed(0)}\\,\\text{V}$)`, detail: `Gespeicherte Ladung $Q = ${(Q * 1e9).toFixed(2).replace('.', ',')}\\,\\text{nC}$ (${lockMode === 'U' ? 'Quelle verbunden: $U = \\text{const.}$' : 'Quelle getrennt: $Q = \\text{const.}$'}).` },
          { id: 'ann-diel', position: [seriesLayer ? 0 : (1 - insertFrac) * plateW * 0.8, yMid, 1.15], title: seriesLayer ? 'Schicht-Dielektrikum (Reihe)' : `Dielektrikum ${info.label}`, detail: seriesLayer ? 'Schichtkondensator: Luftspalt + Dielektrikum bilden eine Reihenschaltung $\\frac{1}{C} = \\frac{1}{C_1} + \\frac{1}{C_2}$!' : 'Mikroskopische Dipole richten sich entgegen $\\vec{E}$ aus (Zoom / „Mikro“ einschalten!) → Innenfeld geschwächt, $C$ steigt.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [2.8, 3.3, 6.4], target: [0, yMid, 0] },
          { id: 'gap', label: 'Dipole & Spalt (Nah)', position: [0.2, yMid + 0.25, 2.5], target: [0, yMid, 0.25] },
        ],
        view2D: {
          kind: 'fieldCut',
          title: '2D-Querschnitt: Feldlinien & Äquipotentiallinien',
          variant: 'capacitor',
          capacitor: { dMm, uV: U, insertFrac, epsR: info.er, seriesLayer, eFieldVpm: E },
        },
        plot: {
          title: 'Kapazität C(d) = ε₀·ε_r,eff·A / d',
          xLabel: 'Plattenabstand d [mm]',
          yLabel: 'Kapazität C [pF]',
          xMin: 4,
          xMax: 24,
          yMin: 0,
          yMax: Math.max(120, C * 1e12 * 1.45),
          cursorX: dMm,
          series: [{ id: 'c-d', label: 'C(d) [pF]', accent: 'electric', points: curve }],
        },
        coordinateLegend: { xAxis: '+x: Einschubrichtung', yAxis: '+y: Plattenabstand (d)', zAxis: '+z: Plattentiefe' },
        readouts: [
          { label: 'Kapazität $C$', value: (C * 1e12).toFixed(1), unit: 'pF', accent: 'electric' },
          { label: 'Spannung $U$', value: U.toFixed(1), unit: 'V', accent: 'magnetic' },
          { label: 'Ladung $Q$', value: (Q * 1e9).toFixed(2), unit: 'nC', accent: 'positive' },
          { label: 'Feldenergie $W_{\\text{el}}$', value: (eFieldJ * 1e6).toFixed(3), unit: 'µJ', accent: 'forceEl' },
        ],
        causalStepIndex: lockMode === 'Q' ? 2 : 1,
        statusText: `${lockMode === 'U' ? '$U = \\text{const.}$ (Kabel verbunden)' : '$Q = \\text{const.}$ (Quelle getrennt)'} · ${seriesLayer ? 'Schichtkondensator' : 'Paralleleinschub'} · $\\varepsilon_{\\text{r,eff}} = ${erEff.toFixed(2).replace('.', ',')}$ · $E = ${(E / 1000).toFixed(1).replace('.', ',')}\\,\\text{kV/m}$.`,
        metrics: { C_pF: C * 1e12, U, Q_nC: Q * 1e9, erEff },
      };
    },
  };
}

/** 1.2 Millikan-Versuch (Schwebe- UND Steig-Sink-Methode mit Umpolung, Auftrieb, Zerstäuber & Messmikroskop!) */
export function createMillikanRuntime(): ExperimentRuntime {
  let t = 0;
  let y = 1.65;
  let vy = 0;
  let stopwatchS = 0;
  let lastTransitS = 0;
  let inTimingZone = false;
  let rngState = 133791;
  let histV: Array<[number, number]> = [];

  const nextGaussian = (): number => {
    // Deterministic Box-Muller via LCG for reproducible Brownian motion
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    const u1 = Math.max(1e-7, rngState / 4294967296);
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    const u2 = rngState / 4294967296;
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };

  const cunninghamFactor = (rM: number): number => {
    const lambdaAir = 6.6e-8; // mean free path in dry air at 1013 hPa, 293 K (m)
    const kn = lambdaAir / Math.max(1e-9, rM);
    return 1 + kn * (1.257 + 0.4 * Math.exp(-1.1 / Math.max(1e-6, kn)));
  };

  return {
    reset() {
      t = 0;
      y = 1.65;
      vy = 0;
      stopwatchS = 0;
      lastTransitS = 0;
      inTimingZone = false;
      rngState = 133791;
      histV = [[0, 0]];
    },
    step(dt, params) {
      const nCharge = Math.round(num(params, 'nCharge', 3));
      const dMm = num(params, 'spacingMm', 8);
      const radiusUm = num(params, 'radiusUm', 0.85);
      const buoyancy = bool(params, 'buoyancy', true);
      const autoHover = bool(params, 'autoHover', false);
      const realMode = bool(params, 'cunningham', false) || str(params, '__fidelity', 'ideal') === 'real';

      const rhoOil = 886;
      const rhoAir = buoyancy ? 1.225 : 0;
      const eta = 1.81e-5; // air dynamic viscosity Pa*s
      const rM = radiusUm * 1e-6;
      const cc = realMode ? cunninghamFactor(rM) : 1.0;
      const vol = (4 / 3) * Math.PI * rM * rM * rM;
      const mEff = vol * (rhoOil - rhoAir);
      const q = nCharge * CONST.e;
      const dM = dMm * 1e-3;
      const uHover = (mEff * CONST.g * dM) / q;
      const uEff = autoHover ? uHover : num(params, 'voltage', 240);

      const fG = mEff * CONST.g;
      const fEl = q * (uEff / dM);
      // Stokes terminal velocity with optional Cunningham slip correction C_c
      const vTerminalMS = ((fEl - fG) * cc) / (6 * Math.PI * eta * rM);
      const vTerminalMmS = vTerminalMS * 1000;
      const vVisTarget = Math.max(-1.6, Math.min(1.6, vTerminalMmS * 4.5));
      vy += (vVisTarget - vy) * Math.min(1, dt * 8);

      // Subtle thermal Brownian displacement in real mode: sigma_y = sqrt(2 D dt) scaled to chamber coordinates
      let brownianDy = 0;
      if (realMode) {
        const dDiff = (CONST.kB * 293.15 * cc) / (6 * Math.PI * eta * rM);
        const sigmaM = Math.sqrt(2 * dDiff * Math.max(1e-4, dt));
        // Chamber 1.0 visual unit corresponds to ~0.5 mm ocular span -> scale to crisp visible micro-jitter
        brownianDy = nextGaussian() * sigmaM * 1800;
      }

      const prevY = y;
      y = Math.max(0.82, Math.min(2.48, y + vy * dt * 0.45 + brownianDy));
      t += dt;

      // Rise/fall ocular hairline stopwatch across calibrated zone y in [1.15, 2.15] (Delta h = 0.50 mm)
      const nowInZone = y >= 1.15 && y <= 2.15;
      if (nowInZone) {
        if (!inTimingZone && Math.abs(y - prevY) > 1e-5) {
          stopwatchS = 0;
          inTimingZone = true;
        }
        if (inTimingZone) stopwatchS += dt;
      } else if (inTimingZone) {
        if (stopwatchS > 0.05) lastTransitS = stopwatchS;
        inTimingZone = false;
      }

      histV.push([t, vTerminalMS * 1e6]); // um/s
      if (histV.length > 200) histV.shift();
    },
    snapshot(params) {
      const nCharge = Math.round(num(params, 'nCharge', 3));
      const dMm = num(params, 'spacingMm', 8);
      const radiusUm = num(params, 'radiusUm', 0.85);
      const buoyancy = bool(params, 'buoyancy', true);
      const autoHover = bool(params, 'autoHover', false);
      const realMode = bool(params, 'cunningham', false) || str(params, '__fidelity', 'ideal') === 'real';

      const rhoOil = 886;
      const rhoAir = buoyancy ? 1.225 : 0;
      const eta = 1.81e-5;
      const rM = radiusUm * 1e-6;
      const cc = realMode ? cunninghamFactor(rM) : 1.0;
      const vol = (4 / 3) * Math.PI * rM * rM * rM;
      const mEff = vol * (rhoOil - rhoAir);
      const q = nCharge * CONST.e;
      const dM = dMm * 1e-3;
      const uHover = (mEff * CONST.g * dM) / q;
      const uEff = autoHover ? uHover : num(params, 'voltage', 240);
      const fG = mEff * CONST.g;
      const fEl = q * (uEff / dM);
      const vSinkUmS = ((fG * cc) / (6 * Math.PI * eta * rM)) * 1e6;
      const vNowUmS = (((fEl - fG) * cc) / (6 * Math.PI * eta * rM)) * 1e6;
      const hovering = Math.abs(uEff - uHover) < 4.5;
      // Physical rise/fall transit time across Δh = 0.50 mm (500 µm)
      const physTransitS = Math.abs(vNowUmS) > 1.0 ? 500 / Math.abs(vNowUmS) : Infinity;

      const bodies: SceneBody3D[] = [
        // Heavy instrument base flush at y = 0 + 3 insulated ceramic standoff pillars supporting bottom plate
        { id: 'mil-base', kind: 'cylinder', position: [0, 0.14, 0], scale: [2.15, 0.28, 2.15], material: 'bakeliteDark' },
        { id: 'mil-post-1', kind: 'cylinder', position: [1.1, 0.39, 0], scale: [0.09, 0.24, 0.09], material: 'ceramicWhite' },
        { id: 'mil-post-2', kind: 'cylinder', position: [-0.55, 0.39, 0.95], scale: [0.09, 0.24, 0.09], material: 'ceramicWhite' },
        { id: 'mil-post-3', kind: 'cylinder', position: [-0.55, 0.39, -0.95], scale: [0.09, 0.24, 0.09], material: 'ceramicWhite' },
        // Bottom (-) and Top (+) machined capacitor plates with clean separation
        { id: 'mil-bot', kind: 'cylinder', position: [0, 0.56, 0], scale: [1.75, 0.14, 1.75], material: 'brushedAlu' },
        { id: 'mil-top', kind: 'apertureDisk', position: [0, 2.74, 0], scale: [1.75, 0.14, 1.75], material: 'brushedAlu', geo: { innerRadius: 0.12 } },
        // Hollow glass draft shield around chamber + subtle glass edge rims (stays visible on zoom)
        {
          id: 'mil-ring',
          kind: 'hollowCylinder',
          position: [0, 1.65, 0],
          scale: [1.82, 2.04, 1.82],
          material: 'labGlass',
          geo: { innerRadius: 0.95 },
          layer: 'housing',
          autoFade: { focusPoint: [0, y, 0], nearDist: 1.6, farDist: 4.5, minOpacity: 0.14 },
        },
        {
          id: 'mil-rim-top',
          kind: 'torus',
          position: [0, 2.66, 0],
          rotation: [Math.PI / 2, 0, 0],
          scale: [1.82, 1.82, 0.03],
          material: 'labGlassRim',
          layer: 'housing',
          castShadow: false,
        },
        {
          id: 'mil-rim-bot',
          kind: 'torus',
          position: [0, 0.64, 0],
          rotation: [Math.PI / 2, 0, 0],
          scale: [1.82, 1.82, 0.03],
          material: 'labGlassRim',
          layer: 'housing',
          castShadow: false,
        },
        // Polarity terminals (+U red / - blue) on base
        { id: 'mil-jpos', kind: 'cylinder', position: [1.3, 0.31, 1.2], scale: [0.06, 0.14, 0.06], material: 'enamelRed', layer: 'apparatus' },
        { id: 'mil-jneg', kind: 'cylinder', position: [-1.3, 0.31, 1.2], scale: [0.06, 0.14, 0.06], material: 'enamelBlue', layer: 'apparatus' },
        // Dark-field illumination lamp on right side illuminating the microscopic oil droplet
        ...buildLabStand('mil-lamp-st', 2.85, -0.55, 1.5, 0.3),
        { id: 'mil-lamp-body', kind: 'cylinder', position: [2.6, 1.65, -0.5], rotation: [0, 0.18, Math.PI / 2], scale: [0.18, 0.72, 0.18], material: 'darkSteel', layer: 'apparatus' },
        { id: 'mil-lamp-lens', kind: 'disc', position: [2.22, 1.65, -0.43], rotation: [0, -Math.PI / 2 + 0.18, 0], scale: [0.15, 0.15, 1], material: 'glow:electric', castShadow: false, layer: 'micro' },
        // Oil atomizer nozzle seated flush on top aperture (y = 2.81..3.37)
        { id: 'mil-atomizer', kind: 'cylinder', position: [0, 3.09, 0], scale: [0.22, 0.56, 0.22], material: 'brass' },
        { id: 'mil-bulb', kind: 'sphere', position: [0.46, 3.24, 0], scale: [0.24, 0.18, 0.18], material: 'darkSteel' },
        // Observation microscope barrel on left (outside glass wall!)
        ...buildLabStand('mil-scope-st', -2.95, 0, 1.5, 0.34),
        { id: 'mil-scope', kind: 'cylinder', position: [-2.7, 1.65, 0], rotation: [0, 0, Math.PI / 2], scale: [0.16, 1.35, 0.16], material: 'darkSteel' },
        { id: 'mil-eyepiece', kind: 'cylinder', position: [-3.46, 1.65, 0], rotation: [0, 0, Math.PI / 2], scale: [0.11, 0.24, 0.11], material: 'enamelSilver' },
        // Illuminated oil droplet floating inside chamber
        { id: 'droplet', kind: 'sphere', position: [0, y, 0], scale: [0.14, 0.14, 0.14], material: hovering ? 'glow:forceEl' : 'glow:electric' },
      ];

      const ratio = fEl / Math.max(1e-30, fG);
      const vectors: Vector3D[] = [
        { id: 'm-fg', origin: [0, y, 0], dir: [0, -1, 0], length: 0.68, accent: 'neutral', label: '\\vec{F}_{\\text{G}}', layer: 'forceVectors', formula: 'F_{\\text{G}} = \\frac{4}{3} \\pi r^3 \\rho_{\\text{Öl}} g', description: 'Gewichtskraft des geladenen Öltröpfchens.' },
      ];
      if (Math.abs(uEff) >= 1) {
        vectors.push(
          { id: 'm-fel', origin: [0, y, 0], dir: [0, Math.sign(uEff), 0], length: Math.min(1.25, 0.68 * Math.abs(ratio)), accent: 'forceEl', label: '\\vec{F}_{\\text{el}}', layer: 'forceVectors', formula: 'F_{\\text{el}} = q \\cdot E = n \\cdot e \\cdot \\frac{U}{d}', description: 'Elektrische Feldkraft im homogenen Plattenkondensator.' },
          { id: 'm-efield', origin: [1.15, uEff > 0 ? 2.55 : 0.9, 0], dir: [0, uEff > 0 ? -1 : 1, 0], length: 1.65, accent: 'electric', label: '\\vec{E}', layer: 'fieldVectors', formula: 'E = \\frac{U}{d}', description: 'Homogenes elektrisches Feld zwischen den Kondensatorplatten.' }
        );
      }
      if (buoyancy) {
        vectors.push({
          id: 'm-fa',
          origin: [-0.18, y, 0],
          dir: [0, 1, 0],
          length: 0.24,
          accent: 'magnetic',
          label: '\\vec{F}_{\\text{A}}',
          layer: 'forceVectors',
          detailOnly: true,
          formula: 'F_{\\text{A}} = \\frac{4}{3} \\pi r^3 \\rho_{\\text{Luft}} g',
          description: 'Statischer Luftauftrieb entgegen der Gewichtskraft.',
        });
      }
      if (Math.abs(vNowUmS) > 4) {
        vectors.push({
          id: 'm-stokes',
          origin: [0.16, y, 0],
          dir: [0, vNowUmS > 0 ? -1 : 1, 0],
          length: Math.min(0.85, 0.22 + Math.abs(vNowUmS) * 0.004),
          accent: 'lorentz',
          label: '\\vec{F}_{\\text{R}}',
          layer: 'forceVectors',
          formula: 'F_{\\text{R}} = 6 \\pi \\eta r v',
          description: 'Stokes’sche Luftreibungskraft proportional zur Geschwindigkeit.',
        });
      }

      return {
        experimentId: 'em-millikan',
        time: t,
        bodies,
        vectors,
        trails: [
          { id: 'mil-light-beam', points: [[2.22, 1.65, -0.43], [0, y, 0]], accent: 'electric', layer: 'measuring' },
          { id: 'mil-hairline-hi', points: [[-0.55, 2.15, 0.35], [0.55, 2.15, 0.35]], accent: 'neutral', layer: 'measuring' },
          { id: 'mil-hairline-lo', points: [[-0.55, 1.15, 0.35], [0.55, 1.15, 0.35]], accent: 'neutral', layer: 'measuring' },
        ],
        annotations: [
          { id: 'ann-atom', position: [0, 3.45, 0], title: 'Ölzerstäuber', detail: 'Spritzt feine geladene Öltröpfchen ($r \\approx 0{,}5\\text{–}1{,}2\\,\\mu\\text{m}$) durch das Mittelloch der oberen Platte.' },
          { id: 'ann-scope', position: [-3.1, 1.95, 0], title: 'Messmikroskop', detail: 'Misst Sinkgeschwindigkeit $v_{\\text{Sink}}$ (bei $U = 0$ für den Stokes-Radius $r$) und Steiggeschwindigkeit $v_{\\text{Steig}}$.' },
          { id: 'ann-lamp', position: [2.6, 2.0, -0.5], title: 'Dunkelfeld-Beleuchtung', detail: 'Beleuchtet die mikroskopisch kleinen Öltröpfchen seitlich, damit sie im Okular als Lichtpunkte sichtbar werden.' },
          { id: 'ann-drop', position: [0.42, y - 0.12, 0.35], title: `Öltröpfchen ($q = -${nCharge}\\,e$)`, detail: `Stokes-Sinktempo bei $U = 0\\,\\text{V}$: $${vSinkUmS.toFixed(1).replace('.', ',')}\\,\\mu\\text{m/s}$, Auftrieb ${buoyancy ? 'berücksichtigt' : 'vernachlässigt'}.` },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.8, 3.4, 7.6], target: [-0.4, 1.65, 0] },
          { id: 'droplet', label: 'Öltröpfchen Detail', position: [0.8, y + 0.15, 2.2], target: [0, y, 0] },
        ],
        plot: {
          title: 'Tröpfchengeschwindigkeit v(t) [µm/s] (Stokes)',
          xLabel: 'Zeit t [s]',
          yLabel: 'v [µm/s]',
          xMin: Math.max(0, t - 6),
          xMax: Math.max(6, t),
          yMin: -180,
          yMax: 180,
          series: [{ id: 'mv', label: 'v(t) [µm/s]', accent: 'motion', points: histV }],
        },
        statusBadge: hovering
          ? { label: 'Schwebt · F_el = F_G', detail: `Q = ${nCharge} e exakt bestimmt`, tone: 'ok' }
          : uEff <= 0
            ? { label: uEff < 0 ? 'Umgepolt (F_el ↓ + F_G ↓)' : 'Freies Sinken (U = 0 V)', detail: `v_Sink = ${vSinkUmS.toFixed(1).replace('.', ',')} µm/s`, tone: 'neutral' }
            : fEl > fG
              ? { label: 'Tröpfchen steigt', detail: `F_el > F_G (U auf ${uHover.toFixed(0)} V senken)`, tone: 'warn' }
              : { label: 'Tröpfchen sinkt', detail: `F_el < F_G (U auf ${uHover.toFixed(0)} V erhöhen)`, tone: 'warn' },
        coordinateLegend: { xAxis: '+x: Mikroskop-Achse', yAxis: '+y: Steig-/Sinkrichtung', zAxis: '+z: Querachse' },
        readouts: [
          { label: 'Spannung $U$', value: uEff.toFixed(1), unit: 'V', accent: 'electric' },
          { label: 'Schwebespannung $U_{\\text{S}}$', value: uHover.toFixed(1), unit: 'V', accent: 'forceEl' },
          {
            label: realMode ? `Stoppuhr ($C_c = ${cc.toFixed(2).replace('.', ',')}$)` : 'Stoppuhr ($\\Delta h = 0{,}5\\,\\text{mm}$)',
            value: Number.isFinite(physTransitS) ? physTransitS.toFixed(2).replace('.', ',') : '∞ (schwebt)',
            unit: Number.isFinite(physTransitS) ? 's' : '',
            accent: 'motion',
          },
          {
            label: hovering ? 'Gemessene Ladung $Q$' : 'Wahrer Zustand $Q$',
            value: hovering ? `${((mEff * CONST.g * dM) / (uEff * CONST.e)).toFixed(2)}` : `${nCharge} (erst schweben)`,
            unit: '· e',
            accent: hovering ? 'forceEl' : 'magnetic',
          },
        ],
        causalStepIndex: hovering ? 2 : 1,
        statusText: hovering
          ? `Schwebezustand erreicht: $F_{\\text{el}} = F_{\\text{G}}$ ${buoyancy ? '$- F_{\\text{A}}$' : ''} bei $U = ${uEff.toFixed(1).replace('.', ',')}\\,\\text{V}$ $\\implies Q = ${nCharge}\\,e$${realMode ? ` (Cunningham $C_c = ${cc.toFixed(3).replace('.', ',')}$, Brownsche Zitterbewegung aktiv)` : ''}.`
          : uEff < 0
            ? `Spannung umgepolt ($U = ${uEff.toFixed(0)}\\,\\text{V}$): Steig-Sink-Stoppuhr $\\Delta t(0{,}5\\,\\text{mm}) = ${Number.isFinite(physTransitS) ? physTransitS.toFixed(2).replace('.', ',') : '∞'}\\,\\text{s}$ ($v = ${vNowUmS.toFixed(1).replace('.', ',')}\\,\\mu\\text{m/s}$).`
            : `${fEl > fG ? 'Tröpfchen steigt' : 'Tröpfchen sinkt'} ($v = ${vNowUmS.toFixed(1).replace('.', ',')}\\,\\mu\\text{m/s}$, Stoppuhr $\\Delta t = ${Number.isFinite(physTransitS) ? physTransitS.toFixed(2).replace('.', ',') : '∞'}\\,\\text{s}$) · $U_{\\text{S}} = ${uHover.toFixed(1).replace('.', ',')}\\,\\text{V}$.`,
        metrics: { absVy: Math.abs(vy), nCharge, uHover, uEff, cunninghamCc: cc, vSinkUmS, stopwatchS: lastTransitS || stopwatchS },
      };
    },
  };
}

/** 1.3 Magnetfeld einer langen Spule & Hall-Effekt (Spulenkern μ_r, Randfeld-Abfall, Kantenladungen & veränderbare Dicke d / Breite b!) */
export function createHallCoilRuntime(): ExperimentRuntime {
  let t = 0;

  const coreMap: Record<string, { muR: number; label: string; mat?: SceneBody3D['material'] }> = {
    air: { muR: 1.0, label: 'Luftkern ($\\mu_{\\text{r}} = 1$)' },
    ferrite: { muR: 3.5, label: 'Ferritkern ($\\mu_{\\text{r,eff}} = 3{,}5$)', mat: 'graphiteDark' },
    iron: { muR: 8.0, label: 'Weicheisenkern ($\\mu_{\\text{r,eff}} = 8$)', mat: 'ironCore' },
  };

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params) {
      const currentA = num(params, 'current', 3.0);
      const bMt = num(params, 'bField', 220);
      const probeXFrac = num(params, 'probePos', 0.0);
      const thickMm = num(params, 'thicknessMm', 0.5);
      const widthMm = num(params, 'widthMm', 6.0);
      const carrier = str(params, 'carrier', 'electron');
      const coreKey = str(params, 'coreMaterial', 'air');
      const coreInfo = coreMap[coreKey] ?? coreMap.air;

      const halfL = 1.8;
      const xRel = probeXFrac * 2.5;
      const cos1 = (xRel + halfL) / Math.hypot(xRel + halfL, 0.72);
      const cos2 = (xRel - halfL) / Math.hypot(xRel - halfL, 0.72);
      const axialFactor = 0.5 * (cos1 - cos2);
      const bCenterMt = bMt * coreInfo.muR;
      const bLocalT = bCenterMt * 1e-3 * axialFactor;

      const nDensity = 1.2e22;
      const sign = carrier === 'electron' ? -1 : 1;
      const uH_V = (sign * currentA * bLocalT) / (nDensity * CONST.e * (thickMm * 1e-3));
      const uH_mV = uH_V * 1000;
      const fL = currentA * (widthMm * 1e-3) * bLocalT;

      const plateWVis = 1.1 + (widthMm / 12) * 0.9;
      const plateDVis = 0.16 + (thickMm / 2.0) * 0.24;

      const bodies: SceneBody3D[] = [
        // Precision machined baseplate flush at y = 0
        { id: 'hall-base', kind: 'box', position: [0, 0.06, 0], scale: [7.2, 0.12, 3.8], material: 'bakeliteDark', layer: 'apparatus' },
        // Solenoid mount cradles seated cleanly beneath coil outer radius (y = 0.12..0.58)
        { id: 'sol-mount-l', kind: 'box', position: [-2.85, 0.36, -0.9], scale: [0.22, 0.48, 1.1], material: 'darkSteel', layer: 'apparatus' },
        { id: 'sol-mount-r', kind: 'box', position: [-0.15, 0.36, -0.9], scale: [0.22, 0.48, 1.1], material: 'darkSteel', layer: 'apparatus' },
        // Real wound copper solenoid coil on left-center (x = -1.5)
        {
          id: 'solenoid-winding',
          kind: 'helix',
          position: [-1.5, 1.25, -0.9],
          rotation: [0, 0, Math.PI / 2],
          scale: [0.68, 3.2, 0.68],
          material: 'brushedCopper',
          geo: { turns: 16, tubeRadius: 0.075 },
          layer: 'apparatus',
        },
        {
          id: 'solenoid-bobbin',
          kind: 'hollowCylinder',
          position: [-1.5, 1.25, -0.9],
          rotation: [0, 0, Math.PI / 2],
          scale: [0.62, 3.35, 0.62],
          material: 'darkSteel',
          geo: { innerRadius: 0.9 },
          layer: 'housing',
          autoFade: { focusPoint: [-1.5, 1.25, -0.9], nearDist: 1.4, farDist: 3.6, minOpacity: 0.22 },
        },
        // Brass excitation banana posts for solenoid
        ...buildBananaPost('sol-bp-p', -2.85, 0.12, -1.6, 'pos'),
        ...buildBananaPost('sol-bp-n', -0.15, 0.12, -1.6, 'neg'),
        // Sliding axial Hall probe rod & precision carriage inserted cleanly along solenoid axis!
        {
          id: 'hall-probe-rod',
          kind: 'box',
          position: [-1.5 + xRel + 1.4, 1.25, -0.9],
          scale: [2.8, 0.075, 0.13],
          material: 'enamelSilver',
          layer: 'apparatus',
        },
        {
          id: 'hall-probe-carriage',
          kind: 'box',
          position: [-1.5 + xRel + 2.75, 0.68, -0.9],
          scale: [0.28, 1.12, 0.34],
          material: 'brass',
          layer: 'apparatus',
        },
        {
          id: 'hall-probe-tip',
          kind: 'box',
          position: [-1.5 + xRel, 1.25, -0.9],
          scale: [0.22, 0.12, 0.18],
          material: 'glow:forceEl',
          layer: 'measuring',
        },
        // Magnified Hall semiconductor wafer stage in foreground (z = +0.95) on insulated ceramic pedestals
        { id: 'hall-ped-l', kind: 'cylinder', position: [-1.08, 0.62, 0.95], scale: [0.1, 1.0, 0.1], material: 'ceramicWhite', layer: 'apparatus' },
        { id: 'hall-ped-r', kind: 'cylinder', position: [2.28, 0.62, 0.95], scale: [0.1, 1.0, 0.1], material: 'ceramicWhite', layer: 'apparatus' },
        {
          id: 'hall-wafer',
          kind: 'box',
          position: [0.6, 1.25, 0.95],
          scale: [3.2, plateDVis, plateWVis],
          material: 'labGlass',
          layer: 'housing',
          autoFade: { focusPoint: [0.6, 1.25, 0.95], nearDist: 1.1, farDist: 3.0, minOpacity: 0.16 },
        },
        { id: 'hall-lead-l', kind: 'box', position: [-1.08, 1.25, 0.95], scale: [0.18, plateDVis + 0.05, plateWVis], material: 'brushedCopper', layer: 'apparatus' },
        { id: 'hall-lead-r', kind: 'box', position: [2.28, 1.25, 0.95], scale: [0.18, plateDVis + 0.05, plateWVis], material: 'brushedCopper', layer: 'apparatus' },
        // Transverse Hall voltage brass pickoff contacts matching exact edge charge polarity:
        // For electrons (uH_mV < 0), back (-z) is negative (blue) and front (+z) is positive (red)!
        { id: 'hall-v-f', kind: 'cylinder', position: [0.6, 1.25, 0.95 + plateWVis * 0.5 + 0.1], rotation: [Math.PI / 2, 0, 0], scale: [0.055, 0.2, 0.055], material: uH_mV < 0 ? 'enamelRed' : 'enamelBlue', layer: 'apparatus' },
        { id: 'hall-v-b', kind: 'cylinder', position: [0.6, 1.25, 0.95 - plateWVis * 0.5 - 0.1], rotation: [Math.PI / 2, 0, 0], scale: [0.055, 0.2, 0.055], material: uH_mV < 0 ? 'enamelBlue' : 'enamelRed', layer: 'apparatus' },
        ...buildBananaPost('hall-bp-i1', -1.08, 0.12, 1.62, 'pos'),
        ...buildBananaPost('hall-bp-i2', 2.28, 0.12, 1.62, 'neg'),
      ];

      // Optional ferromagnetic/ferrite core sleeve inserted cleanly inside solenoid (hollowed clearance for probe rod!)
      if (coreInfo.mat) {
        bodies.push({
          id: 'solenoid-core',
          kind: 'hollowCylinder',
          position: [-1.5, 1.25, -0.9],
          rotation: [0, 0, Math.PI / 2],
          scale: [0.46, 3.05, 0.46],
          material: coreInfo.mat,
          geo: { innerRadius: 0.48 },
          layer: 'apparatus',
        });
      }

      // Accumulated Hall edge charges: For I along +x and B along -y, Lorentz force F_L = q*(v_D × B)
      // points toward -z for BOTH electrons (q<0, v_D along -x) AND holes (q>0, v_D along +x)!
      // Therefore the SAME back edge (-z) charges negatively in n-type and positively in p-type -> U_H flips polarity!
      const edgeChargeCount = Math.min(6, Math.round(Math.abs(uH_mV) / 4));
      for (let e = 0; e < edgeChargeCount; e++) {
        const xe = -0.6 + (edgeChargeCount > 1 ? (e / (edgeChargeCount - 1)) * 2.4 : 1.2);
        const zAccum = 0.95 - plateWVis * 0.44;
        const zOpp = 0.95 + plateWVis * 0.44;
        bodies.push(
          { id: `he-a-${e}`, kind: 'sphere', position: [xe, 1.25, zAccum], scale: [0.052, 0.052, 0.052], material: carrier === 'electron' ? 'glow:electron' : 'glow:positive', layer: 'micro' },
          { id: `he-o-${e}`, kind: 'sphere', position: [xe, 1.25, zOpp], scale: [0.052, 0.052, 0.052], material: carrier === 'electron' ? 'glow:positive' : 'glow:electron', layer: 'micro' }
        );
      }

      // Drifting charge carriers deflected sideways toward -z inside the Hall wafer
      for (let i = 0; i < 12; i++) {
        const phase = ((t * (0.4 + currentA * 0.12) + i / 12) % 1) * (carrier === 'electron' ? -1 : 1);
        const cx = 0.6 + (phase >= 0 ? phase * 2.8 - 1.4 : (1 + phase) * 2.8 - 1.4);
        const defl = -Math.min(plateWVis * 0.36, (bLocalT / 0.25) * 0.28) * (i % 2 === 0 ? 1 : 0.45);
        bodies.push({
          id: `hc-${i}`,
          kind: 'sphere',
          position: [cx, 1.25, 0.95 + defl],
          scale: [0.068, 0.068, 0.068],
          material: carrier === 'electron' ? 'glow:electron' : 'glow:positive',
          layer: 'micro',
        });
      }

      const vectors: Vector3D[] = [
        { id: 'hv-b', origin: [0.6, 2.05, 0.95], dir: [0, -1, 0], length: Math.max(0.25, Math.min(1.35, axialFactor * (0.85 + Math.log2(coreInfo.muR) * 0.15))), accent: 'magnetic', label: '\\vec{B}', layer: 'fieldVectors' },
        { id: 'hv-fl', origin: [0.6, 1.25, 0.95], dir: [0, 0, -1], length: Math.min(0.95, 0.25 + axialFactor * 0.55), accent: 'lorentz', label: '\\vec{F}_{\\text{L}}', layer: 'forceVectors' },
        { id: 'hv-eh', origin: [0.6, 1.25, 0.95], dir: [0, 0, 1], length: Math.min(0.95, 0.25 + axialFactor * 0.55), accent: 'forceEl', label: '\\vec{F}_{\\text{el}}', layer: 'forceVectors' },
        { id: 'hv-vd', origin: [0.1, 1.25, 0.95], dir: [carrier === 'electron' ? -1 : 1, 0, 0], length: 0.65, accent: 'motion', label: '\\vec{v}_{\\text{D}}', layer: 'kinematicVectors' },
      ];

      const bProfile: Array<[number, number]> = [];
      for (let xr = -2.5; xr <= 2.5; xr += 0.15) {
        const c1 = (xr + halfL) / Math.hypot(xr + halfL, 0.72);
        const c2 = (xr - halfL) / Math.hypot(xr - halfL, 0.72);
        bProfile.push([xr, bCenterMt * 0.5 * (c1 - c2)]);
      }

      return {
        experimentId: 'em-hall-coil',
        time: t,
        bodies,
        vectors,
        trails: [],
        annotations: [
          { id: 'ann-coil', position: [-1.5, 2.05, -0.9], title: `Lange Zylinderspule (${coreInfo.label})`, detail: 'Im Inneren nahezu homogen ($B = \\mu_0\\mu_r \\frac{N}{l} I$); an den Spulenenden fällt $B$ auf ~50 % ab!' },
          { id: 'ann-wafer', position: [0.6, 1.55, 0.95], title: `Hall-Plättchen ($b = ${widthMm}\\,\\text{mm},\\; d = ${thickMm}\\,\\text{mm}$)`, detail: 'An den Kanten stauen sich Ladungen bis $F_{\\text{el}} = F_{\\text{L}}$: Die Breite $b$ kürzt sich komplett heraus — nur $d \\parallel \\vec{B}$ wirkt!' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt (Spule + Plättchen)', position: [4.6, 4.2, 6.4], target: [-0.2, 1.25, 0.1] },
          { id: 'wafer', label: 'Hall-Plättchen & Kantenladung', position: [0.6, 2.55, 2.85], target: [0.6, 1.25, 0.95] },
          { id: 'coil', label: 'Hall-Sonde in Spule', position: [-1.2, 2.4, 1.6], target: [-1.5, 1.25, -0.9] },
        ],
        plot: {
          title: `Axialprofil B(x) der Spule (${coreInfo.label})`,
          xLabel: 'Sondenposition x [rel.]',
          yLabel: 'Flussdichte B [mT]',
          xMin: -2.5,
          xMax: 2.5,
          yMin: 0,
          yMax: Math.max(50, bCenterMt * 1.15),
          cursorX: xRel,
          series: [{ id: 'bx', label: 'B(x) [mT]', accent: 'magnetic', points: bProfile }],
        },
        coordinateLegend: { xAxis: '+x: Stromachse (I)', yAxis: '+y: Plättchendicke (d ∥ B)', zAxis: '+z: Hall-Breite (b)' },
        readouts: [
          { label: 'Hall-Spannung $U_{\\text{H}}$', value: uH_mV.toFixed(2), unit: 'mV', accent: 'forceEl' },
          { label: 'Flussdichte $B(x)$', value: (bLocalT * 1000).toFixed(1), unit: 'mT', accent: 'magnetic' },
          { label: 'Plättchendicke $d$', value: thickMm.toFixed(2), unit: 'mm', accent: 'electric' },
          { label: 'Lorentzkraft $F_{\\text{L}}$', value: (fL * 1000).toFixed(2), unit: 'mN', accent: 'lorentz' },
        ],
        causalStepIndex: Math.abs(xRel) > 1.4 ? 1 : 3,
        statusText: `$U_{\\text{H}} = \\frac{I \\cdot B}{n \\cdot e \\cdot d} = ${uH_mV.toFixed(2).replace('.', ',')}\\,\\text{mV}$ (${carrier === 'electron' ? 'n-Leiter' : 'p-Leiter'}) · ${coreInfo.label}.`,
        metrics: { equilibrium: 1, uH_mV, fL_mN: fL * 1000, bLocalMt: bLocalT * 1000, muR: coreInfo.muR },
      };
    },
  };
}

/** 1.4 Braunsche Röhre (komplette Elektronenkanone + Glühelektrischer Effekt + Plattenkollision + schräger Eintritt + B-Kompensation!), Fadenstrahlrohr + 3D-Helix + Massenspektrometer & Zyklotron */
export function createParticleBeamRuntime(
  variant: 'braun' | 'fadenstrahl' | 'cyclotron'
): ExperimentRuntime {
  const CYC_R_MAX_M = 1.6; // Physical extraction radius of cyclotron Dees (m)
  const CYC_GAP_M = 0.08; // Physical RF accelerating gap width (m)
  const CYC_VIS_SCALE = 2.55 / CYC_R_MAX_M; // Projection meter -> 3D units

  const CYC_PARTICLES = {
    proton: { name: 'Proton (p⁺)', m0: CONST.m_p, q: CONST.e },
    deuteron: { name: 'Deuteron (²H⁺)', m0: 2.013553212745 * CONST.u, q: CONST.e },
    alpha: { name: 'α-Teilchen (⁴He²⁺)', m0: 4.001506179127 * CONST.u, q: 2 * CONST.e },
  };

  let t = 0; // visual elapsed seconds
  let cycTPhys = 0; // physical elapsed seconds
  // Exact SI cyclotron state: position (m), relativistic momentum (kg*m/s), RF phase (rad)
  let cycX = 0;
  let cycZ = 0;
  let cycPx = 0;
  let cycPz = 0;
  let cycPhiRf = 0;
  let cycMaxGamma = 1.0;
  let cycPhaseDephased = false;
  let cycLastSig = '';
  let cycTrail: Vec3[] = [];
  let cycGammaHist: Array<[number, number]> = [];

  const getCycCfg = (params: ParamValues) => {
    const pRaw = str(params, 'particleKind', 'proton');
    const particleKind: keyof typeof CYC_PARTICLES =
      pRaw === 'deuteron' ? 'deuteron' : pRaw === 'alpha' ? 'alpha' : 'proton';
    const particle = CYC_PARTICLES[particleKind];
    const modeRaw = str(params, 'cyclotronMode', 'relativistic');
    const cycMode: 'classical' | 'relativistic' | 'synchro' =
      modeRaw === 'classical' || modeRaw === 'synchro' ? modeRaw : 'relativistic';
    const bT = Math.max(0.4, Math.min(3.0, num(params, 'bField', 1.5)));
    const uDeeMV = Math.max(1.0, Math.min(20.0, num(params, 'uDee', 10.0)));
    const uDeeV = uDeeMV * 1e6;
    const omega0 = (particle.q * bT) / particle.m0; // exact classical angular cyclotron frequency rad/s
    const f0MHz = omega0 / (2 * Math.PI * 1e6);
    const sig = `${particleKind}|${cycMode}|${bT.toFixed(2)}|${uDeeMV.toFixed(1)}`;
    return { particleKind, particle, cycMode, bT, uDeeMV, uDeeV, omega0, f0MHz, sig };
  };

  const resetCyclotron = (params: ParamValues) => {
    const cfg = getCycCfg(params);
    t = 0;
    cycTPhys = 0;
    cycX = 0;
    cycZ = 0;
    // Small physical injection kinetic energy 0.25 MeV at ion source
    const eInjJ = 0.25e6 * CONST.e;
    cycPx = Math.sqrt(2 * cfg.particle.m0 * eInjJ);
    cycPz = 0;
    cycPhiRf = 0;
    cycMaxGamma = 1.0;
    cycPhaseDephased = false;
    cycLastSig = cfg.sig;
    cycTrail = [[0, 1.5, 0]];
    cycGammaHist = [[0, 1.0]];
  };

  return {
    reset(params) {
      t = 0;
      if (variant === 'cyclotron') {
        resetCyclotron(params);
      }
    },
    step(dt, params) {
      t += dt;
      if (variant === 'cyclotron') {
        const cfg = getCycCfg(params);
        if (cfg.sig !== cycLastSig || (cycPx === 0 && cycPz === 0)) {
          resetCyclotron(params);
          return;
        }
        // Map 1 simulation second = 100 ns physical time (so ~2.3 proton revolutions/s at B=1.5 T)
        const dtPhys = Math.min(0.05, dt) * 1.0e-7;
        const m0 = cfg.particle.m0;
        const q = cfg.particle.q;
        const mc = m0 * CONST.c;
        const halfGap = CYC_GAP_M * 0.5;
        const ePeak = (2 * cfg.uDeeV) / CYC_GAP_M; // C1 raised-cosine profile integrates exactly to U_0!

        const deriv = (_tt: number, s: readonly number[]): number[] => {
          const x = s[0];
          const px = s[2];
          const pz = s[3];
          const phi = s[4];
          const p2 = px * px + pz * pz;
          const gamma = cfg.cycMode === 'classical' ? 1.0 : Math.sqrt(1 + p2 / (mc * mc));
          const invMass = 1 / (gamma * m0);
          const vx = px * invMass;
          const vz = pz * invMass;

          let ex = 0;
          if (Math.abs(x) < halfGap) {
            const w = 0.5 * (1 + Math.cos((Math.PI * x) / halfGap));
            ex = ePeak * w * Math.cos(phi);
          }
          // Homogeneous B = (0, -B, 0) fills entire magnet: v x B = (-vz*B, 0, +vx*B)
          const dpx = q * (ex - vz * cfg.bT);
          const dpz = q * (vx * cfg.bT);
          const dPhi = cfg.cycMode === 'synchro' ? cfg.omega0 / gamma : cfg.omega0;
          return [vx, vz, dpx, dpz, dPhi];
        };

        const next = rk4Integrate(
          deriv,
          cycTPhys,
          [cycX, cycZ, cycPx, cycPz, cycPhiRf],
          dtPhys,
          24,
          dtPhys / 24
        );
        cycTPhys += dtPhys;
        cycX = next[0];
        cycZ = next[1];
        cycPx = next[2];
        cycPz = next[3];
        cycPhiRf = next[4];

        const pNow = Math.hypot(cycPx, cycPz);
        const gammaNow = cfg.cycMode === 'classical' ? 1.0 : Math.sqrt(1 + (pNow / mc) * (pNow / mc));
        if (gammaNow > cycMaxGamma) cycMaxGamma = gammaNow;
        if (cfg.cycMode === 'relativistic' && cycMaxGamma > 1.04 && gammaNow < cycMaxGamma - 0.015) {
          cycPhaseDephased = true;
        }

        const rPhysM = Math.hypot(cycX, cycZ);
        if (rPhysM > CYC_R_MAX_M) {
          resetCyclotron(params);
          return;
        }
        cycTrail.push([cycX * CYC_VIS_SCALE, 1.5, cycZ * CYC_VIS_SCALE]);
        if (cycTrail.length > 420) cycTrail.shift();

        cycGammaHist.push([cycTPhys * 1e9, gammaNow]); // time in ns
        if (cycGammaHist.length > 240) cycGammaHist.shift();
      }
    },
    snapshot(params): ExperimentSnapshot {
      // =====================================================================
      // ELEKTRONENABLENKRÖHRE (Längs- & Querfeld, Glühelektrischer Effekt,
      // Auto-Transparenz, volle Vektorzerlegung & echter Fluoreszenzschirm)
      // =====================================================================
      if (variant === 'braun') {
        const uHeater = num(params, 'heaterV', 6.3);
        const uB = num(params, 'uAccel', 1500);
        const uY = num(params, 'uDeflect', 220);
        const dCm = num(params, 'plateD', 4.5);
        const plateLenCm = num(params, 'plateLen', 8.5);
        const entryDeg = num(params, 'entryAngle', 0);
        const bCompMt = num(params, 'bCompMt', 0);
        const relActive = str(params, 'relMode', 'classical') === 'relativistic' || str(params, '__fidelity', 'ideal') === 'real';

        const beamActive = uHeater >= 2.2;
        const gammaRel = relActive ? lorentzGammaFromVoltage(uB) : 1.0;
        const v0 = relActive ? relativisticVelocityFromVoltage(uB) : classicalVelocityFromVoltage(uB);
        const entryRad = (entryDeg * Math.PI) / 180;
        const vx0 = v0 * Math.cos(entryRad);
        const vy0 = v0 * Math.sin(entryRad);

        const dM = dCm * 0.01;
        const lM = plateLenCm * 0.01;
        const screenDistM = 0.14;
        const tTransitS = lM / Math.max(1e5, vx0);
        const eField = uY / dM;
        // Transverse effective mass in relativistic beam is gamma * m_e
        const mTrans = gammaRel * CONST.m_e;
        const ayEl = (CONST.e * eField) / mTrans;
        const ayLor = (-CONST.e * vx0 * (bCompMt * 1e-3)) / mTrans;
        const ay = ayEl + ayLor;

        const axisY = 1.65;
        const cathodeX = -3.55;
        const gun = buildElectronGun({
          idPrefix: 'crt-gun',
          cathodeX,
          axisY,
          heaterV: uHeater,
          uAccel: uB,
          time: t,
          scale: 0.95,
        });

        const plateXStart = gun.anodeExitX + 0.34;
        const screenX = 3.55;
        // Unified horizontal spatial scale across plates + drift zone -> ZERO slope kink at plate exit!
        const totalHorizM = lM + screenDistM;
        const scaleX = (screenX - 0.01 - plateXStart) / Math.max(0.05, totalHorizM);
        const plateLenVis = lM * scaleX;
        const plateXEnd = plateXStart + plateLenVis;
        const plateMidX = (plateXStart + plateXEnd) * 0.5;
        const gapVis = 0.64 + ((dCm - 2) / 6) * 0.66;

        const beamPts: Vec3[] = [];
        const beamMeta: Array<{ xVis: number; yVis: number; inPlates: boolean; vyRatio: number }> = [];
        const plotPts: Array<[number, number]> = [];
        let collided = false;
        let collideXCm = 0;
        let yExitM = 0;
        let yExitVis = axisY;
        let slopeExit = 0;
        let yScreenM = 0;

        if (beamActive) {
          beamPts.push([cathodeX + 0.15, axisY, 0], [gun.anodeExitX, axisY, 0], [plateXStart, axisY, 0]);
          beamMeta.push({ xVis: plateXStart, yVis: axisY, inPlates: true, vyRatio: vy0 / Math.max(1e5, vx0) });

          const stepsIn = 30;
          for (let i = 1; i <= stepsIn; i++) {
            const frac = i / stepsIn;
            const xm = frac * lM;
            const tm = xm / Math.max(1e5, vx0);
            const ym = vy0 * tm + 0.5 * ay * tm * tm;
            const vyNow = vy0 + ay * tm;
            const yVis = axisY + (ym / (dM * 0.5)) * (gapVis * 0.5);
            const xVis = plateXStart + frac * plateLenVis;

            if (Math.abs(ym) >= dM * 0.5) {
              collided = true;
              collideXCm = xm * 100;
              const clampedY = Math.sign(ym) * (dM * 0.5);
              const hitYVis = axisY + Math.sign(ym) * (gapVis * 0.5 - 0.01);
              beamPts.push([xVis, hitYVis, 0]);
              beamMeta.push({ xVis, yVis: hitYVis, inPlates: true, vyRatio: vyNow / Math.max(1e5, vx0) });
              plotPts.push([xm * 100, clampedY * 100]);
              yExitM = clampedY;
              yExitVis = hitYVis;
              break;
            }
            beamPts.push([xVis, yVis, 0]);
            beamMeta.push({ xVis, yVis, inPlates: true, vyRatio: vyNow / Math.max(1e5, vx0) });
            plotPts.push([xm * 100, ym * 100]);
            yExitM = ym;
            yExitVis = yVis;
            slopeExit = vyNow / Math.max(1e5, vx0);
          }

          if (!collided) {
            const driftSteps = 18;
            for (let i = 1; i <= driftSteps; i++) {
              const frac = i / driftSteps;
              const xm = lM + frac * screenDistM;
              const ym = yExitM + slopeExit * (frac * screenDistM);
              const yVis = Math.max(axisY - 1.22, Math.min(axisY + 1.22, axisY + (ym / (dM * 0.5)) * (gapVis * 0.5)));
              const xVis = plateXEnd + frac * (screenX - 0.01 - plateXEnd);
              beamPts.push([xVis, yVis, 0]);
              beamMeta.push({ xVis, yVis, inPlates: false, vyRatio: slopeExit });
              plotPts.push([xm * 100, ym * 100]);
              yScreenM = ym;
            }
          }
        }

        const spotYVis = beamPts.length > 0 ? beamPts[beamPts.length - 1][1] : axisY;
        const spotXVis = beamPts.length > 0 ? beamPts[beamPts.length - 1][0] : screenX - 0.01;
        const topPositive = uY >= 0;

        const bodies: SceneBody3D[] = [
          ...buildLabStand('crt-st-1', -2.85, 0, axisY - 0.58, 0.42),
          ...buildLabStand('crt-st-2', 1.65, 0, axisY - 1.32, 0.48),
          ...buildPowerBase('crt-psu', -3.35, -1.25, 1.45, 0.85),
          ...gun.bodies,
          {
            id: 'crt-glass-neck',
            kind: 'hollowCylinder',
            position: [-2.82, axisY, 0],
            rotation: [0, 0, Math.PI / 2],
            scale: [0.58, 2.35, 0.58],
            material: 'labGlass',
            geo: { innerRadius: 0.92 },
            layer: 'housing',
            autoFade: { focusPoint: [cathodeX + 0.1, axisY, 0], nearDist: 1.4, farDist: 4.0, minOpacity: 0.11 },
          },
          {
            id: 'crt-glass-rim-neck1',
            kind: 'torus',
            position: [-3.92, axisY, 0],
            rotation: [0, Math.PI / 2, 0],
            scale: [0.58, 0.58, 0.18],
            material: 'labGlassRim',
            layer: 'housing',
            autoFade: { focusPoint: [cathodeX + 0.1, axisY, 0], nearDist: 1.4, farDist: 4.0, minOpacity: 0.26 },
          },
          {
            id: 'crt-glass-rim-neck2',
            kind: 'torus',
            position: [-1.66, axisY, 0],
            rotation: [0, Math.PI / 2, 0],
            scale: [0.58, 0.58, 0.18],
            material: 'labGlassRim',
            layer: 'housing',
            autoFade: { focusPoint: [cathodeX + 0.1, axisY, 0], nearDist: 1.4, farDist: 4.0, minOpacity: 0.26 },
          },
          {
            id: 'crt-glass-collar',
            kind: 'apertureDisk',
            position: [-1.66, axisY, 0],
            rotation: [0, 0, Math.PI / 2],
            scale: [1.34, 0.08, 1.34],
            material: 'labGlass',
            geo: { innerRadius: 0.44 },
            layer: 'housing',
            autoFade: { focusPoint: [plateMidX, axisY, 0], nearDist: 2.0, farDist: 4.8, minOpacity: 0.11 },
          },
          {
            id: 'crt-glass-body',
            kind: 'hollowCylinder',
            position: [0.95, axisY, 0],
            rotation: [0, 0, Math.PI / 2],
            scale: [1.34, 5.2, 1.34],
            material: 'labGlass',
            geo: { innerRadius: 0.94 },
            layer: 'housing',
            autoFade: { focusPoint: [plateMidX, axisY, 0], nearDist: 2.0, farDist: 5.2, minOpacity: 0.11 },
          },
          {
            id: 'crt-glass-rim-body1',
            kind: 'torus',
            position: [-1.62, axisY, 0],
            rotation: [0, Math.PI / 2, 0],
            scale: [1.34, 1.34, 0.14],
            material: 'labGlassRim',
            layer: 'housing',
            autoFade: { focusPoint: [plateMidX, axisY, 0], nearDist: 2.0, farDist: 5.2, minOpacity: 0.24 },
          },
          {
            id: 'crt-glass-rim-body2',
            kind: 'torus',
            position: [0.95, axisY, 0],
            rotation: [0, Math.PI / 2, 0],
            scale: [1.34, 1.34, 0.1],
            material: 'labGlassRim',
            layer: 'housing',
            autoFade: { focusPoint: [plateMidX, axisY, 0], nearDist: 2.0, farDist: 5.2, minOpacity: 0.22 },
          },
          {
            id: 'crt-plate-top',
            kind: 'box',
            position: [plateMidX, axisY + gapVis * 0.5 + 0.04, 0],
            scale: [plateLenVis, 0.065, 1.06],
            material: 'brushedCopper',
            layer: 'apparatus',
          },
          {
            id: 'crt-plate-bot',
            kind: 'box',
            position: [plateMidX, axisY - gapVis * 0.5 - 0.04, 0],
            scale: [plateLenVis, 0.065, 1.06],
            material: 'brushedCopper',
            layer: 'apparatus',
          },
          {
            id: 'crt-pol-top',
            kind: 'box',
            position: [plateMidX, axisY + gapVis * 0.5 + 0.08, 0.5],
            scale: [plateLenVis * 0.88, 0.025, 0.06],
            material: topPositive ? 'enamelRed' : 'enamelBlue',
            layer: 'apparatus',
          },
          {
            id: 'crt-pol-bot',
            kind: 'box',
            position: [plateMidX, axisY - gapVis * 0.5 - 0.08, 0.5],
            scale: [plateLenVis * 0.88, 0.025, 0.06],
            material: topPositive ? 'enamelBlue' : 'enamelRed',
            layer: 'apparatus',
          },
          {
            id: 'crt-iso-top',
            kind: 'cylinder',
            position: [plateMidX, axisY + gapVis * 0.5 + 0.24, 0],
            scale: [0.05, 0.34, 0.05],
            material: 'ceramicWhite',
            layer: 'apparatus',
          },
          {
            id: 'crt-iso-bot',
            kind: 'cylinder',
            position: [plateMidX, axisY - gapVis * 0.5 - 0.24, 0],
            scale: [0.05, 0.34, 0.05],
            material: 'ceramicWhite',
            layer: 'apparatus',
          },
          {
            id: 'crt-screen-disc',
            kind: 'cylinder',
            position: [screenX + 0.04, axisY, 0],
            rotation: [0, 0, Math.PI / 2],
            scale: [1.28, 0.07, 1.28],
            material: 'phosphorScreen',
            layer: 'apparatus',
          },
          {
            id: 'crt-screen-bezel',
            kind: 'hollowCylinder',
            position: [screenX + 0.04, axisY, 0],
            rotation: [0, 0, Math.PI / 2],
            scale: [1.36, 0.14, 1.36],
            material: 'darkSteel',
            geo: { innerRadius: 0.92 },
            layer: 'apparatus',
          },
          {
            id: 'crt-reticle-r1',
            kind: 'ring',
            position: [screenX - 0.002, axisY, 0],
            rotation: [0, -Math.PI / 2, 0],
            scale: [0.46, 0.46, 1],
            material: 'wireframeCage',
            castShadow: false,
            layer: 'measuring',
          },
          {
            id: 'crt-reticle-r2',
            kind: 'ring',
            position: [screenX - 0.002, axisY, 0],
            rotation: [0, -Math.PI / 2, 0],
            scale: [0.92, 0.92, 1],
            material: 'wireframeCage',
            castShadow: false,
            layer: 'measuring',
          },
        ];

        if (Math.abs(uY) > 10) {
          for (const frac of [-0.25, 0, 0.25]) {
            bodies.push({
              id: `crt-equip-${frac}`,
              kind: 'plane',
              position: [plateMidX, axisY + frac * gapVis, 0],
              rotation: [Math.PI / 2, 0, 0],
              scale: [plateLenVis * 0.94, 0.92, 1],
              material: 'translucent:forceEl',
              opacity: 0.09,
              castShadow: false,
              layer: 'fieldVectors',
            });
          }
        }

        // Flush radial phosphor impact glow on screen OR flat plate-collision spark ring (ZERO cheap 3D ball!)
        if (beamActive) {
          if (collided) {
            bodies.push(
              {
                id: 'crt-hit-core',
                kind: 'disc',
                position: [spotXVis, spotYVis, 0],
                rotation: [Math.PI / 2, 0, 0],
                scale: [0.075, 0.075, 1],
                material: 'glow:lorentz',
                castShadow: false,
                layer: 'trajectory',
              },
              {
                id: 'crt-hit-ring',
                kind: 'ring',
                position: [spotXVis, spotYVis, 0],
                rotation: [Math.PI / 2, 0, 0],
                scale: [0.16, 0.16, 1],
                material: 'accent:lorentz',
                castShadow: false,
                layer: 'trajectory',
              }
            );
          } else {
            // Crisp flush phosphor impact glow visible on both inner & outer faces + luminous target ring
            bodies.push(
              {
                id: 'crt-spot-core',
                kind: 'disc',
                position: [screenX - 0.004, spotYVis, 0],
                rotation: [0, -Math.PI / 2, 0],
                scale: [0.068, 0.068, 1],
                material: 'phosphorGlowCore',
                castShadow: false,
                layer: 'trajectory',
              },
              {
                id: 'crt-spot-core-outer',
                kind: 'disc',
                position: [screenX + 0.078, spotYVis, 0],
                rotation: [0, Math.PI / 2, 0],
                scale: [0.068, 0.068, 1],
                material: 'phosphorGlowCore',
                castShadow: false,
                layer: 'trajectory',
              },
              {
                id: 'crt-spot-halo1',
                kind: 'disc',
                position: [screenX - 0.005, spotYVis, 0],
                rotation: [0, -Math.PI / 2, 0],
                scale: [0.165, 0.165, 1],
                material: 'phosphorGlowHalo',
                opacity: 0.46,
                castShadow: false,
                layer: 'trajectory',
              },
              {
                id: 'crt-spot-halo1-outer',
                kind: 'disc',
                position: [screenX + 0.079, spotYVis, 0],
                rotation: [0, Math.PI / 2, 0],
                scale: [0.165, 0.165, 1],
                material: 'phosphorGlowHalo',
                opacity: 0.42,
                castShadow: false,
                layer: 'trajectory',
              },
              {
                id: 'crt-spot-halo2',
                kind: 'disc',
                position: [screenX - 0.006, spotYVis, 0],
                rotation: [0, -Math.PI / 2, 0],
                scale: [0.31, 0.31, 1],
                material: 'phosphorGlowHalo',
                opacity: 0.18,
                castShadow: false,
                layer: 'trajectory',
              },
              {
                id: 'crt-spot-ring',
                kind: 'ring',
                position: [screenX - 0.003, spotYVis, 0],
                rotation: [0, -Math.PI / 2, 0],
                scale: [0.125, 0.125, 1],
                material: 'phosphorGlowCore',
                opacity: 0.85,
                castShadow: false,
                layer: 'measuring',
              }
            );
          }

          if (beamMeta.length > 2) {
            const packetCount = 8;
            for (let k = 0; k < packetCount; k++) {
              const phase = (t * 0.42 + k / packetCount) % 1;
              const idx = Math.min(beamMeta.length - 1, Math.floor(phase * (beamMeta.length - 1)));
              const pt = beamMeta[idx];
              bodies.push({
                id: `crt-pkt-${k}`,
                kind: 'sphere',
                position: [pt.xVis, pt.yVis, 0],
                scale: [0.032, 0.032, 0.032],
                material: 'glow:electron',
                castShadow: false,
                layer: 'micro',
              });
            }
          }
        }

        const vectors: Vector3D[] = [...gun.vectors];

        if (Math.abs(uY) > 5) {
          const eArrowLen = Math.max(0.28, gapVis * 0.78);
          for (let i = 0; i < 4; i++) {
            const fx = plateXStart + ((i + 0.5) / 4) * plateLenVis;
            vectors.push({
              id: `crt-e-${i}`,
              origin: [fx, axisY + (topPositive ? gapVis * 0.4 : -gapVis * 0.4), 0.48],
              dir: [0, topPositive ? -1 : 1, 0],
              length: eArrowLen,
              accent: 'electric',
              label: i === 2 ? '\\vec{E}' : undefined,
              layer: 'fieldVectors',
              thickness: 0.72,
              formula: 'E = \\frac{U_{\\text{y}}}{d}',
              magnitudeText: `${(Math.abs(eField) / 1000).toFixed(2).replace('.', ',')} kV/m`,
              description: 'Homogenes elektrisches Querfeld zwischen den Ablenkplatten (zeigt stets von der positiven zur negativen Platte).',
            });
          }
        }

        if (Math.abs(bCompMt) > 0.02) {
          vectors.push({
            id: 'crt-b-comp',
            origin: [plateMidX, axisY, bCompMt > 0 ? 0.65 : -0.65],
            dir: [0, 0, bCompMt > 0 ? -1 : 1],
            length: 1.2,
            accent: 'magnetic',
            label: '\\vec{B}',
            layer: 'fieldVectors',
            thickness: 0.82,
            formula: 'F_{\\text{L}} = e \\cdot v_0 \\cdot B',
            magnitudeText: `${Math.abs(bCompMt).toFixed(2).replace('.', ',')} mT`,
            description: 'Senkrecht gekreuztes Magnetfeld zur Kompensation der elektrischen Ablenkung (Wien-Bedingung).',
          });
        }

        if (beamActive && beamMeta.length > 3) {
          const probePhase = (t * 0.24) % 1;
          const pIdx = Math.max(1, Math.min(beamMeta.length - 2, Math.floor(probePhase * (beamMeta.length - 1))));
          const pm = beamMeta[pIdx];
          const probePos: Vec3 = [pm.xVis, pm.yVis, 0];

          const vxLen = 0.72;
          const vyLen = Math.max(-0.75, Math.min(0.75, pm.vyRatio * 1.15));
          const vMag = Math.hypot(vxLen, vyLen);
          const fElN = CONST.e * Math.abs(eField);
          const fLN = CONST.e * vx0 * Math.abs(bCompMt * 1e-3);

          vectors.push(
            {
              id: 'crt-vec-vx',
              origin: probePos,
              dir: [1, 0, 0],
              length: vxLen,
              accent: 'motion',
              label: '\\vec{v}_x',
              layer: 'kinematicVectors',
              thickness: 0.92,
              formula: 'v_x = v_0 \\cdot \\cos\\alpha_0 = \\text{konst.}',
              magnitudeText: `${(vx0 / 1e7).toFixed(2).replace('.', ',')} · 10⁷ m/s`,
              description: 'Horizontale Geschwindigkeitskomponente: bleibt im Querfeld konstant, weil keine Kraft in x-Richtung wirkt.',
            },
            {
              id: 'crt-vec-v',
              origin: probePos,
              dir: [vxLen / vMag, vyLen / vMag, 0],
              length: vMag,
              accent: 'electron',
              label: '\\vec{v}',
              layer: 'kinematicVectors',
              detailOnly: true,
              thickness: 0.96,
              formula: '\\vec{v} = \\vec{v}_x + \\vec{v}_y',
              magnitudeText: `${(Math.hypot(vx0, vx0 * pm.vyRatio) / 1e7).toFixed(2).replace('.', ',')} · 10⁷ m/s`,
              description: 'Resultierender Geschwindigkeitsvektor tangential zur Elektronenbahn (Superposition aus v_x und v_y).',
            }
          );

          if (Math.abs(vyLen) > 0.06) {
            vectors.push({
              id: 'crt-vec-vy',
              origin: probePos,
              dir: [0, Math.sign(vyLen), 0],
              length: Math.abs(vyLen),
              accent: 'motion',
              label: '\\vec{v}_y',
              layer: 'kinematicVectors',
              thickness: 0.92,
              formula: 'v_y(t) = \\frac{e \\cdot U_{\\text{y}}}{m_{\\text{e}} \\cdot d} \\cdot t',
              magnitudeText: `${((vx0 * pm.vyRatio) / 1e6).toFixed(2).replace('.', ',')} · 10⁶ m/s`,
              description: 'Vertikale Geschwindigkeitskomponente: wächst im Plattenkondensator linear an und bleibt im feldfreien Raum konstant.',
            });
          }

          if (pm.inPlates && Math.abs(uY) > 5) {
            vectors.push({
              id: 'crt-vec-fel',
              origin: probePos,
              dir: [0, topPositive ? 1 : -1, 0],
              length: Math.min(0.85, 0.28 + Math.abs(uY) / 550),
              accent: 'forceEl',
              label: '\\vec{F}_{\\text{el}}',
              layer: 'forceVectors',
              thickness: 1.0,
              formula: 'F_{\\text{el}} = e \\cdot \\frac{U_{\\text{y}}}{d}',
              magnitudeText: `${(fElN * 1e15).toFixed(2).replace('.', ',')} · 10⁻¹⁵ N`,
              description: 'Elektrische Kraft auf das negativ geladene Elektron: wirkt entgegen dem E-Feld zur positiv geladenen Platte.',
            });
          }
          if (pm.inPlates && Math.abs(bCompMt) > 0.02) {
            vectors.push({
              id: 'crt-vec-fl',
              origin: probePos,
              dir: [0, bCompMt > 0 ? -1 : 1, 0],
              length: Math.min(0.85, 0.26 + Math.abs(bCompMt) * 0.9),
              accent: 'lorentz',
              label: '\\vec{F}_{\\text{L}}',
              layer: 'forceVectors',
              thickness: 1.0,
              formula: 'F_{\\text{L}} = e \\cdot v_x \\cdot B',
              magnitudeText: `${(fLN * 1e15).toFixed(2).replace('.', ',')} · 10⁻¹⁵ N`,
              description: 'Magnetische Lorentzkraft (Linke-Hand-Regel für Elektronen): kompensiert die elektrische Ablenkung.',
            });
          }
        }

        const trails: Trail3D[] = [
          {
            id: 'crt-ref-axis',
            points: [
              [plateXStart - 0.3, axisY, 0],
              [screenX - 0.01, axisY, 0],
            ],
            accent: 'neutral',
            layer: 'measuring',
          },
          {
            id: 'crt-screen-cross-v',
            points: [
              [screenX - 0.002, axisY - 1.2, 0],
              [screenX - 0.002, axisY + 1.2, 0],
            ],
            accent: 'neutral',
            layer: 'measuring',
          },
          {
            id: 'crt-screen-cross-h',
            points: [
              [screenX - 0.002, axisY, -1.2],
              [screenX - 0.002, axisY, 1.2],
            ],
            accent: 'neutral',
            layer: 'measuring',
          },
        ];

        if (beamActive) {
          trails.push({
            id: 'crt-beam',
            points: beamPts,
            accent: collided ? 'lorentz' : 'electron',
            layer: 'trajectory',
          });
          if (!collided) {
            // Crisp screen impact marker crosshair + horizontal y_ges measurement line to scale
            trails.push(
              {
                id: 'crt-impact-cross-v',
                points: [
                  [screenX - 0.002, spotYVis - 0.2, 0],
                  [screenX - 0.002, spotYVis + 0.2, 0],
                ],
                accent: 'forceEl',
                layer: 'measuring',
              },
              {
                id: 'crt-impact-cross-h',
                points: [
                  [screenX - 0.002, spotYVis, -0.2],
                  [screenX - 0.002, spotYVis, 0.2],
                ],
                accent: 'forceEl',
                layer: 'measuring',
              },
              {
                id: 'crt-impact-y-gauge',
                points: [
                  [screenX - 0.002, axisY, 0.24],
                  [screenX - 0.002, spotYVis, 0.24],
                ],
                accent: 'electric',
                layer: 'measuring',
              }
            );
          }
          if (!collided && Math.abs(yExitM) > 1e-4 && Math.abs(entryDeg) < 0.5) {
            trails.push({
              id: 'crt-virtual-tangent',
              points: [
                [plateMidX, axisY, 0],
                [plateXEnd, yExitVis, 0],
              ],
              accent: 'electric',
              layer: 'measuring',
              detailOnly: true,
            });
          }
        }

        const annotations: Annotation3D[] = [
          ...gun.annotations,
          {
            id: 'ann-plates',
            position: [plateMidX + 0.15, axisY + gapVis * 0.5 + 0.62, 0],
            title: `Ablenkkondensator ($l = ${plateLenCm.toFixed(1).replace('.', ',')}\\,\\text{cm},\\; d = ${dCm.toFixed(1).replace('.', ',')}\\,\\text{cm}$)`,
            detail: `Homogenes Querfeld $E = ${(eField / 1000).toFixed(1).replace('.', ',')}\\,\\text{kV/m}$ beschleunigt die Elektronen senkrecht zur Strahlachse auf eine Parabelbahn.${collided ? ' Achtung: Strahl prallt auf die Platte!' : ''}`,
            focusPresetId: 'plates',
          },
          {
            id: 'ann-screen',
            position: [screenX, axisY + 1.48, 0],
            title: 'Fluoreszenzschirm (Messraster)',
            detail: 'Hinter den Platten wirkt $\\vec{F}_{\\text{el}} = \\vec{0}$ — der Strahl fliegt geradlinig tangential bis zur Leuchtschicht weiter.',
            focusPresetId: 'screen',
          },
        ];

        return {
          experimentId: 'em-braun',
          time: t,
          bodies,
          vectors,
          trails,
          annotations,
          statusBadge: !beamActive
            ? { label: 'Kathode kalt (U_H < 2,2 V)', detail: 'Kein Elektronenstrahl', tone: 'neutral' }
            : collided
              ? { label: 'Plattenkontakt!', detail: 'Strahl trifft Ablenkplatte vor Schirm', tone: 'alert' }
              : { label: 'Strahl trifft Leuchtschirm', detail: `y_Schirm = ${(yScreenM * 100).toFixed(2).replace('.', ',')} cm`, tone: 'ok' },
          cameraPresets: [
            { id: 'overview', label: 'Gesamt', position: [0.25, 3.15, 11.2], target: [0.0, axisY, 0] },
            { id: 'gun', label: 'Glühkathode', position: [-2.85, axisY + 0.28, 1.55], target: [-3.35, axisY, 0] },
            { id: 'plates', label: 'Ablenkplatten', position: [plateMidX, axisY + 0.55, 2.85], target: [plateMidX, axisY, 0] },
            { id: 'screen', label: 'Leuchtschirm', position: [5.45, axisY + 0.45, 2.35], target: [screenX, axisY, 0] },
          ],
          coordinateLegend: {
            xAxis: '+x: Strahlachse (l)',
            yAxis: '+y: Ablenkung (d)',
            zAxis: '+z: Querachse',
          },
          view2D: {
            kind: 'beamCrossSection',
            title: '2D-Längsschnitt Elektronenablenkröhre (Parabel & Tangente durch x = l/2)',
            variant: 'braun',
            braun: {
              uAccel: uB,
              uDeflect: uY,
              plateDCm: dCm,
              plateLenCm,
              screenDistCm: 14,
              yEndCm: yExitM * 100,
              yScreenCm: yScreenM * 100,
              collided,
              heaterOn: beamActive,
            },
          },
          plot: {
            title: collided ? 'Plattenkollision: Strahl trifft positive Platte' : 'Elektronenbahn y(x) — Parabel & Tangente',
            xLabel: 'x [cm]',
            yLabel: 'y [cm]',
            xMin: 0,
            xMax: plateLenCm + 14,
            yMin: -Math.max(4, dCm * 0.8),
            yMax: Math.max(4, dCm * 0.8),
            cursorX: plateLenCm,
            series: [
              { id: 'crt-y', label: 'Bahn y(x) [cm]', accent: collided ? 'lorentz' : 'electron', points: plotPts },
              {
                id: 'plate-hi',
                label: 'Obere Platte (+d/2)',
                accent: 'electric',
                points: [
                  [0, dCm * 0.5],
                  [plateLenCm, dCm * 0.5],
                ],
              },
              {
                id: 'plate-lo',
                label: 'Untere Platte (−d/2)',
                accent: 'electric',
                points: [
                  [0, -dCm * 0.5],
                  [plateLenCm, -dCm * 0.5],
                ],
              },
            ],
          },
          readouts: [
            { label: 'Strahltempo $v_0$', value: (v0 / 1e7).toFixed(2).replace('.', ','), unit: '· 10⁷ m/s', accent: 'motion' },
            { label: 'Ablenkung $y_1$ ($x = l$)', value: (yExitM * 100).toFixed(2).replace('.', ','), unit: 'cm', accent: collided ? 'lorentz' : 'electron' },
            { label: 'Schirmtreffer $y_{\\text{ges}}$', value: collided ? 'Kollision' : (yScreenM * 100).toFixed(2).replace('.', ','), unit: collided ? `bei ${collideXCm.toFixed(1)} cm` : 'cm', accent: collided ? 'lorentz' : 'forceEl' },
            { label: 'Durchflugzeit $t$', value: (tTransitS * 1e9).toFixed(2).replace('.', ','), unit: 'ns', accent: 'electric' },
          ],
          causalStepIndex: !beamActive ? 0 : collided ? 2 : 3,
          statusText: !beamActive
            ? 'Heizspannung $U_{\\text{H}} < 2{,}2\\,\\text{V}$: Glühkathode zu kalt — kein glühelektrischer Effekt, kein Elektronenstrahl.'
            : collided
              ? `Grenzfall Plattenkollision: Strahl trifft bei $x = ${collideXCm.toFixed(1).replace('.', ',')}\\,\\text{cm}$ die Platte ($|y| \\ge \\frac{d}{2}$). Erhöhe $U_{\\text{B}}$ oder senke $U_{\\text{y}}$.`
              : `Glühelektrischer Effekt aktiv ($U_{\\text{H}} = ${uHeater.toFixed(1).replace('.', ',')}\\,\\text{V}$) · $v_0 = ${(v0 / 1e7).toFixed(2).replace('.', ',')} \\cdot 10^7\\,\\text{m/s}$${relActive ? ` ($\\gamma = ${gammaRel.toFixed(4).replace('.', ',')}$)` : ''} · $y_{\\text{ges}} = ${(yScreenM * 100).toFixed(2).replace('.', ',')}\\,\\text{cm}$.`,
          metrics: { v0, yEndCm: yExitM * 100, collided: collided ? 1 : 0, uHeater, gamma: gammaRel, beta: v0 / CONST.c },
        };
      }

      // =====================================================================
      // FADENSTRAHLROHR (e/m) MIT VOLLSTÄNDIGER ELEKTRONENKANONE, GLÜHEFFEKT,
      // SPIEGELSKALA, HELMHOLTZ-SPULENPAAR, 3D-HELIX & WIEN-FILTER
      // =====================================================================
      if (variant === 'fadenstrahl') {
        const uHeater = num(params, 'heaterV', 6.3);
        const beamActive = uHeater >= 2.2;
        const uB = num(params, 'uAccel', 220);
        const bMt = num(params, 'bField', 1.4);
        const helixDeg = num(params, 'helixAngle', 0);
        const setupMode = str(params, 'beamMode', bool(params, 'wienFilter', false) ? 'wien' : 'circle');
        const eWien = num(params, 'eWien', 12000);
        const relActive = str(params, 'relMode', 'classical') === 'relativistic' || str(params, '__fidelity', 'ideal') === 'real';

        const gammaRel = relActive ? lorentzGammaFromVoltage(uB) : 1.0;
        const v0 = relActive ? relativisticVelocityFromVoltage(uB) : classicalVelocityFromVoltage(uB);
        const pTotal = relActive ? relativisticMomentumFromVoltage(uB) : CONST.m_e * v0;
        const bT = bMt * 1e-3;
        const helixRad = (helixDeg * Math.PI) / 180;
        const vPar = v0 * Math.sin(helixRad);
        const rM = (pTotal * Math.cos(helixRad)) / (CONST.e * Math.max(1e-5, bT));
        const rCm = rM * 100;
        const pitchCm = ((2 * Math.PI * gammaRel * CONST.m_e * vPar) / (CONST.e * Math.max(1e-5, bT))) * 100;
        const vWien = eWien / Math.max(1e-5, bT);
        const rScene = Math.max(0.32, Math.min(1.48, rCm * 0.25));

        const cy = 2.18;
        const bulbR = 1.66;
        // Electron gun is RIGIDLY MOUNTED inside the glass bulb — it NEVER floats or shifts with U_B or B!
        const gunAxisY = setupMode === 'wien' ? cy : setupMode === 'massSpec' ? cy - 0.85 : 1.06;
        const gunCathodeX = setupMode === 'wien' ? -1.78 : setupMode === 'massSpec' ? -1.65 : -0.58;

        // Full articulated Electron Gun (Glühkathode + Glüheffekt-Wolke + Wehnelt + Lochblenden-Anode)
        const fsGun = buildElectronGun({
          idPrefix: 'fs-gun',
          cathodeX: gunCathodeX,
          axisY: gunAxisY,
          axisZ: 0,
          heaterV: uHeater,
          uAccel: uB,
          time: t,
          scale: 0.44,
        });

        const gunExitX = fsGun.anodeExitX;
        const circleCenterY = gunAxisY + rScene;

        const bodies: SceneBody3D[] = [
          { id: 'fs-base', kind: 'box', position: [0, 0.08, 0], scale: [5.8, 0.16, 4.6], material: 'bakeliteDark', layer: 'apparatus' },
          ...buildPowerBase('fs-pwr', -2.0, 1.75, 1.2, 0.65),
          { id: 'fs-post-fl', kind: 'box', position: [-1.45, 0.48, 1.48], scale: [0.18, 0.64, 0.26], material: 'darkSteel', layer: 'apparatus' },
          { id: 'fs-post-fr', kind: 'box', position: [1.45, 0.48, 1.48], scale: [0.18, 0.64, 0.26], material: 'darkSteel', layer: 'apparatus' },
          { id: 'fs-post-bl', kind: 'box', position: [-1.45, 0.48, -1.48], scale: [0.18, 0.64, 0.26], material: 'darkSteel', layer: 'apparatus' },
          { id: 'fs-post-br', kind: 'box', position: [1.45, 0.48, -1.48], scale: [0.18, 0.64, 0.26], material: 'darkSteel', layer: 'apparatus' },
          { id: 'fs-bulb-neck', kind: 'cylinder', position: [0, 0.34, 0], scale: [0.36, 0.38, 0.36], material: 'bakeliteDark', layer: 'apparatus' },
          // Rigid internal ceramic/glass mounting stem anchoring the fixed electron gun to the bulb neck!
          { id: 'fs-gun-stem', kind: 'cylinder', position: [gunCathodeX - 0.18, (0.48 + gunAxisY - 0.14) * 0.5, 0], scale: [0.055, Math.max(0.2, gunAxisY - 0.54), 0.055], material: 'ceramicWhite', layer: 'apparatus' },
          { id: 'fs-gun-foot', kind: 'box', position: [(gunCathodeX - 0.18) * 0.5, 0.49, 0], scale: [Math.abs(gunCathodeX - 0.18) + 0.12, 0.06, 0.08], material: 'darkSteel', layer: 'apparatus' },
          { id: 'helm-f', kind: 'helix', position: [0, cy, 1.48], rotation: [Math.PI / 2, 0, 0], scale: [2.05, 0.24, 2.05], material: 'brushedCopper', geo: { turns: 8, tubeRadius: 0.04 }, layer: 'apparatus' },
          { id: 'helm-b', kind: 'helix', position: [0, cy, -1.48], rotation: [Math.PI / 2, 0, 0], scale: [2.05, 0.24, 2.05], material: 'brushedCopper', geo: { turns: 8, tubeRadius: 0.04 }, layer: 'apparatus' },
          {
            id: 'fs-bulb',
            kind: 'sphere',
            position: [0, cy, 0],
            scale: [1.72, 1.72, 1.72],
            material: 'labGlass',
            castShadow: false,
            layer: 'housing',
            autoFade: { focusPoint: [gunCathodeX, gunAxisY, 0], nearDist: 1.5, farDist: 4.4, minOpacity: 0.14 },
          },
          // Delicate thin glass silhouette ring (no thick opaque belt obstructing the electron beam!)
          {
            id: 'fs-bulb-rim-xy',
            kind: 'helix',
            position: [0, cy, 0],
            rotation: [Math.PI / 2, 0, 0],
            scale: [1.72, 0.004, 1.72],
            material: 'labGlassRim',
            geo: { turns: 1, tubeRadius: 0.008 },
            opacity: 0.22,
            castShadow: false,
            layer: 'housing',
          },
          { id: 'fs-scale-bar', kind: 'box', position: [gunExitX, cy, -0.35], scale: [0.12, 2.65, 0.03], material: 'enamelSilver', layer: 'measuring' },
          ...([-1.0, -0.5, 0, 0.5, 1.0].map((dy, idx) => ({
            id: `fs-tick-${idx}`,
            kind: 'box' as const,
            position: [gunExitX + 0.1, cy + dy, -0.33] as Vec3,
            scale: [0.16, 0.02, 0.02] as Vec3,
            material: 'brass' as const,
            layer: 'measuring' as const,
          }))),
          ...fsGun.bodies,
        ];

        const trails: Trail3D[] = [];
        // Left-Hand Rule for electrons (q = -e): v along +x, B along +z => F_L = (-e)(+x × +z) = +y (upward circle!)
        const vectors: Vector3D[] = [
          ...fsGun.vectors,
          { id: 'fs-b', origin: [0, cy, -0.85], dir: [0, 0, 1], length: 1.45, accent: 'magnetic', label: '\\vec{B}', layer: 'fieldVectors', formula: 'B = \\left(\\frac{4}{5}\\right)^{3/2} \\mu_0 \\frac{N \\cdot I}{R}', magnitudeText: `${bMt.toFixed(1).replace('.', ',')} mT`, description: 'Nahezu homogenes Magnetfeld des Helmholtz-Spulenpaars (zeigt nach +z → Linke-Hand-Regel krümmt Elektronen nach oben).' },
        ];

        let hitGlassWall = false;
        let wienMatched = false;

        if (setupMode === 'wien') {
          bodies.push(
            { id: 'wien-top', kind: 'box', position: [0.2, cy + 0.72, 0], scale: [1.9, 0.07, 1.05], material: 'brushedAlu', layer: 'apparatus' },
            { id: 'wien-bot', kind: 'box', position: [0.2, cy - 0.72, 0], scale: [1.9, 0.07, 1.05], material: 'brushedAlu', layer: 'apparatus' },
            { id: 'wien-pol-top', kind: 'box', position: [0.2, cy + 0.77, 0.5], scale: [1.7, 0.025, 0.06], material: 'enamelRed', layer: 'apparatus' },
            { id: 'wien-pol-bot', kind: 'box', position: [0.2, cy - 0.77, 0.5], scale: [1.7, 0.025, 0.06], material: 'enamelBlue', layer: 'apparatus' },
            { id: 'wien-exit-slit', kind: 'apertureDisk', position: [1.32, cy, 0], rotation: [0, 0, Math.PI / 2], scale: [0.75, 0.06, 0.75], material: 'darkSteel', geo: { innerRadius: 0.16 }, layer: 'apparatus' }
          );
          const mismatch = (v0 - vWien) / Math.max(1e5, vWien);
          wienMatched = Math.abs(mismatch) < 0.08;
          if (beamActive) {
            const pts: Vec3[] = [];
            for (let i = 0; i <= 26; i++) {
              const u = i / 26;
              const x = gunExitX + u * (1.42 - gunExitX);
              const y = cy + Math.max(-0.62, Math.min(0.62, mismatch * u * u * 1.25));
              pts.push([x, y, 0]);
            }
            trails.push({ id: 'wien-beam', points: pts, accent: wienMatched ? 'forceEl' : 'electron' });
          }
          vectors.push(
            { id: 'wien-e', origin: [0.2, cy + 0.62, 0.52], dir: [0, -1, 0], length: 1.05, accent: 'electric', label: '\\vec{E}', layer: 'fieldVectors', formula: 'E = \\frac{U}{d}', description: 'Homogenes Querfeld im Wien-Filter senkrecht zum B-Feld.' },
            { id: 'wien-fel', origin: [0.2, cy, 0], dir: [0, 1, 0], length: 0.62, accent: 'forceEl', label: '\\vec{F}_{\\text{el}}', layer: 'forceVectors', formula: 'F_{\\text{el}} = e \\cdot E', description: 'Elektrische Kraft auf das Elektron im Wien-Filter.' },
            { id: 'wien-fl', origin: [0.2, cy, 0], dir: [0, -1, 0], length: 0.62 * Math.min(1.6, v0 / Math.max(1e5, vWien)), accent: 'lorentz', label: '\\vec{F}_{\\text{L}}', layer: 'forceVectors', formula: 'F_{\\text{L}} = e \\cdot v \\cdot B', description: 'Lorentzkraft entgegen F_el — exakt kompensiert für v = E/B.' }
          );
        } else if (setupMode === 'massSpec') {
          const r12 = Math.min(0.95, rScene * 0.78);
          const r14 = Math.min(1.14, r12 * (14 / 12));
          if (beamActive) {
            const pts12: Vec3[] = [];
            const pts14: Vec3[] = [];
            for (let i = 0; i <= 40; i++) {
              const ang = (i / 40) * Math.PI;
              pts12.push([gunExitX + r12 * Math.sin(ang), gunAxisY + r12 * (1 - Math.cos(ang)), 0]);
              pts14.push([gunExitX + r14 * Math.sin(ang), gunAxisY + r14 * (1 - Math.cos(ang)), 0]);
            }
            trails.push(
              { id: 'iso-12', points: pts12, accent: 'electron' },
              { id: 'iso-14', points: pts14, accent: 'electric' }
            );
          }
          bodies.push(
            { id: 'ms-det', kind: 'box', position: [gunExitX - 0.06, cy + 0.35, 0], scale: [0.08, 2.1, 0.72], material: 'darkSteel', layer: 'apparatus' },
            { id: 'ms-hit12', kind: 'disc', position: [gunExitX, gunAxisY + 2 * r12, 0], rotation: [0, Math.PI / 2, 0], scale: [0.085, 0.085, 1], material: 'glow:electron', castShadow: false },
            { id: 'ms-hit14', kind: 'disc', position: [gunExitX, gunAxisY + 2 * r14, 0], rotation: [0, Math.PI / 2, 0], scale: [0.085, 0.085, 1], material: 'glow:electric', castShadow: false }
          );
        } else if (beamActive) {
          // Circular or 3D helical beam launching TANGENTIALLY from the FIXED anode hole (gunExitX, gunAxisY, 0)!
          // Stops cleanly on the inner glass wall (bulbR = 1.66) if B is too weak or helix reaches front glass!
          const ringPts: Vec3[] = [];
          const turns = helixDeg > 2 ? 2.5 : 1.0;
          const N = 96;
          for (let i = 0; i <= N; i++) {
            const u = i / N;
            const ang = u * Math.PI * 2 * turns - Math.PI / 2;
            const px = gunExitX + rScene * Math.cos(ang);
            const py = circleCenterY + rScene * Math.sin(ang);
            const pz = helixDeg > 2 ? u * 1.45 * Math.min(1, helixDeg / 30) : 0;
            const distFromBulbCenter = Math.hypot(px, py - cy, pz);
            if (i > 3 && distFromBulbCenter >= bulbR) {
              hitGlassWall = true;
              const sWall = bulbR / distFromBulbCenter;
              ringPts.push([px * sWall, cy + (py - cy) * sWall, pz * sWall]);
              break;
            }
            ringPts.push([px, py, pz]);
          }
          trails.push({ id: 'e-circle', points: ringPts, accent: 'electron' });
          if (hitGlassWall && ringPts.length > 1) {
            bodies.push({
              id: 'fs-glass-hit',
              kind: 'sphere',
              position: ringPts[ringPts.length - 1],
              scale: [0.075, 0.075, 0.075],
              material: 'phosphorGlowCore',
              layer: 'micro',
              castShadow: false,
            });
          }
          const lastIdx = Math.max(1, ringPts.length - 1);
          const phaseIdx = Math.min(lastIdx - 1, Math.floor(((t * 0.65) % 1) * lastIdx));
          const pNow = ringPts[phaseIdx];
          const pNext = ringPts[Math.min(lastIdx, phaseIdx + 1)];
          const tx = pNext[0] - pNow[0];
          const ty = pNext[1] - pNow[1];
          const tz = pNext[2] - pNow[2];
          bodies.push({ id: 'e-pulse', kind: 'sphere', position: pNow, scale: [0.055, 0.055, 0.055], material: 'glow:electron', layer: 'micro', castShadow: false });
          vectors.push(
            { id: 'fs-v', origin: pNow, dir: [tx, ty, tz], length: 0.62, accent: 'motion', label: '\\vec{v}', layer: 'kinematicVectors', formula: 'v_0 = \\sqrt{\\frac{2 e U_{\\text{B}}}{m_{\\text{e}}}}', description: 'Bahngeschwindigkeit der Elektronen (Betrag bleibt im B-Feld konstant).' },
            { id: 'fs-fl', origin: pNow, dir: [gunExitX - pNow[0], circleCenterY - pNow[1], 0], length: 0.58, accent: 'lorentz', label: '\\vec{F}_{\\text{L}}', layer: 'forceVectors', formula: 'F_{\\text{L}} = e \\cdot v_\\perp \\cdot B = \\frac{m_{\\text{e}} v_\\perp^2}{r}', description: 'Lorentzkraft senkrecht zu v und B wirkt als Zentripetalkraft zum Bahn-Mittelpunkt.' }
          );
        }

        const rCurve: Array<[number, number]> = [];
        for (let bm = 0.6; bm <= 3.0; bm += 0.1) {
          rCurve.push([bm, ((pTotal * Math.cos(helixRad)) / (CONST.e * bm * 1e-3)) * 100]);
        }

        return {
          experimentId: 'em-fadenstrahl',
          time: t,
          bodies,
          vectors,
          trails,
          annotations: [
            ...fsGun.annotations,
            { id: 'ann-helm', position: [0, cy + 2.08, 1.48], title: 'Helmholtz-Spulenpaar', detail: 'Zwei parallele Spulen im Abstand $d = R$ erzeugen ein nahezu homogenes Magnetfeld $\\vec{B}$ senkrecht zur Bahnebene.' },
            { id: 'ann-scale', position: [0.22, cy + 0.95, -0.35], title: 'Spiegelskala ($d = 2r$)', detail: 'Parallaxefreie Ablesung des Kreisdurchmessers im Restgas (Neon/Wasserstoff leuchtet durch Elektronenstoß-Anregung).', focusPresetId: 'scale' },
          ],
          cameraPresets: [
            { id: 'overview', label: 'Gesamt', position: [4.8, 3.6, 6.2], target: [0, cy, 0] },
            { id: 'gun', label: 'Elektronenkanone', position: [gunCathodeX + 0.9, gunAxisY + 0.4, 2.0], target: [gunCathodeX + 0.15, gunAxisY, 0] },
            { id: 'scale', label: 'Kreisbahn & Skala', position: [0.4, cy + 0.3, 4.2], target: [0, cy, 0] },
          ],
          plot: {
            title: 'Kreisbahnradius r(B) = m·v_⊥ / (e·B)',
            xLabel: 'Flussdichte B [mT]',
            yLabel: 'Radius r [cm]',
            xMin: 0.6,
            xMax: 3.0,
            yMin: 0,
            yMax: Math.max(10, rCm * 1.6),
            cursorX: bMt,
            series: [{ id: 'r-b', label: 'r(B) [cm]', accent: 'electron', points: rCurve }],
          },
          coordinateLegend: { xAxis: '+x: Bahnebene', yAxis: '+y: Bahnebene', zAxis: '+z: Magnetfeldachse (B)' },
          statusBadge: !beamActive
            ? { label: 'Kathode kalt (U_H < 2,2 V)', detail: 'Keine thermische Emission', tone: 'neutral' }
            : setupMode === 'wien'
              ? wienMatched
                ? { label: 'Passiert unabgelenkt (v ≈ E/B)', detail: 'F_el = F_L kompensiert', tone: 'ok' }
                : { label: 'Strahl abgelenkt (Blende blockt)', detail: 'v₀ ≠ E/B', tone: 'warn' }
              : setupMode === 'massSpec'
                ? { label: 'Isotopentrennung aktiv', detail: '¹²C vs. ¹⁴C (r ∝ m)', tone: 'ok' }
                : hitGlassWall
                  ? { label: 'Strahl trifft Glaswand', detail: 'B erhöhen oder U_B senken', tone: 'warn' }
                  : { label: helixDeg > 2 ? '3D-Schraubenbahn aktiv' : 'Geschlossene Kreisbahn', detail: `r = ${rCm.toFixed(2).replace('.', ',')} cm`, tone: 'ok' },
          readouts: [
            { label: 'Kreisradius $r$', value: beamActive ? rCm.toFixed(2).replace('.', ',') : '–', unit: 'cm', accent: 'electron' },
            { label: setupMode === 'massSpec' ? 'Isotopen-Abstand' : helixDeg > 2 ? 'Ganghöhe $h$' : 'Tempo $v_0$', value: setupMode === 'massSpec' ? `${(2 * rCm * (2 / 12)).toFixed(2).replace('.', ',')}` : helixDeg > 2 ? pitchCm.toFixed(2).replace('.', ',') : (v0 / 1e6).toFixed(2).replace('.', ','), unit: setupMode === 'massSpec' || helixDeg > 2 ? 'cm' : '· 10⁶ m/s', accent: 'motion' },
            { label: 'Spez. Ladung $\\frac{e}{m_{\\text{e}}}$', value: '1,759 · 10¹¹', unit: 'C/kg', accent: 'magnetic' },
            { label: 'Wien-Tempo $v = \\frac{E}{B}$', value: (vWien / 1e6).toFixed(2).replace('.', ','), unit: '· 10⁶ m/s', accent: 'electric' },
          ],
          causalStepIndex: !beamActive ? 0 : setupMode === 'wien' || setupMode === 'massSpec' ? 3 : 2,
          statusText: !beamActive
            ? 'Heizspannung $U_{\\text{H}} < 2{,}2\\,\\text{V}$: Glühkathode zu kalt — kein glühelektrischer Effekt, kein Fadenstrahl.'
            : setupMode === 'massSpec'
              ? 'Massenspektrometer: $^{12}\\text{C}$ (blau) und $^{14}\\text{C}$ (gelb) treffen bei gleichem $v = \\frac{E}{B}$ getrennt auf ($r \\propto m$).'
              : setupMode === 'wien'
                ? `Wien-Filter: $v_{\\text{Wien}} = ${(vWien / 1e6).toFixed(2).replace('.', ',')} \\cdot 10^6\\,\\text{m/s}$ vs. $v_0 = ${(v0 / 1e6).toFixed(2).replace('.', ',')} \\cdot 10^6\\,\\text{m/s}$.`
                : helixDeg > 2
                  ? `Schräger Eintritt ($${helixDeg}^\\circ$): 3D-Schraubenbahn mit Radius $r = ${rCm.toFixed(2).replace('.', ',')}\\,\\text{cm}$ und Ganghöhe $h = ${pitchCm.toFixed(2).replace('.', ',')}\\,\\text{cm}$.`
                  : `Fadenstrahlrohr ($U_{\\text{H}} = ${uHeater.toFixed(1).replace('.', ',')}\\,\\text{V}$): $r = ${rCm.toFixed(2).replace('.', ',')}\\,\\text{cm}$, $\\frac{e}{m_{\\text{e}}} = \\frac{2 U_{\\text{B}}}{B^2 r^2}$.`,
          metrics: { rCm, v0, vWien, helixDeg, uHeater, gamma: gammaRel },
        };
      }

      // =====================================================================
      // ZYKLOTRON (Echte SI-Dynamik: Klassisch / Relativistisch festes f / Synchrozyklotron)
      // =====================================================================
      const cfg = getCycCfg(params);
      const mc = cfg.particle.m0 * CONST.c;
      const pNow = Math.hypot(cycPx, cycPz);
      const gamma = cfg.cycMode === 'classical' ? 1.0 : Math.sqrt(1 + (pNow / mc) * (pNow / mc));
      const vx = cycPx / (gamma * cfg.particle.m0);
      const vz = cycPz / (gamma * cfg.particle.m0);
      const vMag = Math.hypot(vx, vz);
      const beta = vMag / CONST.c;
      const eKinMeV =
        cfg.cycMode === 'classical'
          ? (0.5 * cfg.particle.m0 * vMag * vMag) / (CONST.e * 1e6)
          : ((gamma - 1) * cfg.particle.m0 * CONST.c * CONST.c) / (CONST.e * 1e6);
      const rPhysM = Math.hypot(cycX, cycZ);
      const fInstMHz = cfg.cycMode === 'synchro' ? cfg.f0MHz / gamma : cfg.f0MHz;
      const fParticleMHz = cfg.f0MHz / gamma;

      // Actual instantaneous RF voltage sign cos(phi_RF)
      const rfCos = Math.cos(cycPhiRf);
      const rfSign = rfCos >= 0 ? 1 : -1;
      const cycXVis = cycX * CYC_VIS_SCALE;
      const cycZVis = cycZ * CYC_VIS_SCALE;

      const bodies: SceneBody3D[] = [
        { id: 'cyc-base', kind: 'cylinder', position: [0, 0.14, 0], scale: [3.55, 0.28, 3.55], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'cyc-pole-bot', kind: 'cylinder', position: [0, 0.56, 0], scale: [2.85, 0.52, 2.85], material: 'ironCore', layer: 'apparatus' },
        { id: 'cyc-coil-bot', kind: 'torus', position: [0, 0.62, 0], rotation: [Math.PI / 2, 0, 0], scale: [3.05, 3.05, 0.24], material: 'brushedCopper', layer: 'apparatus' },
        { id: 'cyc-coil-top', kind: 'torus', position: [0, 2.48, 0], rotation: [Math.PI / 2, 0, 0], scale: [3.05, 3.05, 0.2], material: 'brushedCopper', layer: 'housing', autoFade: { focusPoint: [0, 1.5, 0], nearDist: 2.0, farDist: 5.5, minOpacity: 0.18 } },
        { id: 'cyc-pole-top-rim', kind: 'torus', position: [0, 2.38, 0], rotation: [Math.PI / 2, 0, 0], scale: [2.85, 2.85, 0.055], material: 'labGlassRim', castShadow: false, layer: 'housing' },
        { id: 'cyc-yoke-1', kind: 'cylinder', position: [-3.25, 1.45, -1.6], scale: [0.16, 2.35, 0.16], material: 'darkSteel', layer: 'apparatus' },
        { id: 'cyc-yoke-2', kind: 'cylinder', position: [3.25, 1.45, -1.6], scale: [0.16, 2.35, 0.16], material: 'darkSteel', layer: 'apparatus' },
        { id: 'cyc-yoke-3', kind: 'cylinder', position: [-3.25, 1.45, 1.6], scale: [0.16, 2.35, 0.16], material: 'darkSteel', layer: 'apparatus' },
        { id: 'cyc-yoke-4', kind: 'cylinder', position: [3.25, 1.45, 1.6], scale: [0.16, 2.35, 0.16], material: 'darkSteel', layer: 'apparatus' },
        { id: 'cyc-source', kind: 'cylinder', position: [0, 1.32, 0], scale: [0.14, 0.42, 0.14], material: 'tungstenHot', layer: 'apparatus' },
        { id: 'dee-left', kind: 'box', position: [-1.46, 1.5, 0], scale: [2.56, 0.34, 4.8], material: 'translucent:magnetic', layer: 'housing' },
        { id: 'dee-right', kind: 'box', position: [1.46, 1.5, 0], scale: [2.56, 0.34, 4.8], material: 'translucent:magnetic', layer: 'housing' },
        { id: 'cyc-rf-l', kind: 'cylinder', position: [-3.05, 1.5, 0], rotation: [0, 0, Math.PI / 2], scale: [0.08, 1.1, 0.08], material: rfSign > 0 ? 'enamelRed' : 'enamelBlue', layer: 'apparatus' },
        { id: 'cyc-rf-r', kind: 'cylinder', position: [3.05, 1.5, 0], rotation: [0, 0, Math.PI / 2], scale: [0.08, 1.1, 0.08], material: rfSign > 0 ? 'enamelBlue' : 'enamelRed', layer: 'apparatus' },
        { id: 'cyc-rf-iso-l', kind: 'cylinder', position: [-3.3, 1.5, 0], rotation: [0, 0, Math.PI / 2], scale: [0.15, 0.24, 0.15], material: 'ceramicWhite', layer: 'apparatus' },
        { id: 'cyc-rf-iso-r', kind: 'cylinder', position: [3.3, 1.5, 0], rotation: [0, 0, Math.PI / 2], scale: [0.15, 0.24, 0.15], material: 'ceramicWhite', layer: 'apparatus' },
        { id: 'cyc-deflector', kind: 'box', position: [2.65, 1.5, 1.35], rotation: [0, -0.45, 0], scale: [0.88, 0.36, 0.08], material: 'brass', layer: 'apparatus' },
        { id: 'cyc-port', kind: 'hollowCylinder', position: [2.95, 1.5, 1.95], rotation: [Math.PI / 2, 0, -0.55], scale: [0.22, 0.72, 0.22], material: 'enamelSilver', geo: { innerRadius: 0.7 }, layer: 'apparatus' },
        { id: 'cyc-rim', kind: 'hollowCylinder', position: [0, 1.5, 0], scale: [2.95, 0.42, 2.95], material: 'brushedCopper', geo: { innerRadius: 0.94 }, layer: 'apparatus' },
        { id: 'cyc-proton', kind: 'sphere', position: [cycXVis, 1.5, cycZVis], scale: [0.13, 0.13, 0.13], material: cycPhaseDephased ? 'glow:lorentz' : 'glow:positive', layer: 'micro' },
      ];

      const tNs = cycTPhys * 1e9;
      const modeTitle =
        cfg.cycMode === 'classical'
          ? 'Klassisch (m = m₀, f_HF = f₀)'
          : cfg.cycMode === 'synchro'
            ? 'Synchrozyklotron (f_HF = f₀ / γ nachgeführt)'
            : 'Relativistisch (festes f_HF = f₀)';

      return {
        experimentId: 'em-cyclotron',
        time: t,
        bodies,
        vectors: [
          {
            id: 'cyc-e-hf',
            origin: [rfSign * -0.14, 1.5, 0.65],
            dir: [rfSign, 0, 0],
            length: Math.max(0.18, 0.56 * Math.abs(rfCos)),
            accent: 'electric',
            label: '\\vec{E}_{\\text{HF}}',
            layer: 'fieldVectors',
            formula: 'U(t) = U_0 \\cos(2\\pi f_{\\text{HF}} t)',
            magnitudeText: `${(cfg.uDeeMV * rfCos).toFixed(1).replace('.', ',')} MV`,
            description: 'Reales Hochfrequenz-Wechselfeld im Spalt zwischen den Duanten.',
          },
          {
            id: 'cyc-v',
            origin: [cycXVis, 1.5, cycZVis],
            dir: [vx, 0, vz],
            length: 0.72,
            accent: 'motion',
            label: '\\vec{v}',
            layer: 'kinematicVectors',
            formula: 'r = \\frac{\\gamma m_0 v}{q B}',
            magnitudeText: `${beta.toFixed(3).replace('.', ',')} c`,
            description: `Teilchengeschwindigkeit (${cfg.particle.name}): E_kin = ${eKinMeV.toFixed(1).replace('.', ',')} MeV.`,
          },
          {
            id: 'cyc-fl',
            origin: [cycXVis, 1.5, cycZVis],
            dir: [-vz, 0, vx],
            length: 0.56,
            accent: 'lorentz',
            label: '\\vec{F}_{\\text{L}}',
            layer: 'forceVectors',
            formula: 'F_{\\text{L}} = q \\cdot v \\cdot B',
            magnitudeText: `γ = ${gamma.toFixed(3).replace('.', ',')}`,
            description: 'Lorentzkraft senkrecht zur Bahn hält das Teilchen auf Halbkreisen mit Radius r = p/(qB).',
          },
          {
            id: 'cyc-b',
            origin: [0, 2.75, 0],
            dir: [0, -1, 0],
            length: 0.95,
            accent: 'magnetic',
            label: '\\vec{B}',
            layer: 'fieldVectors',
            thickness: 0.82,
            formula: 'f_{\\text{Zyk}} = \\frac{q B}{2\\pi \\gamma m_0}',
            magnitudeText: `${cfg.bT.toFixed(2).replace('.', ',')} T`,
            description: 'Homogenes Magnetfeld senkrecht zur Bahnebene der Duanten.',
          },
        ],
        trails: [{ id: 'cyc-spiral', points: cycTrail, accent: cycPhaseDephased ? 'lorentz' : 'positive' }],
        annotations: [
          { id: 'ann-cyc-gap', position: [0, 2.0, 0], title: `HF-Spalt ($f_{\\text{HF}} = ${fInstMHz.toFixed(2).replace('.', ',')}\\,\\text{MHz}$)`, detail: `Wechselspannung $U(t) = ${cfg.uDeeMV.toFixed(0)}\\,\\text{MV} \\cdot \\cos(\\phi_{\\text{HF}})$ — kein automatisches Umschalten.` },
          { id: 'ann-cyc-dee', position: [-1.8, 1.9, 0], title: 'Duant (Faraday-Käfig)', detail: `Teilchenumlauf $f_{\\text{Teilchen}} = ${fParticleMHz.toFixed(2).replace('.', ',')}\\,\\text{MHz}$ im homogenen Feld $B = ${cfg.bT.toFixed(2).replace('.', ',')}\\,\\text{T}$.` },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.4, 6.2, 6.2], target: [0, 1.4, 0] },
          { id: 'top', label: 'Draufsicht', position: [0, 7.6, 0.01], target: [0, 1.5, 0] },
          { id: 'gap', label: 'Spalt Detail', position: [0, 3.0, 3.2], target: [0, 1.5, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Spaltachse', yAxis: '+y: B-Feldachse', zAxis: '+z: Duanten-Achse' },
        statusBadge:
          cfg.cycMode === 'relativistic' && cycPhaseDephased
            ? { label: 'Außer Phase (Relativität!)', detail: `f_Teilchen = ${fParticleMHz.toFixed(1).replace('.', ',')} MHz < f_HF → Abbremsung`, tone: 'alert' }
            : cfg.cycMode === 'synchro'
              ? { label: 'Synchrozyklotron synchron', detail: `f_HF nachgeführt auf ${fInstMHz.toFixed(2).replace('.', ',')} MHz`, tone: 'ok' }
              : cfg.cycMode === 'classical'
                ? { label: 'Klassisch in Phase', detail: `f_HF = f₀ = ${cfg.f0MHz.toFixed(2).replace('.', ',')} MHz konstant`, tone: 'ok' }
                : { label: 'Phase driftet (γ steigt)', detail: `Δf = ${(cfg.f0MHz - fParticleMHz).toFixed(2).replace('.', ',')} MHz`, tone: 'warn' },
        plot: {
          title: 'Relativistischer Lorentzfaktor γ(t) = m(v) / m₀',
          xLabel: 'Zeit t [ns]',
          yLabel: 'Lorentzfaktor γ',
          xMin: Math.max(0, tNs - 600),
          xMax: Math.max(600, tNs),
          yMin: 0.98,
          yMax: Math.max(1.3, cycMaxGamma * 1.12),
          series: [{ id: 'gam', label: 'γ(t) = m(v)/m₀', accent: 'lorentz', points: cycGammaHist }],
        },
        readouts: [
          { label: 'Energie $E_{\\text{kin}}$', value: eKinMeV.toFixed(1).replace('.', ','), unit: 'MeV', accent: 'positive' },
          { label: 'Lorentz $\\gamma$ ($\\beta$)', value: `${gamma.toFixed(3).replace('.', ',')} (${beta.toFixed(2).replace('.', ',')} c)`, unit: '', accent: 'lorentz' },
          { label: 'Bahnradius $r$', value: (rPhysM * 100).toFixed(1).replace('.', ','), unit: 'cm', accent: 'motion' },
          { label: '$f_{\\text{HF}}$ / $f_{\\text{Teilchen}}$', value: `${fInstMHz.toFixed(2).replace('.', ',')} / ${fParticleMHz.toFixed(2).replace('.', ',')}`, unit: 'MHz', accent: 'electric' },
        ],
        causalStepIndex: cycPhaseDephased ? 3 : gamma > 1.08 ? 3 : 1,
        statusText: `${modeTitle} · ${cfg.particle.name}: $E_{\\text{kin}} = ${eKinMeV.toFixed(1).replace('.', ',')}\\,\\text{MeV}$, $\\gamma = ${gamma.toFixed(3).replace('.', ',')}$, $r = ${(rPhysM * 100).toFixed(1).replace('.', ',')}\\,\\text{cm}$.${cycPhaseDephased ? ' Das Teilchen geriet real außer Phase und wird im HF-Spalt abgebremst!' : ''}`,
        metrics: { beta, gamma, rNow: rPhysM, eKinMeV, f0MHz: cfg.f0MHz, fInstMHz, dephased: cycPhaseDephased ? 1 : 0 },
      };
    },
  };
}

/** 1.5 RC Auf-/Entladung, Smartphone-Akku (Li-Ion), Kamera-Blitz & RL Selbstinduktion (echter MNA-Solver, Endlos-Zyklus & bewegte Ladungsträger!) */
export function createRCRLRuntime(): ExperimentRuntime {
  let t = 0;
  let elements: CircuitElement[] = [];
  let histU: Array<[number, number]> = [];
  let histI: Array<[number, number]> = [];
  let lastU = 0;
  let lastI = 0;
  let spikeFlash = 0;
  let xenonFlash = 0;
  let carrierPhase = 0;
  let lastSwitch = true;
  let lastMode = 'RC';
  let lastSource = 'lab';

  const getEffectiveParams = (params: ParamValues) => {
    const mode = str(params, 'circuitType', 'RC');
    const sourceModel = str(params, 'sourceModel', 'lab'); // 'lab' | 'liion' | 'flash'
    const autoCycle = bool(params, 'autoCycle', false);
    const u0Raw = num(params, 'voltage', 12);
    const rOhm = num(params, 'resistance', 100);
    const cMf = num(params, 'capacitanceMf', 10);
    const lH = num(params, 'inductanceH', 2.0);
    const manualClosed = bool(params, 'switchClosed', true);

    // Realistic internal resistance for Li-Ion Smartphone battery (R_i = 12 Ω demo scaled) vs ideal PSU vs flash charger
    const rInternal = sourceModel === 'liion' ? 18 : sourceModel === 'flash' ? 8 : 0;
    const u0 = sourceModel === 'liion' ? Math.min(4.2, Math.max(3.0, u0Raw)) : u0Raw;
    const rEff = rOhm + rInternal;
    const tau = mode === 'RC' ? rEff * cMf * 1e-3 : lH / Math.max(1, rEff);

    // Continuous endless auto-cycle switching cleanly every ~3.4·tau (clamped 1.4..5.2 s) for uninterrupted observation!
    const halfCycleS = Math.max(1.4, Math.min(5.2, tau * 3.4));
    const closed = autoCycle ? Math.floor(t / halfCycleS) % 2 === 0 : manualClosed;

    return { mode, sourceModel, autoCycle, u0, rOhm, rInternal, rEff, cMf, lH, closed, tau, halfCycleS };
  };

  const buildElements = (params: ParamValues): CircuitElement[] => {
    const cfg = getEffectiveParams(params);
    const realMode = str(params, '__fidelity', 'ideal') === 'real';
    if (cfg.mode === 'RC') {
      return [
        { id: 'V1', type: 'voltage', nodeA: 1, nodeB: 0, value: cfg.u0, internalResistanceOhm: realMode ? 0.5 : 1e-4, prevVoltage: cfg.u0, prevCurrent: 0 },
        { id: 'SW1', type: 'switch', nodeA: 1, nodeB: 2, value: 0, closed: cfg.closed, prevVoltage: 0, prevCurrent: 0 },
        { id: 'SW_DIS', type: 'switch', nodeA: 2, nodeB: 0, value: 0, closed: !cfg.closed, prevVoltage: 0, prevCurrent: 0 },
        { id: 'R1', type: 'resistor', nodeA: 2, nodeB: 3, value: cfg.rEff, prevVoltage: 0, prevCurrent: 0 },
        { id: 'C1', type: 'capacitor', nodeA: 3, nodeB: 0, value: cfg.cMf * 1e-3, prevVoltage: 0, prevCurrent: 0 },
      ];
    }
    return [
      { id: 'V1', type: 'voltage', nodeA: 1, nodeB: 0, value: cfg.u0, internalResistanceOhm: realMode ? 0.5 : 1e-4, prevVoltage: cfg.u0, prevCurrent: 0 },
      { id: 'SW1', type: 'switch', nodeA: 1, nodeB: 2, value: 0, closed: cfg.closed, prevVoltage: 0, prevCurrent: 0 },
      { id: 'R1', type: 'resistor', nodeA: 2, nodeB: 3, value: cfg.rEff, prevVoltage: 0, prevCurrent: 0 },
      { id: 'L1', type: 'inductor', nodeA: 3, nodeB: 0, value: cfg.lH, windingResistanceOhm: realMode ? 1.2 : 0, prevVoltage: 0, prevCurrent: 0 },
      { id: 'Rglow', type: 'resistor', nodeA: 3, nodeB: 0, value: 2200, prevVoltage: 0, prevCurrent: 0 },
    ];
  };

  return {
    reset(params) {
      t = 0;
      const cfg = getEffectiveParams(params);
      elements = buildElements(params);
      lastSwitch = cfg.closed;
      lastMode = cfg.mode;
      lastSource = cfg.sourceModel;
      histU = [[0, 0]];
      histI = [[0, 0]];
      lastU = 0;
      lastI = 0;
      spikeFlash = 0;
      xenonFlash = 0;
      carrierPhase = 0;
    },
    step(dt, params) {
      const cfg = getEffectiveParams(params);

      if (cfg.mode !== lastMode || cfg.sourceModel !== lastSource || elements.length === 0) {
        this.reset(params);
        return;
      }
      if (lastSwitch && !cfg.closed && cfg.mode === 'RL') {
        spikeFlash = 1.0;
      }
      if (lastSwitch && !cfg.closed && cfg.mode === 'RC' && cfg.sourceModel === 'flash' && lastU > cfg.u0 * 0.35) {
        xenonFlash = 1.0;
      }
      lastSwitch = cfg.closed;

      const realMode = str(params, '__fidelity', 'ideal') === 'real';
      for (const el of elements) {
        if (el.id === 'V1') {
          el.value = cfg.u0;
          el.internalResistanceOhm = realMode ? 0.5 : 1e-4;
        }
        if (el.id === 'SW1') el.closed = cfg.closed;
        if (el.id === 'SW_DIS') el.closed = !cfg.closed;
        if (el.id === 'R1') el.value = cfg.rEff;
        if (el.id === 'C1') el.value = cfg.cMf * 1e-3;
        if (el.id === 'L1') {
          el.value = cfg.lH;
          el.windingResistanceOhm = realMode ? 1.2 : 0;
        }
      }

      const res = stepCircuitMNA(elements, 4, t, dt);
      t += dt;
      lastU = res.nodeVoltages[3] ?? 0;
      lastI = cfg.mode === 'RL' ? (res.branchCurrents['L1'] ?? res.branchCurrents['R1'] ?? 0) : (res.branchCurrents['R1'] ?? 0);
      spikeFlash = Math.max(0, spikeFlash - dt * 1.8);
      xenonFlash = Math.max(0, xenonFlash - dt * 2.4);
      // Integrate live current into charge-carrier drift phase along the circuit wires!
      carrierPhase += Math.max(-1.6, Math.min(1.6, lastI * 2.4)) * dt;

      histU.push([t, Math.max(-28, Math.min(28, lastU))]);
      histI.push([t, lastI * 100]);
      if (histU.length > 260) {
        histU.shift();
        histI.shift();
      }
    },
    snapshot(params) {
      const cfg = getEffectiveParams(params);
      const { mode, sourceModel, autoCycle, u0, rInternal, rEff, cMf, lH, closed, tau } = cfg;
      const chargeFrac = Math.max(0, Math.min(1, Math.abs(lastU) / Math.max(0.5, u0)));
      const socPct = chargeFrac * 100;
      const uKl = closed ? Math.max(0, u0 - rInternal * Math.abs(lastI)) : lastU;
      const energyMj =
        mode === 'RC' ? 0.5 * (cMf * 1e-3) * lastU * lastU * 1000 : 0.5 * lH * lastI * lastI * 1000;

      const wireLoop: Vec3[] = [
        [-2.75, 0.36, 1.15],
        [-0.95, 0.36, 1.15],
        [1.15, 0.36, 1.15],
        [2.65, 0.36, 1.15],
        [2.65, 0.36, -1.15],
        [1.15, 0.36, -1.15],
        [-2.75, 0.36, -1.15],
        [-2.75, 0.36, 1.15],
      ];

      const bodies: SceneBody3D[] = [
        // Heavy bakelite circuit breadboard base flush at y = 0
        { id: 'rc-board', kind: 'box', position: [0, 0.1, 0], scale: [7.8, 0.2, 4.6], material: 'bakeliteDark', layer: 'apparatus' },
        // SPDT copper knife switch assembly: pivot post + Charging contact + Discharging contact + animated blade
        { id: 'rc-sw-base', kind: 'box', position: [-0.95, 0.26, 1.15], scale: [1.18, 0.12, 0.52], material: 'ceramicWhite', layer: 'apparatus' },
        { id: 'rc-sw-piv', kind: 'cylinder', position: [-1.35, 0.42, 1.15], scale: [0.075, 0.22, 0.075], material: 'brass', layer: 'apparatus' },
        { id: 'rc-sw-c1', kind: 'cylinder', position: [-0.55, 0.42, 1.15], scale: [0.068, 0.22, 0.068], material: 'enamelRed', layer: 'apparatus' },
        { id: 'rc-sw-c2', kind: 'cylinder', position: [-1.35, 0.42, 0.72], scale: [0.068, 0.22, 0.068], material: 'enamelBlue', layer: 'apparatus' },
        {
          id: 'rc-sw-blade',
          kind: 'box',
          position: [-0.95, closed ? 0.5 : 0.72, 1.15],
          rotation: [0, 0, closed ? 0 : 0.55],
          scale: [0.88, 0.06, 0.12],
          material: closed ? 'brushedCopper' : 'brass',
          layer: 'apparatus',
        },
        {
          id: 'rc-sw-knob',
          kind: 'sphere',
          position: [-0.52, closed ? 0.54 : 0.96, 1.15],
          scale: [0.09, 0.09, 0.09],
          material: closed ? 'glow:motion' : 'enamelBlue',
          layer: 'apparatus',
        },
        // Precision ceramic power resistor with brass end caps & color-code tolerance bands!
        { id: 'rc-res-stand-l', kind: 'cylinder', position: [0.46, 0.38, 1.15], scale: [0.06, 0.36, 0.06], material: 'brass', layer: 'apparatus' },
        { id: 'rc-res-stand-r', kind: 'cylinder', position: [1.84, 0.38, 1.15], scale: [0.06, 0.36, 0.06], material: 'brass', layer: 'apparatus' },
        { id: 'rc-res-body', kind: 'cylinder', position: [1.15, 0.62, 1.15], rotation: [0, 0, Math.PI / 2], scale: [0.19, 1.24, 0.19], material: 'ceramicWhite', layer: 'apparatus' },
        { id: 'rc-res-cap-l', kind: 'cylinder', position: [0.53, 0.62, 1.15], rotation: [0, 0, Math.PI / 2], scale: [0.21, 0.14, 0.21], material: 'brass', layer: 'apparatus' },
        { id: 'rc-res-cap-r', kind: 'cylinder', position: [1.77, 0.62, 1.15], rotation: [0, 0, Math.PI / 2], scale: [0.21, 0.14, 0.21], material: 'brass', layer: 'apparatus' },
        { id: 'rc-res-band-1', kind: 'cylinder', position: [0.84, 0.62, 1.15], rotation: [0, 0, Math.PI / 2], scale: [0.2, 0.08, 0.2], material: 'enamelRed', layer: 'apparatus' },
        { id: 'rc-res-band-2', kind: 'cylinder', position: [1.06, 0.62, 1.15], rotation: [0, 0, Math.PI / 2], scale: [0.2, 0.08, 0.2], material: 'darkSteel', layer: 'apparatus' },
        { id: 'rc-res-band-3', kind: 'cylinder', position: [1.28, 0.62, 1.15], rotation: [0, 0, Math.PI / 2], scale: [0.2, 0.08, 0.2], material: 'enamelBlue', layer: 'apparatus' },
        // Banana probe terminals on board corners
        ...buildBananaPost('rc-bp-1', 2.65, 0.2, 1.15, 'pos'),
        ...buildBananaPost('rc-bp-2', 2.65, 0.2, -1.15, 'neg'),
      ];

      // Source apparatus tailored cleanly to sourceModel (Lab PSU vs. Smartphone Li-Ion Battery Pack vs. Flash HV Charger!)
      if (sourceModel === 'liion') {
        bodies.push(
          // Sleek aluminum-framed Smartphone Li-Ion battery cell + segmented SoC LED gauge!
          { id: 'bat-frame', kind: 'box', position: [-2.75, 0.72, 0.5], scale: [1.05, 1.0, 1.85], material: 'brushedAlu', layer: 'apparatus' },
          { id: 'bat-cell', kind: 'box', position: [-2.75, 0.72, 0.5], scale: [0.96, 0.92, 1.76], material: 'darkSteel', layer: 'apparatus' },
          { id: 'bat-pos-cap', kind: 'box', position: [-2.75, 1.24, 1.15], scale: [0.36, 0.08, 0.24], material: 'enamelRed', layer: 'apparatus' },
          { id: 'bat-neg-cap', kind: 'box', position: [-2.75, 1.24, -0.15], scale: [0.36, 0.08, 0.24], material: 'enamelBlue', layer: 'apparatus' }
        );
        // 4 live State-of-Charge (SoC) indicator segments on top of the smartphone battery!
        for (let b = 0; b < 4; b++) {
          const lit = socPct >= (b + 1) * 22;
          bodies.push({
            id: `bat-led-${b}`,
            kind: 'box',
            position: [-2.75, 1.23, 0.14 + b * 0.24],
            scale: [0.46, 0.04, 0.16],
            material: lit ? (b === 0 && socPct < 30 ? 'glow:lorentz' : 'glow:motion') : 'bakeliteDark',
            layer: 'measuring',
          });
        }
      } else {
        bodies.push(
          { id: 'rc-psu', kind: 'box', position: [-2.75, 0.74, 1.05], scale: [1.08, 1.08, 0.96], material: 'darkSteel', layer: 'apparatus' },
          { id: 'rc-psu-face', kind: 'box', position: [-2.75, 0.78, 1.54], scale: [0.96, 0.9, 0.04], material: 'brushedAlu', layer: 'apparatus' },
          { id: 'rc-psu-dial', kind: 'cylinder', position: [-2.75, 0.92, 1.59], rotation: [Math.PI / 2, 0, 0], scale: [0.16, 0.1, 0.16], material: 'brass', layer: 'apparatus' },
          ...buildBananaPost('rc-psu-p', -2.45, 0.2, 1.62, 'pos'),
          ...buildBananaPost('rc-psu-n', -3.05, 0.2, 1.62, 'neg')
        );
      }

      if (mode === 'RC') {
        const eFillH = Math.max(0.06, chargeFrac * 0.68);
        bodies.push(
          // Precision lab capacitor on ceramic pedestals with dynamic E-field density + live +/- plate charges!
          { id: 'rc-cap-ped-l', kind: 'cylinder', position: [0.5, 0.4, -1.15], scale: [0.09, 0.4, 0.09], material: 'ceramicWhite', layer: 'apparatus' },
          { id: 'rc-cap-ped-r', kind: 'cylinder', position: [1.8, 0.4, -1.15], scale: [0.09, 0.4, 0.09], material: 'ceramicWhite', layer: 'apparatus' },
          { id: 'rc-cap-top', kind: 'box', position: [1.15, 1.44, -1.15], scale: [1.85, 0.1, 1.25], material: 'brushedAlu', layer: 'apparatus' },
          { id: 'rc-cap-bot', kind: 'box', position: [1.15, 0.62, -1.15], scale: [1.85, 0.1, 1.25], material: 'brushedAlu', layer: 'apparatus' },
          { id: 'rc-cap-e', kind: 'box', position: [1.15, 0.68 + eFillH * 0.5, -1.15], scale: [1.62, eFillH, 1.04], material: 'translucent:electric', layer: 'housing' }
        );
        // Surface charge markers scaling with live U_C(t)!
        const qDots = Math.round(chargeFrac * 6);
        for (let q = 0; q < qDots; q++) {
          const xq = 0.45 + (qDots > 1 ? (q / (qDots - 1)) * 1.4 : 0.7);
          bodies.push(
            { id: `rc-qp-${q}`, kind: 'sphere', position: [xq, 1.37, -0.78], scale: [0.045, 0.045, 0.045], material: 'glow:positive', layer: 'micro' },
            { id: `rc-qn-${q}`, kind: 'sphere', position: [xq, 0.69, -0.78], scale: [0.045, 0.045, 0.045], material: 'glow:electron', layer: 'micro' }
          );
        }
        // Photoflash Xenon glass tube when sourceModel === 'flash'!
        if (sourceModel === 'flash') {
          bodies.push(
            { id: 'flash-refl', kind: 'box', position: [-1.25, 1.05, -1.35], scale: [1.35, 0.52, 0.14], material: 'brushedAlu', layer: 'apparatus' },
            { id: 'flash-tube', kind: 'cylinder', position: [-1.25, 1.05, -1.15], rotation: [0, 0, Math.PI / 2], scale: [0.14, 1.2, 0.14], material: 'labGlass', layer: 'housing' },
            { id: 'flash-arc', kind: 'cylinder', position: [-1.25, 1.05, -1.15], rotation: [0, 0, Math.PI / 2], scale: [0.075, 1.06, 0.075], material: xenonFlash > 0.12 ? 'tungstenHot' : 'darkSteel', layer: 'apparatus' }
          );
        }
      } else {
        bodies.push(
          // Wound copper inductor + laminated iron core + brass bobbin flanges
          { id: 'rl-flange-l', kind: 'cylinder', position: [0.15, 0.98, -1.15], rotation: [0, 0, Math.PI / 2], scale: [0.54, 0.08, 0.54], material: 'brass', layer: 'apparatus' },
          { id: 'rl-flange-r', kind: 'cylinder', position: [2.15, 0.98, -1.15], rotation: [0, 0, Math.PI / 2], scale: [0.54, 0.08, 0.54], material: 'brass', layer: 'apparatus' },
          { id: 'rl-coil', kind: 'helix', position: [1.15, 0.98, -1.15], rotation: [0, 0, Math.PI / 2], scale: [0.46, 2.0, 0.46], material: 'brushedCopper', geo: { turns: 14, tubeRadius: 0.075 }, layer: 'apparatus' },
          { id: 'rl-core', kind: 'cylinder', position: [1.15, 0.98, -1.15], rotation: [0, 0, Math.PI / 2], scale: [0.24, 2.28, 0.24], material: 'ironCore', layer: 'apparatus' },
          // Detailed glass Glimmlampe parallel to coil with brass socket + dual internal electrodes!
          { id: 'glow-sock', kind: 'cylinder', position: [-1.4, 0.52, -1.15], scale: [0.22, 0.64, 0.22], material: 'brass', layer: 'apparatus' },
          { id: 'glow-el-l', kind: 'cylinder', position: [-1.48, 1.1, -1.15], scale: [0.025, 0.36, 0.025], material: 'enamelSilver', layer: 'apparatus' },
          { id: 'glow-el-r', kind: 'cylinder', position: [-1.32, 1.1, -1.15], scale: [0.025, 0.36, 0.025], material: 'enamelSilver', layer: 'apparatus' },
          { id: 'glow-lamp-bulb', kind: 'sphere', position: [-1.4, 1.16, -1.15], scale: [0.34, 0.44, 0.34], material: 'labGlass', layer: 'housing' },
          { id: 'glow-lamp-core', kind: 'sphere', position: [-1.4, 1.14, -1.15], scale: [0.16, 0.2, 0.16], material: spikeFlash > 0.12 ? 'tungstenHot' : 'darkSteel', layer: 'apparatus' }
        );
      }

      // Animated microscopic charge carriers drifting along the 3D circuit wires at exact velocity ∝ I(t)!
      bodies.push(
        ...buildWireLoopCarriers(
          'rc-q',
          wireLoop,
          14,
          carrierPhase,
          Math.abs(lastI) > 0.004 ? 'glow:electron' : 'ceramicWhite',
          0.048
        )
      );

      const rcVectors: Vector3D[] = [];
      if (mode === 'RC' && Math.abs(lastU) > 0.15) {
        rcVectors.push({
          id: 'rc-e-field',
          origin: [1.15, 1.35, -1.15],
          dir: [0, lastU >= 0 ? -1 : 1, 0],
          length: Math.min(0.64, 0.14 + chargeFrac * 0.5),
          accent: 'electric',
          label: '\\vec{E}',
          layer: 'fieldVectors',
          formula: 'U_{\\text{C}}(t) = U_0 \\left(1 - e^{-t/(RC)}\\right)',
          magnitudeText: `U_C = ${lastU.toFixed(2).replace('.', ',')} V`,
          description: 'Elektrisches Feld im Kondensator wächst exponentiell beim Laden und fällt beim Entladen ab.',
        });
      } else if (mode === 'RL' && Math.abs(lastI) > 0.002) {
        rcVectors.push({
          id: 'rl-b-field',
          origin: [0.35, 0.98, -1.15],
          dir: [1, 0, 0],
          length: Math.min(1.5, 0.3 + Math.abs(lastI) * 8),
          accent: 'magnetic',
          label: '\\vec{B}',
          layer: 'fieldVectors',
          formula: 'U_{\\text{ind}} = -L \\cdot \\dot{I}(t)',
          magnitudeText: `I = ${(lastI * 1000).toFixed(1).replace('.', ',')} mA`,
          description: 'Magnetisches Feld in der Spule speichert Energie W_mag = ½·L·I² und widersetzt sich jeder Stromänderung.',
        });
      }

      const sourceLabel =
        sourceModel === 'liion'
          ? 'Smartphone-Akku (Li-Ion)'
          : sourceModel === 'flash'
            ? 'Kamera-Blitz (Xenon)'
            : 'Labor-Netzteil';

      return {
        experimentId: 'em-rc-rl',
        time: t,
        bodies,
        vectors: rcVectors,
        trails: [
          {
            id: 'rc-wire',
            points: wireLoop,
            accent: Math.abs(lastI) > 0.004 ? 'motion' : closed ? 'electric' : 'neutral',
          },
        ],
        annotations: [
          {
            id: 'ann-rc-sw',
            position: [-0.95, 1.05, 1.15],
            title: autoCycle
              ? `Auto-Zyklus: ${closed ? 'Laden' : 'Entladen'}`
              : closed
                ? 'Umschalter: Laden / Ein'
                : 'Umschalter: Entladen / Aus',
            detail:
              mode === 'RL'
                ? 'Beim schnellen Öffnen erzeugt die Spule eine hohe Selbstinduktionsspitze — die Glimmlampe blitzt auf!'
                : `Im RC-Kreis bestimmt $\\tau = R_{\\text{ges}} \\cdot C = ${tau.toFixed(2).replace('.', ',')}\\,\\text{s}$ die Halbwertszeit $t_{1/2} = \\tau \\cdot \\ln 2$.`,
          },
          {
            id: 'ann-rc-src',
            position: [-2.75, 1.48, 0.8],
            title: sourceLabel,
            detail:
              sourceModel === 'liion'
                ? `Realer Li-Ion-Akku ($U_0 = ${u0.toFixed(1).replace('.', ',')}\\,\\text{V}$, Innenwiderstand $R_{\\text{i}} = ${rInternal}\\,\\Omega$) → Klemmenspannung $U_{\\text{Kl}} = U_0 - R_{\\text{i}} \\cdot I = ${uKl.toFixed(2).replace('.', ',')}\\,\\text{V}$.`
                : sourceModel === 'flash'
                  ? 'Speichert Energie langsam über den Ladewiderstand und entlädt sich beim Auslösen blitzartig in der Xenon-Röhre!'
                  : `Geregelte Gleichspannungsquelle $U_0 = ${u0.toFixed(1).replace('.', ',')}\\,\\text{V}$ am Steckbrett.`,
          },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.5, 4.9, 7.6], target: [0, 0.85, 0] },
          { id: 'storage', label: mode === 'RC' ? 'Kondensator & Ladungen' : 'Spule & Glimmlampe', position: [0.4, 2.2, 1.4], target: [0.2, 0.98, -1.15] },
          { id: 'source', label: sourceModel === 'liion' ? 'Li-Ion Akku' : 'Umschalter & Quelle', position: [-2.2, 2.3, 3.6], target: [-2.0, 0.8, 0.8] },
        ],
        coordinateLegend: { xAxis: '+x: Steckbrett', yAxis: '+y: Aufbauhöhe', zAxis: '+z: Tiefe' },
        view2D: {
          kind: 'schematic',
          title: `2D-DIN-Schaltplan (${mode} · ${sourceLabel}, MNA Live)`,
          voltageV: u0,
          resistanceOhm: rEff,
          capacitanceMf: cMf,
          inductanceH: lH,
          switchClosed: closed,
          hasC: mode === 'RC',
          hasL: mode === 'RL',
          hasMillikan: false,
          hasHall: false,
          uCap: lastU,
          iLoop: Math.abs(lastI),
          bMt: 0,
        },
        plot: (() => {
          const iPeakScaled = Math.ceil((u0 / Math.max(10, rEff)) * 115);
          const rcSpan = Math.max(Math.ceil(u0 * 1.25), iPeakScaled, 5);
          return {
            title: `${sourceLabel}: ${mode === 'RC' ? 'U_C(t)' : 'U_L(t)'} & I(t)`,
            xLabel: 'Zeit t [s]',
            yLabel: 'U [V] / 100·I [A]',
            xMin: Math.max(0, t - 6),
            xMax: Math.max(6, t),
            yMin: mode === 'RL' ? -24 : -rcSpan,
            yMax: mode === 'RL' ? Math.max(16, u0 * 1.35) : rcSpan,
            series: [
              { id: 'u', label: 'Spannung U(t) [V]', accent: 'electric' as const, points: histU },
              { id: 'i', label: '100 · Strom I(t) [A]', accent: 'motion' as const, points: histI },
            ],
          };
        })(),
        readouts: [
          { label: 'Zeitkonstante $\\tau$', value: tau.toFixed(2), unit: 's', accent: 'magnetic' },
          { label: sourceModel === 'liion' ? 'Zellspannung $U_{\\text{C}}$' : 'Knotenspannung $U$', value: lastU.toFixed(2), unit: 'V', accent: 'electric' },
          { label: 'Strom $I(t)$', value: (lastI * 1000).toFixed(1), unit: 'mA', accent: 'motion' },
          sourceModel === 'liion'
            ? { label: 'Ladezustand SoC', value: socPct.toFixed(0), unit: '%', accent: socPct > 75 ? 'forceEl' : 'electric' }
            : sourceModel === 'flash'
              ? { label: 'Blitz-Energie $W$', value: energyMj.toFixed(0), unit: 'mJ', accent: xenonFlash > 0.12 ? 'lorentz' : 'electric' }
              : mode === 'RL'
                ? { label: 'Glimmlampe', value: spikeFlash > 0.12 ? 'ZÜNDET!' : 'aus', unit: '', accent: spikeFlash > 0.12 ? 'lorentz' : 'neutral' }
                : { label: 'Feldenergie $W_{\\text{el}}$', value: energyMj.toFixed(1).replace('.', ','), unit: 'mJ', accent: 'forceEl' },
        ],
        causalStepIndex: spikeFlash > 0.12 || xenonFlash > 0.12 ? 3 : closed ? 1 : 2,
        statusText:
          mode === 'RL' && spikeFlash > 0.12
            ? 'Ausschalt-Selbstinduktionsspitze $U_{\\text{ind}} = -L \\cdot \\dot{I}(t)$ → Glimmlampe zündet hell auf!'
            : sourceModel === 'flash' && xenonFlash > 0.12
              ? `Kamera-Blitz ausgelöst! Kondensator entlädt $W_{\\text{el}} = ${energyMj.toFixed(0)}\\,\\text{mJ}$ blitzartig über die Xenon-Röhre.`
              : `${sourceLabel} (${autoCycle ? 'Endlos-Zyklus aktiv' : closed ? 'Laden' : 'Entladen'}) · $\\tau = ${tau.toFixed(2).replace('.', ',')}\\,\\text{s}$ · $W = ${energyMj.toFixed(1).replace('.', ',')}\\,\\text{mJ}$.`,
        metrics: { uNow: lastU, iNow: lastI, tau, socPct, energyMj, autoCycle: autoCycle ? 1 : 0 },
      };
    },
  };
}

/** 1.6 Elektromagnetische Induktion (3D-Kupferanker-Wechselstromgenerator mit Kohlebürsten & Lastlampe ODER Leiterschleife durch B-Feld!) */
export function createInductionRuntime(): ExperimentRuntime {
  let t = 0;
  let loopCarrierPhase = 0;
  let histPhi: Array<[number, number]> = [];
  let histU: Array<[number, number]> = [];

  return {
    reset() {
      t = 0;
      loopCarrierPhase = 0;
      histPhi = [[0, 0]];
      histU = [[0, 0]];
    },
    step(dt, params) {
      const indMode = str(params, 'indMode', 'generator');
      const freq = num(params, 'freq', 0.8);
      const bMt = num(params, 'bField', 200);
      const turns = num(params, 'turns', 50);
      const areaCm2 = num(params, 'areaCm2', 80);

      t += dt;
      const B = bMt * 1e-3;
      const A = areaCm2 * 1e-4;
      let phi = 0;
      let uInd = 0;

      if (indMode === 'pullLoop') {
        const period = 4.5 / Math.max(0.2, freq);
        const phase = (t % period) / period;
        const xCenter = -3.4 + phase * 6.8;
        const loopHalfW = 0.85;
        const fieldHalfW = 1.5;
        const overlap = Math.max(
          0,
          Math.min(xCenter + loopHalfW, fieldHalfW) - Math.max(xCenter - loopHalfW, -fieldHalfW)
        );
        const fracIn = overlap / (2 * loopHalfW);
        phi = B * A * fracIn;
        const vVis = 6.8 / period;
        // Faraday-Lenz: Entry (dPhi/dt > 0) => U_ind < 0; Fully inside => U_ind = 0; Exit (dPhi/dt < 0) => U_ind > 0
        const entering = xCenter + loopHalfW > -fieldHalfW && xCenter - loopHalfW < -fieldHalfW;
        const exiting = xCenter + loopHalfW > fieldHalfW && xCenter - loopHalfW < fieldHalfW;
        uInd = entering ? -turns * B * (A / (2 * loopHalfW)) * vVis : exiting ? turns * B * (A / (2 * loopHalfW)) * vVis : 0;
      } else {
        const omega = 2 * Math.PI * freq;
        phi = B * A * Math.cos(omega * t);
        uInd = turns * B * A * omega * Math.sin(omega * t);
      }

      loopCarrierPhase += uInd * dt * 0.22;
      histPhi.push([t, phi * 1000]);
      histU.push([t, uInd]);
      if (histPhi.length > 260) {
        histPhi.shift();
        histU.shift();
      }
    },
    snapshot(params) {
      const indMode = str(params, 'indMode', 'generator');
      const freq = num(params, 'freq', 0.8);
      const bMt = num(params, 'bField', 200);
      const turns = num(params, 'turns', 50);
      const areaCm2 = num(params, 'areaCm2', 80);

      const B = bMt * 1e-3;
      const A = areaCm2 * 1e-4;
      const omega = 2 * Math.PI * freq;
      const uMax = turns * B * A * omega;
      const uNow = histU.length > 0 ? histU[histU.length - 1][1] : 0;

      const bodies: SceneBody3D[] = [
        { id: 'ind-base', kind: 'box', position: [0, 0.08, 0], scale: [7.2, 0.16, 3.8], material: 'bakeliteDark', layer: 'apparatus' },
      ];
      const vectors: Vector3D[] = [];
      const trails: Trail3D[] = [];

      if (indMode === 'pullLoop') {
        const period = 4.5 / Math.max(0.2, freq);
        const phase = (t % period) / period;
        const xCenter = -3.4 + phase * 6.8;
        bodies.push(
          // Precision guide rails & sliding carriage
          { id: 'lp-rail-f', kind: 'cylinder', position: [0, 0.24, 0.42], rotation: [0, 0, Math.PI / 2], scale: [0.04, 6.6, 0.04], material: 'enamelSilver', layer: 'apparatus' },
          { id: 'lp-rail-b', kind: 'cylinder', position: [0, 0.24, -0.42], rotation: [0, 0, Math.PI / 2], scale: [0.04, 6.6, 0.04], material: 'enamelSilver', layer: 'apparatus' },
          { id: 'lp-sled', kind: 'box', position: [xCenter, 0.34, 0], scale: [1.1, 0.18, 0.98], material: 'darkSteel', layer: 'apparatus' },
          { id: 'lp-stem', kind: 'cylinder', position: [xCenter, 0.66, 0], scale: [0.06, 0.52, 0.06], material: 'ceramicWhite', layer: 'apparatus' },
          // Finite magnetic field region (N & S pole plates mounted on outer brackets)
          { id: 'bf-zone', kind: 'box', position: [0, 1.65, 0], scale: [3.0, 2.0, 1.4], material: 'translucent:magnetic', layer: 'housing' },
          { id: 'bf-n', kind: 'box', position: [0, 1.65, 0.95], scale: [3.0, 2.0, 0.24], material: 'enamelRed', layer: 'apparatus' },
          { id: 'bf-s', kind: 'box', position: [0, 1.65, -0.95], scale: [3.0, 2.0, 0.24], material: 'enamelBlue', layer: 'apparatus' },
          { id: 'bf-post-f', kind: 'box', position: [0, 0.42, 0.95], scale: [0.45, 0.52, 0.24], material: 'darkSteel', layer: 'apparatus' },
          { id: 'bf-post-b', kind: 'box', position: [0, 0.42, -0.95], scale: [0.45, 0.52, 0.24], material: 'darkSteel', layer: 'apparatus' },
          // Rectangular copper loop sliding horizontally through B-field!
          { id: 'lp-top', kind: 'box', position: [xCenter, 2.35, 0], scale: [1.74, 0.09, 0.09], material: 'brushedCopper', layer: 'apparatus' },
          { id: 'lp-bot', kind: 'box', position: [xCenter, 0.95, 0], scale: [1.74, 0.09, 0.09], material: 'brushedCopper', layer: 'apparatus' },
          { id: 'lp-l', kind: 'box', position: [xCenter - 0.85, 1.65, 0], scale: [0.09, 1.48, 0.09], material: 'brushedCopper', layer: 'apparatus' },
          { id: 'lp-r', kind: 'box', position: [xCenter + 0.85, 1.65, 0], scale: [0.09, 1.48, 0.09], material: 'brushedCopper', layer: 'apparatus' }
        );
        // Animated circulating induced current pulses around loop (stops dead inside B-field when U_ind = 0!)
        const loopPath: Vec3[] = [
          [xCenter - 0.85, 0.95, 0.06],
          [xCenter + 0.85, 0.95, 0.06],
          [xCenter + 0.85, 2.35, 0.06],
          [xCenter - 0.85, 2.35, 0.06],
          [xCenter - 0.85, 0.95, 0.06],
        ];
        bodies.push(
          ...buildWireLoopCarriers(
            'lp-i',
            loopPath,
            10,
            loopCarrierPhase,
            Math.abs(uNow) > 0.02 ? 'glow:electric' : 'ceramicWhite',
            0.044
          )
        );
        vectors.push({
          id: 'lp-v',
          origin: [xCenter, 2.65, 0],
          dir: [1, 0, 0],
          length: 0.9,
          accent: 'motion',
          label: '\\vec{v}',
          layer: 'kinematicVectors',
          formula: 'U_{\\text{ind}} = -N \\cdot \\dot{\\Phi}(t)',
          magnitudeText: `U_ind = ${uNow.toFixed(2).replace('.', ',')} V`,
          description: 'Bewegungsgeschwindigkeit der Leiterschleife durch das begrenzte Magnetfeld.',
        });
        vectors.push({
          id: 'lp-b',
          origin: [0, 1.65, 0.85],
          dir: [0, 0, -1],
          length: 1.5,
          accent: 'magnetic',
          label: '\\vec{B}',
          layer: 'fieldVectors',
          thickness: 0.8,
          formula: '\\Phi = B \\cdot A',
          magnitudeText: `${bMt.toFixed(0)} mT`,
          description: 'Homogenes Magnetfeld zwischen Nord- und Südpol.',
        });
        if (Math.abs(uNow) > 0.01) {
          vectors.push({
            id: 'lp-lenz',
            origin: [xCenter, 1.65, 0.16],
            dir: [-1, 0, 0],
            length: Math.min(1.15, 0.35 + Math.abs(uNow) * 0.45),
            accent: 'lorentz',
            label: '\\vec{F}_{\\text{Lenz}}',
            layer: 'forceVectors',
            thickness: 0.85,
            formula: 'U_{\\text{ind}} = -N \\cdot \\dot{\\Phi}(t)',
            magnitudeText: `U_ind = ${uNow.toFixed(2).replace('.', ',')} V`,
            description: 'Lenzsche Bremskraft entgegen der Bewegung — wirkt sowohl beim Hinein- als auch beim Herausziehen.',
          });
        }
      } else {
        const angle = omega * t;
        const yC = 1.72;
        const rArm = 0.92;
        const armDx = Math.cos(angle) * rArm;
        const armDy = Math.sin(angle) * rArm;
        const lampFrac = uMax > 1e-4 ? Math.abs(uNow) / uMax : 0;
        const lampMat: SceneBody3D['material'] =
          lampFrac > 0.45 ? 'tungstenHot' : lampFrac > 0.16 ? 'tungstenWarm' : 'darkSteel';

        bodies.push(
          // Heavy stator magnet yoke + curved/stepped N & S pole shoes
          { id: 'gen-yoke-b', kind: 'box', position: [0, 0.28, -0.15], scale: [5.0, 0.24, 2.0], material: 'darkSteel', layer: 'apparatus' },
          { id: 'gen-n-back', kind: 'box', position: [-2.25, yC - 0.12, -0.15], scale: [0.55, 2.35, 2.0], material: 'enamelRed', layer: 'apparatus' },
          { id: 'gen-n-shoe', kind: 'box', position: [-1.8, yC, -0.15], scale: [0.42, 1.9, 1.85], material: 'enamelRed', layer: 'apparatus' },
          { id: 'gen-s-back', kind: 'box', position: [2.25, yC - 0.12, -0.15], scale: [0.55, 2.35, 2.0], material: 'enamelBlue', layer: 'apparatus' },
          { id: 'gen-s-shoe', kind: 'box', position: [1.8, yC, -0.15], scale: [0.42, 1.9, 1.85], material: 'enamelBlue', layer: 'apparatus' },
          // Front & rear bearing pedestals supporting steel shaft cleanly
          { id: 'gen-bear-b', kind: 'box', position: [0, yC * 0.5 + 0.08, -1.45], scale: [0.36, yC + 0.2, 0.22], material: 'brushedAlu', layer: 'apparatus' },
          { id: 'gen-bear-f', kind: 'box', position: [0, yC * 0.5 + 0.08, 1.86], scale: [0.36, yC + 0.2, 0.18], material: 'brushedAlu', layer: 'apparatus' },
          { id: 'gen-axle', kind: 'cylinder', position: [0, yC, 0.2], rotation: [Math.PI / 2, 0, 0], scale: [0.068, 3.65, 0.068], material: 'enamelSilver', layer: 'apparatus' },
          // Laminated iron rotor drum core inside copper frame
          { id: 'gen-rotor-core', kind: 'cylinder', position: [0, yC, -0.15], rotation: [Math.PI / 2, 0, angle], scale: [0.36, 1.55, 0.36], material: 'ironCore', layer: 'apparatus' },
          // True 3D multi-turn rectangular copper armature frame (4 distinct conductor bars!)
          { id: 'gen-arm-a', kind: 'box', position: [armDx, yC + armDy, -0.15], rotation: [0, 0, angle], scale: [0.14, 0.22, 1.72], material: 'brushedCopper', layer: 'apparatus' },
          { id: 'gen-arm-b', kind: 'box', position: [-armDx, yC - armDy, -0.15], rotation: [0, 0, angle], scale: [0.14, 0.22, 1.72], material: 'brushedCopper', layer: 'apparatus' },
          { id: 'gen-end-f', kind: 'box', position: [0, yC, 0.68], rotation: [0, 0, angle], scale: [rArm * 2 + 0.14, 0.18, 0.12], material: 'brushedCopper', layer: 'apparatus' },
          { id: 'gen-end-b', kind: 'box', position: [0, yC, -0.98], rotation: [0, 0, angle], scale: [rArm * 2 + 0.14, 0.18, 0.12], material: 'brushedCopper', layer: 'apparatus' },
          // Dual brass slip rings + spring-loaded graphite carbon brushes + ceramic brush holders
          { id: 'gen-ring-1', kind: 'torus', position: [0, yC, 1.18], scale: [0.22, 0.22, 0.14], material: 'brass', layer: 'apparatus' },
          { id: 'gen-ring-2', kind: 'torus', position: [0, yC, 1.48], scale: [0.22, 0.22, 0.14], material: 'brass', layer: 'apparatus' },
          { id: 'gen-brush-1', kind: 'box', position: [-0.36, yC, 1.18], scale: [0.26, 0.12, 0.12], material: 'graphiteDark', layer: 'apparatus' },
          { id: 'gen-brush-2', kind: 'box', position: [0.36, yC, 1.48], scale: [0.26, 0.12, 0.12], material: 'graphiteDark', layer: 'apparatus' },
          { id: 'gen-bhold-1', kind: 'box', position: [-0.62, yC * 0.5 + 0.08, 1.18], scale: [0.18, yC + 0.08, 0.22], material: 'ceramicWhite', layer: 'apparatus' },
          { id: 'gen-bhold-2', kind: 'box', position: [0.62, yC * 0.5 + 0.08, 1.48], scale: [0.18, yC + 0.08, 0.22], material: 'ceramicWhite', layer: 'apparatus' },
          // Output brass banana posts + pulsing incandescent load bulb (flashes at 2·f!)
          ...buildBananaPost('gen-out-1', -1.15, 0.16, 1.42, 'pos'),
          ...buildBananaPost('gen-out-2', 1.15, 0.16, 1.42, 'neg'),
          { id: 'gen-lamp-sock', kind: 'cylinder', position: [2.45, 0.36, 1.35], scale: [0.24, 0.4, 0.24], material: 'brass', layer: 'apparatus' },
          { id: 'gen-lamp-bulb', kind: 'sphere', position: [2.45, 0.74, 1.35], scale: [0.26, 0.3, 0.26], material: 'labGlass', layer: 'housing' },
          { id: 'gen-lamp-fil', kind: 'sphere', position: [2.45, 0.74, 1.35], scale: [0.11, 0.14, 0.11], material: lampMat, layer: 'apparatus' }
        );

        trails.push(
          { id: 'gen-wire-l', points: [[-0.62, 0.45, 1.18], [-1.15, 0.32, 1.42], [2.25, 0.32, 1.42]], accent: 'electric' },
          { id: 'gen-wire-r', points: [[0.62, 0.45, 1.48], [1.15, 0.32, 1.42], [2.45, 0.32, 1.25]], accent: 'motion' }
        );

        vectors.push(
          {
            id: 'gen-b',
            origin: [-1.45, yC, -0.15],
            dir: [1, 0, 0],
            length: 2.9,
            accent: 'magnetic',
            label: '\\vec{B}',
            layer: 'fieldVectors',
            thickness: 0.8,
            formula: 'U_{\\text{ind}}(t) = N \\cdot B \\cdot A \\cdot \\omega \\cdot \\sin(\\omega t)',
            magnitudeText: `${bMt.toFixed(0)} mT`,
            description: 'Magnetfeld zwischen den Statorpolen — die rotierende Spule ändert kontinuierlich den Fluss Φ(t).',
          },
          {
            id: 'gen-va',
            origin: [armDx, yC + armDy, -0.15],
            dir: [-Math.sin(angle), Math.cos(angle), 0],
            length: 0.65,
            accent: 'motion',
            label: '\\vec{v}',
            layer: 'kinematicVectors',
            thickness: 0.75,
            formula: 'v = \\omega \\cdot r',
            description: 'Tangentialgeschwindigkeit des oberen Kupferleiters: Schneidet Feldlinien maximal bei α = 90° / 270°!',
          }
        );
      }

      const yBound = Math.max(2.0, uMax * 1.35);

      return {
        experimentId: 'em-induction',
        time: t,
        bodies,
        vectors,
        trails,
        annotations: [
          {
            id: 'ann-ind',
            position: [0, 2.85, 0],
            title: indMode === 'pullLoop' ? 'Begrenztes Magnetfeld (Faraday-Lenz)' : '3D-Kupferanker & Kohlebürsten-Schleifringe',
            detail:
              indMode === 'pullLoop'
                ? 'Beim Eintauchen ($\\dot{\\Phi}>0$): $-U_{\\text{ind}}$. Vollständig IM Feld ($\\dot{\\Phi}=0$): $U_{\\text{ind}} = 0\\,\\text{V}$! Beim Austreten ($\\dot{\\Phi}<0$): $+U_{\\text{ind}}$.'
                : '$U_{\\text{ind}}(t) = N \\cdot B \\cdot A \\cdot \\omega \\cdot \\sin(\\omega t)$ ist exakt $90^\\circ$ phasenverschoben zum Fluss $\\Phi(t)$; Lastlampe pulsiert mit $2f$!',
          },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.8, 3.6, 7.6], target: [0, 1.5, 0.1] },
          { id: 'core', label: indMode === 'pullLoop' ? 'Magnetspalt & Strom' : 'Rotor & Kohlebürsten', position: [1.8, 2.2, 3.4], target: [0.2, 1.65, 0.6] },
        ],
        coordinateLegend: { xAxis: '+x: Feld-/Bewegungsachse', yAxis: '+y: Höhe', zAxis: '+z: Generatorachse' },
        plot: {
          title: indMode === 'pullLoop' ? 'Eintauchen → Φ=const (U=0!) → Austreten' : 'Fluss Φ(t) [mWb] & Induktionsspannung U_ind(t) [V]',
          xLabel: 'Zeit t [s]',
          yLabel: 'U_ind [V] / Φ [mWb]',
          xMin: Math.max(0, t - 6),
          xMax: Math.max(6, t),
          yMin: -yBound,
          yMax: yBound,
          series: [
            { id: 'uind', label: 'U_ind(t) [V]', accent: 'electric', points: histU },
            { id: 'phi', label: 'Φ(t) [mWb]', accent: 'magnetic', points: histPhi },
          ],
        },
        derivativeCascade: {
          title: 'Induktionsgesetz: Magnetischer Fluss Φ(t) → Induktionsspannung U_ind(t) = −N·Φ̇(t)',
          xLabel: 'Zeit t [s]',
          xMin: Math.max(0, t - 6),
          xMax: Math.max(6, t),
          cursorX: t,
          channels: [
            { title: 'Magnetischer Fluss Φ(t)', yLabel: 'Φ [mWb]', yMin: -yBound, yMax: yBound, accent: 'magnetic', points: histPhi, currentValue: `${(histPhi[histPhi.length - 1]?.[1] ?? 0).toFixed(2).replace('.', ',')} mWb` },
            { title: 'Induktionsspannung U_ind(t) = −N · Φ̇(t)', yLabel: 'U_ind [V]', yMin: -yBound, yMax: yBound, accent: 'electric', points: histU, currentValue: `${uNow.toFixed(2).replace('.', ',')} V` },
          ],
        },
        readouts: [
          { label: '$U_{\\text{ind}}(t)$ aktuell', value: uNow.toFixed(2), unit: 'V', accent: 'electric' },
          { label: 'Scheitelspannung $U_{\\max}$', value: uMax.toFixed(2), unit: 'V', accent: 'lorentz' },
          { label: 'Flussdichte $B$', value: bMt.toFixed(0), unit: 'mT', accent: 'magnetic' },
          { label: 'Modus', value: indMode === 'pullLoop' ? 'Schleife B-Feld' : 'AC-Generator', unit: '', accent: 'motion' },
        ],
        causalStepIndex: Math.abs(uNow) < 0.08 ? 1 : 2,
        statusText:
          indMode === 'pullLoop'
            ? Math.abs(uNow) < 0.08
              ? 'Leiterschleife vollständig im/außerhalb $B$-Feld → $\\dot{\\Phi} = 0$ → $U_{\\text{ind}} = 0\\,\\text{V}$!'
              : `Flussänderung beim ${uNow < 0 ? 'Eintauchen' : 'Austreten'} → $U_{\\text{ind}} = ${uNow.toFixed(2).replace('.', ',')}\\,\\text{V}$ (Lenz bremst!).`
            : `AC-Generator: $U_{\\max} = N \\cdot B \\cdot A \\cdot \\omega = ${uMax.toFixed(2).replace('.', ',')}\\,\\text{V}$ ($90^\\circ$ phasenverschoben zu $\\Phi$).`,
        metrics: { uMax, uNow, omega },
      };
    },
  };
}

/** 1.6 Transformator & Hochspannungs-Energieübertragung (Laminierter U-I-Kern, Luftspalt-Test, Fluss-Pulse, AC vs. DC, P_V = I²·R_L!) */
export function createTransformerRuntime(): ExperimentRuntime {
  let t = 0;
  let fluxDotPhase = 0;
  let histU1: Array<[number, number]> = [];
  let histU2: Array<[number, number]> = [];

  return {
    reset() {
      t = 0;
      fluxDotPhase = 0;
      histU1 = [[0, 0]];
      histU2 = [[0, 0]];
    },
    step(dt, params) {
      const u1Eff = num(params, 'u1', 230);
      const n1 = num(params, 'n1', 200);
      const n2 = num(params, 'n2', 1000);
      const isDC = bool(params, 'isDC', false);
      const coreClosed = bool(params, 'coreClosed', true);
      const freq = num(params, 'freq', 1.2);
      const omega = 2 * Math.PI * freq;

      t += dt;
      const coupling = coreClosed ? 1.0 : 0.28;
      const ratio = (n2 / Math.max(10, n1)) * coupling;
      const u1Now = isDC ? u1Eff : u1Eff * Math.sin(omega * t);
      const u2Now = isDC ? 0 : u1Now * ratio;
      if (!isDC) {
        fluxDotPhase += Math.cos(omega * t) * dt * 0.45 * coupling;
      }

      histU1.push([t, u1Now]);
      histU2.push([t, u2Now]);
      if (histU1.length > 240) {
        histU1.shift();
        histU2.shift();
      }
    },
    snapshot(params) {
      const u1Eff = num(params, 'u1', 230);
      const n1 = num(params, 'n1', 200);
      const n2 = num(params, 'n2', 1000);
      const rLoad = num(params, 'rLoad', 200);
      const rLine = num(params, 'rLine', 12);
      const isDC = bool(params, 'isDC', false);
      const coreClosed = bool(params, 'coreClosed', true);
      const freq = num(params, 'freq', 1.2);

      const coupling = coreClosed ? 1.0 : 0.28;
      const ratio = (n2 / Math.max(10, n1)) * coupling;
      const u2Eff = isDC ? 0 : u1Eff * ratio;
      const i2Eff = u2Eff / Math.max(1, rLoad + rLine);
      const pUseful = i2Eff * i2Eff * rLoad;
      const pLoss = i2Eff * i2Eff * rLine;
      const pTotal = Math.max(1e-6, pUseful + pLoss);
      const effPct = isDC ? 0 : (pUseful / pTotal) * 100;
      const i1Eff = isDC ? u1Eff / 20 : pTotal / Math.max(1, u1Eff);

      const omega = 2 * Math.PI * freq;
      const fluxPhase = isDC ? 0 : Math.cos(omega * t) * coupling;
      const fluxDir = fluxPhase >= 0 ? 1 : -1;
      const fluxLen = isDC ? 0 : Math.max(0.25, Math.abs(fluxPhase) * 1.45);
      const yokeLift = coreClosed ? 0 : 0.42;

      const turnsVis1 = Math.max(4, Math.min(18, Math.round(n1 / 60)));
      const turnsVis2 = Math.max(4, Math.min(24, Math.round(n2 / 75)));

      const fluxLoopPts: Vec3[] = [
        [-1.52, 0.56, 0.34],
        [1.52, 0.56, 0.34],
        [1.52, 2.54 + yokeLift, 0.34],
        [-1.52, 2.54 + yokeLift, 0.34],
        [-1.52, 0.56, 0.34],
      ];

      const bodies: SceneBody3D[] = [
        { id: 'tr-base', kind: 'box', position: [0, 0.08, 0], scale: [7.6, 0.16, 3.4], material: 'bakeliteDark', layer: 'apparatus' },
        // Laminated U-I iron core (top I-yoke lifts cleanly when coreClosed === false!)
        {
          id: 'tr-core-bot',
          kind: 'box',
          position: [0, 0.56, 0],
          scale: [3.6, 0.52, 0.62],
          material: 'ironCore',
          layer: 'housing',
          autoFade: { focusPoint: [0, 1.5, 0], nearDist: 1.5, farDist: 4.0, minOpacity: 0.25 },
        },
        {
          id: 'tr-core-top',
          kind: 'box',
          position: [0, 2.54 + yokeLift, 0],
          scale: [3.6, 0.52, 0.62],
          material: 'ironCore',
          layer: 'housing',
          autoFade: { focusPoint: [0, 1.5, 0], nearDist: 1.5, farDist: 4.0, minOpacity: 0.25 },
        },
        { id: 'tr-core-l', kind: 'box', position: [-1.52, 1.55, 0], scale: [0.56, 1.48, 0.62], material: 'ironCore', layer: 'apparatus' },
        { id: 'tr-core-r', kind: 'box', position: [1.52, 1.55, 0], scale: [0.56, 1.48, 0.62], material: 'ironCore', layer: 'apparatus' },
        // Brass clamping yoke bolts on top I-bar
        { id: 'tr-bolt-l', kind: 'cylinder', position: [-1.52, 2.86 + yokeLift, 0], scale: [0.09, 0.14, 0.09], material: 'brass', layer: 'apparatus' },
        { id: 'tr-bolt-r', kind: 'cylinder', position: [1.52, 2.86 + yokeLift, 0], scale: [0.09, 0.14, 0.09], material: 'brass', layer: 'apparatus' },
        // Primary & Secondary coils
        { id: 'tr-coil-1', kind: 'helix', position: [-1.52, 1.55, 0], scale: [0.52, 1.28, 0.52], material: 'brushedCopper', geo: { turns: turnsVis1, tubeRadius: 0.075 }, layer: 'apparatus' },
        { id: 'tr-coil-2', kind: 'helix', position: [1.52, 1.55, 0], scale: [0.54, 1.32, 0.54], material: 'brass', geo: { turns: turnsVis2, tubeRadius: 0.065 }, layer: 'apparatus' },
        // Primary PSU box + banana jacks
        ...buildPowerBase('tr-psu', -3.05, 0, 0.9, 1.25),
        { id: 'tr-psu-box', kind: 'box', position: [-3.05, 0.45, 0], scale: [0.8, 0.6, 1.05], material: 'darkSteel', layer: 'apparatus' },
        // Ceramic high-voltage pylon insulators along secondary transmission line
        { id: 'tr-pylon-1', kind: 'cylinder', position: [2.28, 0.96, 0.35], scale: [0.07, 1.6, 0.07], material: 'ceramicWhite', layer: 'apparatus' },
        { id: 'tr-pylon-2', kind: 'cylinder', position: [2.28, 0.96, -0.35], scale: [0.07, 1.6, 0.07], material: 'ceramicWhite', layer: 'apparatus' },
        // Secondary load box & incandescent load bulb
        { id: 'tr-load-box', kind: 'box', position: [3.08, 0.65, 0], scale: [0.78, 0.96, 0.92], material: 'darkSteel', layer: 'apparatus' },
        ...buildBananaPost('tr-ld-1', 2.85, 1.13, 0.28, 'pos'),
        ...buildBananaPost('tr-ld-2', 2.85, 1.13, -0.28, 'neg'),
        { id: 'tr-load-bulb', kind: 'sphere', position: [3.15, 1.4, 0], scale: [0.24, 0.24, 0.24], material: isDC || pUseful < 1 ? 'labGlass' : 'tungstenHot', layer: 'apparatus' },
        // Animated magnetic flux markers circulating inside the iron core
        ...(!isDC ? buildWireLoopCarriers('tr-flx', fluxLoopPts, 10, fluxDotPhase, 'glow:magnetic', 0.048) : []),
      ];

      const vectors: Vector3D[] = [];
      if (!isDC && fluxLen > 0.1) {
        vectors.push(
          {
            id: 'tr-flux-top',
            origin: [-0.7 * fluxDir, 2.54 + yokeLift, 0.42],
            dir: [fluxDir, 0, 0],
            length: fluxLen,
            accent: 'magnetic',
            label: '\\vec{B}(t)',
            layer: 'fieldVectors',
            formula: '\\Phi(t) = B(t) \\cdot A',
            magnitudeText: `f = ${freq.toFixed(1).replace('.', ',')} Hz`,
            description: coreClosed ? 'Wechselnder magnetischer Fluss im geschlossenen Eisenkern koppelt Primär- und Sekundärspule induktiv.' : 'Offener Eisenkern: Hoher magnetischer Luftspalt-Widerstand führt zu starkem Streufluss!',
          },
          {
            id: 'tr-flux-bot',
            origin: [0.7 * fluxDir, 0.56, 0.42],
            dir: [-fluxDir, 0, 0],
            length: fluxLen,
            accent: 'magnetic',
            layer: 'fieldVectors',
            thickness: 0.78,
            formula: 'U_2 = -N_2 \\cdot \\dot{\\Phi}(t)',
            description: 'Geschlossene magnetische Feldlinie im unteren Eisenjoch.',
          }
        );
      }

      vectors.push(
        {
          id: 'tr-i1',
          origin: [-2.4, 1.55, 0.42],
          dir: [0, fluxDir, 0],
          length: Math.min(1.0, 0.25 + i1Eff * 0.06),
          accent: 'electric',
          label: 'I_1',
          layer: 'kinematicVectors',
          formula: '\\frac{I_1}{I_2} = \\frac{N_2}{N_1}',
          magnitudeText: `${i1Eff.toFixed(2).replace('.', ',')} A`,
          description: 'Primärstrom durch die Eingangsspule N₁.',
        },
        {
          id: 'tr-i2',
          origin: [2.45, 1.55, 0.42],
          dir: [0, -fluxDir, 0],
          length: isDC ? 0.01 : Math.min(1.0, 0.25 + i2Eff * 0.14),
          accent: 'forceEl',
          label: 'I_2',
          layer: 'kinematicVectors',
          formula: 'P_{\\text{V}} = I_2^2 \\cdot R_{\\text{L}}',
          magnitudeText: `${i2Eff.toFixed(2).replace('.', ',')} A`,
          description: 'Sekundärstrom durch die Fernleitung: sinkt bei Hochspannung stark ab und reduziert Kabelverluste quadratisch!',
        }
      );

      const yMaxPlot = Math.max(260, Math.max(u1Eff, u2Eff) * 1.25);

      return {
        experimentId: 'em-transformer',
        time: t,
        bodies,
        vectors,
        trails: [
          { id: 'tr-flux-loop', points: fluxLoopPts, accent: isDC ? 'neutral' : 'magnetic', layer: 'fieldVectors' },
          { id: 'tr-hv-1', points: [[1.95, 1.75, 0.35], [2.28, 1.75, 0.35], [2.85, 1.32, 0.28]], accent: isDC ? 'neutral' : 'electric' },
          { id: 'tr-hv-2', points: [[1.95, 1.75, -0.35], [2.28, 1.75, -0.35], [2.85, 1.32, -0.28]], accent: isDC ? 'neutral' : 'forceEl' },
        ],
        annotations: [
          { id: 'ann-tr-1', position: [-1.52, 2.45, 0], title: `Primärspule ($N_1 = ${n1}$)`, detail: `Eingangsspannung $U_1 = ${u1Eff}\\,\\text{V}$ (${isDC ? 'Gleichspannung — kein Wechselfluss!' : 'Wechselspannung'}).`, focusPresetId: 'overview' },
          { id: 'ann-tr-core', position: [0, 3.05 + yokeLift, 0], title: coreClosed ? 'Geschlossener Eisenkern (geblättert)' : 'Offener Eisenkern (Luftspalt!)', detail: coreClosed ? 'Leitet den magnetischen Wechselfluss $\\Phi(t)$ nahezu streufrei zur Sekundärspule (Blätterung unterdrückt Wirbelströme).' : 'Durch das geöffnete Joch geht ~72 % des magnetischen Flusses als Streufluss verloren — $U_2$ bricht drastisch ein!' , focusPresetId: 'core' },
          { id: 'ann-tr-2', position: [1.52, 2.45, 0], title: `Sekundärspule ($N_2 = ${n2}$)`, detail: `Effektive Übersetzung $k \\cdot \\frac{N_2}{N_1} = ${ratio.toFixed(2).replace('.', ',')}$ → $U_2 = ${u2Eff.toFixed(0)}\\,\\text{V}$.`, focusPresetId: 'overview' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.5, 3.3, 7.8], target: [0, 1.5, 0] },
          { id: 'core', label: 'Eisenkern & Luftspalt', position: [0, 2.2, 3.8], target: [0, 1.8, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Primär → Sekundär', yAxis: '+y: Kernhöhe', zAxis: '+z: Tiefe' },
        plot: {
          title: isDC ? 'Gleichspannung (DC): Φ = const. → U₂ = 0 V!' : coreClosed ? 'Primärspannung U₁(t) vs. Sekundärspannung U₂(t)' : 'Offener Kern (Luftspalt): Streufluss senkt U₂(t)!',
          xLabel: 'Zeit t [s]',
          yLabel: 'Spannung U [V]',
          xMin: Math.max(0, t - 4),
          xMax: Math.max(4, t),
          yMin: -yMaxPlot,
          yMax: yMaxPlot,
          series: [
            { id: 'u1', label: 'U₁(t) [V]', accent: 'electric', points: histU1 },
            { id: 'u2', label: 'U₂(t) [V]', accent: 'forceEl', points: histU2 },
          ],
        },
        readouts: [
          { label: 'Sekundärspannung $U_2$', value: u2Eff.toFixed(1), unit: 'V', accent: 'forceEl' },
          { label: 'Übersetzung $k \\cdot N_2 / N_1$', value: ratio.toFixed(2), unit: '×', accent: 'electric' },
          { label: 'Leitungsverlust $P_{\\text{V}}$', value: pLoss.toFixed(1), unit: 'W', accent: 'lorentz' },
          { label: 'Wirkungsgrad', value: effPct.toFixed(1), unit: '%', accent: 'motion' },
        ],
        causalStepIndex: isDC ? 0 : !coreClosed ? 1 : ratio > 1 ? 2 : 1,
        statusText: isDC
          ? 'Gleichspannung (DC): Nach dem Einschalten bleibt $\\Phi$ konstant ($\\dot{\\Phi} = 0$) — ein Transformator liefert dann $U_2 = 0\\,\\text{V}$!'
          : `${coreClosed ? 'Geschlossener' : 'Offener (Luftspalt!)'} Eisenkern: $U_2 = ${u2Eff.toFixed(0)}\\,\\text{V}$ · Kabelverlust $P_{\\text{V}} = I_2^2 R_{\\text{L}} = ${pLoss.toFixed(1).replace('.', ',')}\\,\\text{W}$ (${effPct.toFixed(1).replace('.', ',')} % Wirkungsgrad).`,
        metrics: { u1Eff, u2Eff, ratio, i1Eff, i2Eff, pLoss, effPct, isDC: isDC ? 1 : 0, coreClosed: coreClosed ? 1 : 0 },
      };
    },
  };
}
