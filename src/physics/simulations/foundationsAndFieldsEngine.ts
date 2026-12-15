import { CONST } from '../constants';
import type {
  ExperimentRuntime,
  ExperimentSnapshot,
  ParamValues,
  SceneBody3D,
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

// ============================================================================
// GRUNDPRINZIPIEN (2D-First Intuitive Foundations + Clean 3D Companion)
// ============================================================================

/** Grundprinzip 1: Magnet-Labor (Stab-/Hufeisenmagnet, 2 Magnete Anziehung/Abstoßung, Kompass-Matrix, Eisenfeilspäne) */
export function createMagnetLabRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const setup = str(params, 'setup', 'bar') as 'bar' | 'horseshoe' | 'attract' | 'repel';
      const strength = num(params, 'strength', 1.0);
      const sepFrac = num(params, 'sepFrac', 0.45);
      const showCompass = bool(params, 'showCompass', true);
      const showFilings = bool(params, 'showFilings', false);
      const showFieldLines = bool(params, 'showFieldLines', true);

      // Compute representative magnetic flux density at center probe
      const distM = 0.04 + sepFrac * 0.14;
      const bProbeMt =
        setup === 'horseshoe'
          ? 85 * strength
          : setup === 'attract'
            ? (140 * strength) / Math.pow(distM / 0.06, 2)
            : setup === 'repel'
              ? 2.0 * strength // near-zero neutral point between N and N!
              : (48 * strength) / Math.pow(distM / 0.06, 2);

      const bodies: SceneBody3D[] = [
        { id: 'mag-table', kind: 'box', position: [0, 0.08, 0], scale: [7.6, 0.16, 4.6], material: 'bakeliteDark', layer: 'apparatus' },
      ];
      if (setup === 'bar') {
        bodies.push(
          { id: 'bar-n', kind: 'box', position: [-0.9, 0.45, 0], scale: [1.8, 0.42, 0.65], material: 'enamelRed', layer: 'apparatus' },
          { id: 'bar-s', kind: 'box', position: [0.9, 0.45, 0], scale: [1.8, 0.42, 0.65], material: 'enamelBlue', layer: 'apparatus' }
        );
      } else if (setup === 'horseshoe') {
        bodies.push(
          { id: 'hs-back', kind: 'box', position: [-1.4, 0.45, 0], scale: [0.45, 0.42, 2.2], material: 'ironCore', layer: 'apparatus' },
          { id: 'hs-n', kind: 'box', position: [0.2, 0.45, -0.85], scale: [2.8, 0.42, 0.46], material: 'enamelRed', layer: 'apparatus' },
          { id: 'hs-s', kind: 'box', position: [0.2, 0.45, 0.85], scale: [2.8, 0.42, 0.46], material: 'enamelBlue', layer: 'apparatus' }
        );
      } else {
        const off = 0.75 + sepFrac * 1.45;
        const repel = setup === 'repel';
        bodies.push(
          { id: 'm1-s', kind: 'box', position: [-off - 0.8, 0.45, 0], scale: [1.1, 0.42, 0.6], material: 'enamelBlue', layer: 'apparatus' },
          { id: 'm1-n', kind: 'box', position: [-off + 0.3, 0.45, 0], scale: [1.1, 0.42, 0.6], material: 'enamelRed', layer: 'apparatus' },
          { id: 'm2-left', kind: 'box', position: [off - 0.3, 0.45, 0], scale: [1.1, 0.42, 0.6], material: repel ? 'enamelRed' : 'enamelBlue', layer: 'apparatus' },
          { id: 'm2-right', kind: 'box', position: [off + 0.8, 0.45, 0], scale: [1.1, 0.42, 0.6], material: repel ? 'enamelBlue' : 'enamelRed', layer: 'apparatus' }
        );
      }

      const bProfile: Array<[number, number]> = [];
      for (let r = 2; r <= 20; r += 0.6) {
        // Dipole decay B(r) ∝ 1/r³ outside magnet!
        bProfile.push([r, Math.min(250, (420 * strength) / Math.pow(r / 3.5, 3))]);
      }

      return {
        experimentId: 'found-magnet',
        time: t,
        bodies,
        vectors: [
          {
            id: 'mag-b-vec',
            origin: [0, 1.05, 0],
            dir: setup === 'horseshoe' ? [0, 0, 1] : [1, 0, 0],
            length: Math.min(1.6, 0.4 + strength * 0.7),
            accent: 'magnetic',
            label: '\\vec{B}',
            layer: 'fieldVectors',
            formula: 'B_{\\text{Dipol}}(r) \\propto \\frac{1}{r^3}',
            magnitudeText: `${bProbeMt.toFixed(1).replace('.', ',')} mT`,
            description: 'Magnetische Feldlinien verlaufen außerhalb des Magneten stets vom Nordpol (rot) zum Südpol (blau) und sind in sich geschlossen.',
          },
        ],
        trails: [],
        annotations: [
          { id: 'ann-mag', position: [0, 1.35, 0], title: 'Magnetische Pole (N → S)', detail: 'Ungleichnamige Pole ziehen sich an, gleichnamige stoßen sich ab — einzelne magnetische Monopole existieren nicht.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Schräg', position: [0.5, 4.6, 5.8], target: [0, 0.5, 0] },
          { id: 'top', label: 'Draufsicht', position: [0, 7.6, 0.01], target: [0, 0.4, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Magnetachse', yAxis: '+y: Höhe', zAxis: '+z: Querachse' },
        defaultView: '2d',
        view2D: {
          kind: 'foundation2D',
          title: '2D-Magnet-Labor: Feldlinien, Kompassnadeln & Eisenfeilspäne',
          variant: 'magnet',
          magnet: {
            setup,
            strength,
            showCompass,
            showFilings,
            showFieldLines,
            sepFrac,
            probeX: 0,
            probeY: 0,
            bProbeMt,
          },
        },
        statusBadge:
          setup === 'attract'
            ? { label: 'Anziehung (N ↔ S)', detail: `Feldlinien verbinden beide Pole`, tone: 'ok' }
            : setup === 'repel'
              ? { label: 'Abstoßung (N ↔ N)', detail: 'Feldfreier Nullpunkt im Zentrum!', tone: 'warn' }
              : setup === 'horseshoe'
                ? { label: 'Nahezu homogenes Spaltfeld', detail: `B ≈ ${bProbeMt.toFixed(0)} mT`, tone: 'ok' }
                : { label: 'Dipol-Magnetfeld (N → S)', detail: 'Geschlossene Feldlinien', tone: 'neutral' },
        plot: {
          title: 'Abnahme der magnetischen Flussdichte B(r) ∝ 1/r³',
          xLabel: 'Abstand r [cm]',
          yLabel: 'Flussdichte B [mT]',
          xMin: 2,
          xMax: 20,
          yMin: 0,
          yMax: 260,
          cursorX: distM * 100,
          series: [{ id: 'b-r', label: 'B(r) [mT]', accent: 'magnetic', points: bProfile }],
        },
        readouts: [
          { label: 'Flussdichte $B_{\\text{Mitte}}$', value: bProbeMt.toFixed(1).replace('.', ','), unit: 'mT', accent: 'magnetic' },
          { label: 'Konfiguration', value: setup === 'bar' ? 'Stabmagnet' : setup === 'horseshoe' ? 'Hufeisen' : setup === 'attract' ? 'Anziehung' : 'Abstoßung', unit: '', accent: 'electric' },
          { label: 'Abstand $r$', value: (distM * 100).toFixed(1).replace('.', ','), unit: 'cm', accent: 'neutral' },
          { label: 'Feldrichtung', value: 'N → S (außen)', unit: '', accent: 'lorentz' },
        ],
        causalStepIndex: setup === 'repel' ? 2 : 1,
        statusText:
          setup === 'repel'
            ? 'Gleichnamige Pole ($\\text{N} \\leftrightarrow \\text{N}$) stoßen sich ab — in der Mitte heben sich die Felder exakt auf ($B = 0$).'
            : setup === 'attract'
              ? 'Ungleichnamige Pole ($\\text{N} \\leftrightarrow \\text{S}$) bündeln die Feldlinien im Spalt — starke Anziehung!'
              : setup === 'horseshoe'
                ? 'Zwischen den Schenkeln eines Hufeisenmagneten verlaufen die Feldlinien nahezu parallel (homogenes $B$-Feld).'
                : 'Kompassnadeln richten sich stets tangential zu den Magnetfeldlinien aus (Nordspitze folgt $N \\to S$).',
        metrics: { bProbeMt, strength, isRepel: setup === 'repel' ? 1 : 0 },
      };
    },
  };
}

/** Grundprinzip 2: Wie Strom fließt — 2D-Potentialmodell, Elektronendrift, Kirchhoff & Kurzschluss-Sicherung! */
export function createCurrentFlowRuntime(): ExperimentRuntime {
  let t = 0;
  let wireTempC = 24;
  let fuseBlown = false;
  let histI: Array<[number, number]> = [[0, 0]];

  return {
    reset() {
      t = 0;
      wireTempC = 24;
      fuseBlown = false;
      histI = [[0, 0]];
    },
    step(dt, params) {
      const topology = str(params, 'topology', 'series') as 'single' | 'series' | 'parallel';
      const uV = num(params, 'voltageV', 12);
      const r1 = Math.max(1, num(params, 'r1Ohm', 6));
      const r2 = Math.max(1, num(params, 'r2Ohm', 12));
      const shortCircuit = bool(params, 'shortCircuit', false);

      // Fuse auto-resets if user opens the short-circuit switch and resets, or stays blown until reset
      if (!shortCircuit && wireTempC <= 26) {
        fuseBlown = false;
      }

      const rEq = shortCircuit
        ? 0.35 // bare wire short circuit!
        : topology === 'single'
          ? r1
          : topology === 'series'
            ? r1 + r2
            : (r1 * r2) / (r1 + r2);
      const iNow = fuseBlown ? 0 : uV / rEq;

      // Thermal model of copper wire + 10 A glass melting fuse!
      const pHeat = iNow * iNow * (shortCircuit ? 0.35 : 0.06);
      const targetT = 24 + pHeat * 14;
      wireTempC += (targetT - wireTempC) * Math.min(1, dt * (shortCircuit ? 2.8 : 1.5));
      if (!fuseBlown && iNow > 10.5 && wireTempC > 135) {
        fuseBlown = true;
      }

      t += dt;
      if (histI.length === 0 || t - histI[histI.length - 1][0] >= 0.06) {
        histI.push([t, fuseBlown ? 0 : iNow]);
        if (histI.length > 180) histI.shift();
      }
    },
    snapshot(params): ExperimentSnapshot {
      const topology = str(params, 'topology', 'series') as 'single' | 'series' | 'parallel';
      const uV = num(params, 'voltageV', 12);
      const r1 = Math.max(1, num(params, 'r1Ohm', 6));
      const r2 = Math.max(1, num(params, 'r2Ohm', 12));
      const shortCircuit = bool(params, 'shortCircuit', false);
      const showConventional = bool(params, 'showConventional', false);

      const rEq = shortCircuit
        ? 0.35
        : topology === 'single'
          ? r1
          : topology === 'series'
            ? r1 + r2
            : (r1 * r2) / (r1 + r2);
      const iTotalA = fuseBlown ? 0 : uV / rEq;
      const i1A = fuseBlown || shortCircuit ? 0 : topology === 'parallel' ? uV / r1 : iTotalA;
      const i2A = fuseBlown || shortCircuit || topology === 'single' ? 0 : topology === 'parallel' ? uV / r2 : iTotalA;
      const uMidV = topology === 'series' && !shortCircuit && !fuseBlown ? uV * (r2 / (r1 + r2)) : 0;

      const bodies: SceneBody3D[] = [
        { id: 'cur-board', kind: 'box', position: [0, 0.08, 0], scale: [6.4, 0.16, 4.0], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'cur-batt', kind: 'box', position: [-2.1, 0.52, 0], scale: [0.85, 0.72, 1.2], material: 'darkSteel', layer: 'apparatus' },
        { id: 'cur-r1', kind: 'cylinder', position: [0.2, 0.42, -1.1], rotation: [0, 0, Math.PI / 2], scale: [0.2, 1.2, 0.2], material: 'brushedCopper', layer: 'apparatus' },
        ...(topology !== 'single'
          ? [{ id: 'cur-r2', kind: 'cylinder' as const, position: [0.2, 0.42, 1.1] as Vec3, rotation: [0, 0, Math.PI / 2] as Vec3, scale: [0.2, 1.2, 0.2] as Vec3, material: 'brass' as const, layer: 'apparatus' as const }]
          : []),
        { id: 'cur-fuse', kind: 'cylinder', position: [-0.9, 0.42, -1.1], rotation: [0, 0, Math.PI / 2], scale: [0.12, 0.65, 0.12], material: fuseBlown ? 'darkSteel' : 'labGlass', layer: 'housing' },
      ];

      return {
        experimentId: 'found-current',
        time: t,
        bodies,
        vectors: [],
        trails: [],
        annotations: [
          { id: 'ann-cur', position: [-0.9, 0.9, -1.1], title: fuseBlown ? 'Schmelzsicherung ausgelöst!' : 'Schmelzsicherung (10 A)', detail: 'Bei einem Kurzschluss ($R \\to 0$) steigt $I = U/R$ sprunghaft an — der Sicherungsdraht schmilzt und schützt die Leitung vor Brand!' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Steckbrett', position: [0.5, 4.5, 5.2], target: [0, 0.4, 0] },
          { id: 'top', label: 'Draufsicht', position: [0, 6.8, 0.01], target: [0, 0.3, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Leiterachse', yAxis: '+y: Höhe', zAxis: '+z: Zweige' },
        defaultView: '2d',
        view2D: {
          kind: 'foundation2D',
          title: '2D-Stromkreis: Potentialprofil, Elektronendrift & Kurzschluss-Sicherung',
          variant: 'current',
          current: {
            topology,
            voltageV: uV,
            r1Ohm: r1,
            r2Ohm: r2,
            shortCircuit,
            fuseBlown,
            wireTempC,
            iTotalA,
            i1A,
            i2A,
            uMidV,
            showConventional,
            time: t,
          },
        },
        statusBadge: fuseBlown
          ? { label: 'KURZSCHLUSS · Sicherung ausgelöst!', detail: 'I = 0 A (Reset zum Tauschen)', tone: 'alert' }
          : shortCircuit
            ? { label: `KURZSCHLUSS AKTIV (${iTotalA.toFixed(1).replace('.', ',')} A!)`, detail: `Leitung ${wireTempC.toFixed(0)} °C`, tone: 'alert' }
            : { label: `Stromkreis normal (${topology === 'parallel' ? 'Parallel' : topology === 'series' ? 'Reihe' : 'Einzel'})`, detail: `I = ${iTotalA.toFixed(2).replace('.', ',')} A`, tone: 'ok' },
        plot: {
          title: 'Gesamtstromstärke I(t) [A] (Sicherungsgrenze 10,5 A)',
          xLabel: 'Zeit t [s]',
          yLabel: 'Strom I [A]',
          xMin: Math.max(0, t - 6),
          xMax: Math.max(6, t),
          yMin: 0,
          yMax: Math.max(12, iTotalA * 1.15),
          series: [{ id: 'i-t', label: 'Gesamtstrom I(t) [A]', accent: fuseBlown || shortCircuit ? 'lorentz' : 'electric', points: histI }],
        },
        readouts: [
          { label: 'Gesamtstrom $I_{\\text{ges}}$', value: iTotalA.toFixed(2).replace('.', ','), unit: 'A', accent: shortCircuit ? 'lorentz' : 'electric' },
          { label: 'Ersatzwiderstand $R_{\\text{ges}}$', value: rEq.toFixed(2).replace('.', ','), unit: 'Ω', accent: 'magnetic' },
          { label: 'Leitungstemperatur', value: wireTempC.toFixed(0), unit: '°C', accent: wireTempC > 80 ? 'lorentz' : 'neutral' },
          { label: 'Sicherung (10 A)', value: fuseBlown ? 'DURCHGEBRANNT' : 'intakt', unit: '', accent: fuseBlown ? 'lorentz' : 'motion' },
        ],
        causalStepIndex: fuseBlown ? 3 : shortCircuit ? 2 : 1,
        statusText: fuseBlown
          ? 'Die 10-A-Schmelzsicherung hat den Kurzschlussstrom unterbrochen! Schalte den Kurzschluss aus und drücke Reset.'
          : shortCircuit
            ? `Kurzschluss-Brücke aktiv ($R \\approx 0{,}35\\,\\Omega$): Extremstrom $I = ${iTotalA.toFixed(1).replace('.', ',')}\\,\\text{A}$ erhitzt den Leiter rapide!`
            : `Ohmsches Gesetz $I = \\frac{U}{R_{\\text{ges}}} = ${iTotalA.toFixed(2).replace('.', ',')}\\,\\text{A}$ · ${showConventional ? 'Technische Stromrichtung (+ → −)' : 'Elektronendrift (− → +)'} aktiv.`,
        metrics: { iTotalA, rEq, wireTempC, fuseBlown: fuseBlown ? 1 : 0 },
      };
    },
  };
}

/** Grundprinzip 3: 2D-Schaltplan-Explorer & Messgeräte-Anschluss (Amperemeter vs. Voltmeter Fehlererkennung!) */
export function createCircuitExplorer2DRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const preset = str(params, 'preset', 'lamp') as 'lamp' | 'divider' | 'ammeterWrong' | 'voltmeterWrong';
      const uV = num(params, 'voltageV', 12);
      const rLoad = num(params, 'rLoadOhm', 20);
      const rAux = num(params, 'rAuxOhm', 20);
      const switchClosed = bool(params, 'switchClosed', true);

      let faultKind: 'ok' | 'short' | 'open' = 'ok';
      let iCircuitA = 0;
      let uLoadV = 0;
      let fuseBlown = false;

      if (!switchClosed) {
        iCircuitA = 0;
        uLoadV = 0;
      } else if (preset === 'ammeterWrong') {
        // Ammeter (R_i ≈ 0.05 Ω) wired in PARALLEL causes immediate dead short!
        faultKind = 'short';
        fuseBlown = uV / 0.1 > 10;
        iCircuitA = fuseBlown ? 0 : uV / 0.1;
        uLoadV = 0;
      } else if (preset === 'voltmeterWrong') {
        // Voltmeter (R_i ≈ 10 MΩ) wired in SERIES blocks all current!
        faultKind = 'open';
        iCircuitA = uV / 1e7;
        uLoadV = 0;
      } else if (preset === 'divider') {
        iCircuitA = uV / (rLoad + rAux);
        uLoadV = iCircuitA * rLoad;
      } else {
        iCircuitA = uV / rLoad;
        uLoadV = uV;
      }

      const iuCurve: Array<[number, number]> = [];
      for (let u = 0; u <= 24; u += 1) {
        const rTot = preset === 'divider' ? rLoad + rAux : rLoad;
        iuCurve.push([u, u / Math.max(1, rTot)]);
      }

      return {
        experimentId: 'found-circuit-2d',
        time: t,
        bodies: [
          { id: 'c2d-base', kind: 'box', position: [0, 0.08, 0], scale: [5.6, 0.16, 3.6], material: 'bakeliteDark', layer: 'apparatus' },
          { id: 'c2d-lamp', kind: 'sphere', position: [0, 0.65, 0], scale: [0.32, 0.32, 0.32], material: uLoadV > 2 && switchClosed ? 'tungstenHot' : 'labGlass', layer: 'apparatus' },
        ],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Aufbau', position: [0, 4.2, 4.8], target: [0, 0.4, 0] },
          { id: 'top', label: 'Draufsicht', position: [0, 6.4, 0.01], target: [0, 0.3, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Schaltplan', yAxis: '+y: Höhe' },
        defaultView: '2d',
        view2D: {
          kind: 'foundation2D',
          title: '2D-DIN-Schaltplan-Explorer & Messgeräte-Anschluss',
          variant: 'circuit2d',
          circuit2d: {
            preset,
            voltageV: uV,
            rLoadOhm: rLoad,
            rAuxOhm: rAux,
            switchClosed,
            fuseBlown,
            iCircuitA,
            uLoadV,
            faultKind,
            time: t,
          },
        },
        statusBadge:
          !switchClosed
            ? { label: 'Schalter offen (I = 0 A)', detail: 'Stromkreis unterbrochen', tone: 'neutral' }
            : faultKind === 'short'
              ? { label: 'FEHLANSCHLUSS: Kurzschluss!', detail: 'Amperemeter niemals parallel anschließen!', tone: 'alert' }
              : faultKind === 'open'
                ? { label: 'FEHLANSCHLUSS: Voltmeter in Reihe', detail: 'R_i ≈ 10 MΩ blockiert den Strom (Lampe dunkel)', tone: 'warn' }
                : { label: 'Schaltung korrekt (A in Reihe, V parallel)', detail: `I = ${iCircuitA.toFixed(2).replace('.', ',')} A · U_Last = ${uLoadV.toFixed(1).replace('.', ',')} V`, tone: 'ok' },
        plot: {
          title: 'Ohmsche Kennlinie I(U) = U / R_ges',
          xLabel: 'Spannung U [V]',
          yLabel: 'Strom I [A]',
          xMin: 0,
          xMax: 24,
          yMin: 0,
          yMax: Math.max(1.5, 24 / Math.max(2, rLoad)),
          cursorX: uV,
          series: [{ id: 'ohm', label: 'I(U) [A]', accent: 'electric', points: iuCurve }],
        },
        readouts: [
          { label: 'Amperemeter $I$', value: iCircuitA < 0.001 ? '0,000' : iCircuitA.toFixed(2).replace('.', ','), unit: 'A', accent: faultKind === 'short' ? 'lorentz' : 'electric' },
          { label: 'Voltmeter $U_{\\text{Last}}$', value: uLoadV.toFixed(2).replace('.', ','), unit: 'V', accent: 'magnetic' },
          { label: 'Leistung $P = U \\cdot I$', value: (uLoadV * iCircuitA).toFixed(2).replace('.', ','), unit: 'W', accent: 'motion' },
          { label: 'Diagnose', value: faultKind === 'short' ? 'Kurzschluss!' : faultKind === 'open' ? 'Unterbrochen' : 'Korrekt', unit: '', accent: faultKind === 'ok' ? 'motion' : 'lorentz' },
        ],
        causalStepIndex: faultKind === 'ok' ? 1 : 2,
        statusText:
          faultKind === 'short'
            ? 'Amperemeter besitzt winzigen Innenwiderstand ($R_{\\text{i}} \\approx 0{,}05\\,\\Omega$) → parallel angeschlossen entsteht ein Kurzschluss!'
            : faultKind === 'open'
              ? 'Voltmeter besitzt riesigen Innenwiderstand ($R_{\\text{i}} \\approx 10\\,\\text{M}\\Omega$) → in Reihe angeschlossen sperrt es den Stromkreis!'
              : 'Merksatz: Amperemeter immer in REIHE (Strom messen), Voltmeter immer PARALLEL (Spannung abgreifen).',
        metrics: { iCircuitA, uLoadV, isCorrect: faultKind === 'ok' ? 1 : 0 },
      };
    },
  };
}

// ============================================================================
// 07 THERMODYNAMIK & KLIMAPHYSIK
// ============================================================================

/** 7.1 Ideales Gas (pV = nRT, Teilchenmodell & Maxwell-Boltzmann-Verteilung) */
export function createIdealGasRuntime(): ExperimentRuntime {
  const N_PART = 36;
  let t = 0;
  let particles: Array<{ x: number; y: number; vx: number; vy: number }> = [];

  const initParticles = () => {
    particles = [];
    for (let i = 0; i < N_PART; i++) {
      const ang = (i * 2.39996) % (Math.PI * 2);
      const speed = 0.55 + ((i * 37) % 100) / 100;
      particles.push({
        x: 0.1 + ((i * 29) % 80) / 100,
        y: 0.12 + ((i * 53) % 76) / 100,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
      });
    }
  };
  initParticles();

  return {
    reset() {
      t = 0;
      initParticles();
    },
    step(dt, params) {
      const tempK = num(params, 'tempK', 300);
      const volFrac = num(params, 'volFrac', 0.65);
      const speedScale = Math.sqrt(tempK / 300) * 0.52;
      const topWall = 1 - volFrac;
      t += dt;
      for (const p of particles) {
        p.x += p.vx * speedScale * dt;
        p.y += p.vy * speedScale * dt;
        if (p.x < 0.03) {
          p.x = 0.03;
          p.vx = Math.abs(p.vx);
        } else if (p.x > 0.97) {
          p.x = 0.97;
          p.vx = -Math.abs(p.vx);
        }
        if (p.y < topWall + 0.03) {
          p.y = topWall + 0.03;
          p.vy = Math.abs(p.vy);
        } else if (p.y > 0.97) {
          p.y = 0.97;
          p.vy = -Math.abs(p.vy);
        }
      }
    },
    snapshot(params): ExperimentSnapshot {
      const tempK = num(params, 'tempK', 300);
      const volFrac = num(params, 'volFrac', 0.65);
      const molN = num(params, 'molN', 1.0);
      const R = 8.31446;
      const volL = 10 + volFrac * 30; // 10..40 L
      const volM3 = volL * 1e-3;
      const pPa = (molN * R * tempK) / volM3;
      const pKpa = pPa / 1000;
      const mMolarN2 = 0.028013; // kg/mol (N2)
      const vRmsMs = Math.sqrt((3 * R * tempK) / mMolarN2);

      // Maxwell-Boltzmann speed distribution f(v) [normalized]
      const mbPts: Array<[number, number]> = [];
      const a = mMolarN2 / (2 * R * tempK);
      let maxVal = 1e-9;
      const raw: Array<[number, number]> = [];
      for (let v = 0; v <= 1400; v += 25) {
        const fv = v * v * Math.exp(-a * v * v);
        if (fv > maxVal) maxVal = fv;
        raw.push([v, fv]);
      }
      for (const [v, fv] of raw) mbPts.push([v, (fv / maxVal) * 100]);

      return {
        experimentId: 'th-ideal-gas',
        time: t,
        bodies: [
          { id: 'gas-cyl', kind: 'hollowCylinder', position: [0, 1.5, 0], scale: [1.5, 2.8, 1.5], material: 'labGlass', geo: { innerRadius: 0.92 }, layer: 'housing' },
          { id: 'gas-piston', kind: 'cylinder', position: [0, 0.35 + volFrac * 2.3, 0], scale: [1.36, 0.18, 1.36], material: 'brushedAlu', layer: 'apparatus' },
          ...particles.slice(0, 18).map((p, idx) => ({
            id: `gp-${idx}`,
            kind: 'sphere' as const,
            position: [(p.x - 0.5) * 2.0, 0.25 + (1 - p.y) * 2.2, Math.sin(idx * 1.9) * 0.65] as Vec3,
            scale: [0.09, 0.09, 0.09] as Vec3,
            material: (tempK > 550 ? 'glow:lorentz' : tempK < 220 ? 'glow:magnetic' : 'glow:electric') as SceneBody3D['material'],
            layer: 'micro' as const,
          })),
        ],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Zylinder', position: [3.2, 2.4, 4.4], target: [0, 1.4, 0] },
          { id: 'side', label: 'Querschnitt', position: [0, 1.6, 5.2], target: [0, 1.4, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Kolbenbreite', yAxis: '+y: Volumen V' },
        defaultView: '2d',
        view2D: {
          kind: 'science2D',
          title: '2D-Gaskinetik: Kolbenzylinder (p·V = n·R·T)',
          variant: 'idealGas',
          idealGas: { tempK, volFrac, pressureKpa: pKpa, vRmsMs, particles },
        },
        statusBadge:
          pKpa > 350
            ? { label: `Hochdruck (${pKpa.toFixed(0)} kPa)`, detail: `v_rms = ${vRmsMs.toFixed(0)} m/s`, tone: 'alert' }
            : { label: `p·V = n·R·T (${pKpa.toFixed(0)} kPa)`, detail: `T = ${tempK} K (${(tempK - 273.15).toFixed(0)} °C)`, tone: 'ok' },
        plot: {
          title: `Maxwell-Boltzmann-Verteilung (N₂ bei T = ${tempK} K)`,
          xLabel: 'Teilchengeschwindigkeit v [m/s]',
          yLabel: 'Häufigkeit [rel. %]',
          xMin: 0,
          xMax: 1400,
          yMin: 0,
          yMax: 108,
          cursorX: vRmsMs,
          series: [{ id: 'mb', label: 'f(v) [rel. %]', accent: 'electric', points: mbPts }],
        },
        readouts: [
          { label: 'Druck $p$', value: pKpa.toFixed(1).replace('.', ','), unit: 'kPa', accent: 'lorentz' },
          { label: 'Volumen $V$', value: volL.toFixed(1).replace('.', ','), unit: 'L', accent: 'magnetic' },
          { label: 'Temperatur $T$', value: `${tempK}`, unit: 'K', accent: 'electric' },
          { label: 'Tempo $v_{\\text{rms}}$', value: vRmsMs.toFixed(0), unit: 'm/s', accent: 'motion' },
        ],
        causalStepIndex: 1,
        statusText: `Zustandsgleichung $p \\cdot V = n \\cdot R \\cdot T$: Bei $T = ${tempK}\\,\\text{K}$ und $V = ${volL.toFixed(1).replace('.', ',')}\\,\\text{L}$ treffen $N_2$-Moleküle mit $v_{\\text{rms}} = ${vRmsMs.toFixed(0)}\\,\\text{m/s}$ auf die Wände ($p = ${pKpa.toFixed(1).replace('.', ',')}\\,\\text{kPa}$).`,
        metrics: { pKpa, volL, tempK, vRmsMs },
      };
    },
  };
}

/** 7.2 Autobremse & Wärmehaushalt (Thermische Energie, Brems-Fading > 550 °C & E-Auto Rekuperation!) */
export function createCarBrakeRuntime(): ExperimentRuntime {
  let t = 0;
  let vMs = 180 / 3.6;
  let sM = 0;
  let discTempC = 35;
  let eHeatKj = 0;
  let eRegenKj = 0;
  let histS: Array<[number, number]> = [[0, 0]];
  let histV: Array<[number, number]> = [[0, 180]];
  let histA: Array<[number, number]> = [[0, 0]];
  let histT: Array<[number, number]> = [[0, 35]];

  return {
    reset(params) {
      t = 0;
      const v0Kmh = num(params, 'v0Kmh', 180);
      vMs = v0Kmh / 3.6;
      sM = 0;
      discTempC = num(params, 'initTempC', 45);
      eHeatKj = 0;
      eRegenKj = 0;
      histS = [[0, 0]];
      histV = [[0, v0Kmh]];
      histA = [[0, 0]];
      histT = [[0, discTempC]];
    },
    step(dt, params) {
      if (vMs <= 0.05) {
        vMs = 0;
        return;
      }
      const massKg = num(params, 'massKg', 1800);
      const regenMode = bool(params, 'regenMode', false);
      const discMassKg = num(params, 'discMassKg', 18); // total 4 iron brake discs (c = 460 J/(kg K))

      const sub = 4;
      const h = dt / sub;
      for (let i = 0; i < sub; i++) {
        if (vMs <= 0.05) {
          vMs = 0;
          break;
        }
        // Brake fading: friction drops up to 48% above 550 °C due to outgassing brake pads!
        const fadingFrac = discTempC > 550 ? Math.min(0.48, ((discTempC - 550) / 400) * 0.48) : 0;
        const aFrictionMax = 9.2 * (1 - fadingFrac);
        const aRegen = regenMode && vMs > 3 ? 3.2 : 0;
        const aFriction = regenMode ? Math.max(0, 8.8 - aRegen) * (1 - fadingFrac) : aFrictionMax;
        const aTotal = aRegen + aFriction;
        const vNext = Math.max(0, vMs - aTotal * h);
        const ds = 0.5 * (vMs + vNext) * h;
        sM += ds;

        const dERegenJ = massKg * aRegen * ds;
        const dEHeatJ = massKg * aFriction * ds;
        eRegenKj += dERegenJ / 1000;
        eHeatKj += dEHeatJ / 1000;

        // Iron specific heat capacity c = 460 J/(kg K) + modest convective cooling
        const coolW = 35 * (discTempC - 25);
        discTempC = Math.max(25, discTempC + (dEHeatJ - coolW * h) / (discMassKg * 460));
        vMs = vNext;
        t += h;
      }

      const fadingNow = discTempC > 550 ? Math.min(0.48, ((discTempC - 550) / 400) * 0.48) : 0;
      const aShow = vMs <= 0.05 ? 0 : (regenMode ? 8.8 : 9.2) * (1 - fadingNow);
      if (histV.length === 0 || t - histV[histV.length - 1][0] >= 0.08) {
        histS.push([t, sM]);
        histV.push([t, vMs * 3.6]);
        histA.push([t, aShow]);
        histT.push([t, discTempC]);
        if (histV.length > 220) {
          histS.shift();
          histV.shift();
          histA.shift();
          histT.shift();
        }
      }
    },
    snapshot(params): ExperimentSnapshot {
      const v0Kmh = num(params, 'v0Kmh', 180);
      const massKg = num(params, 'massKg', 1800);
      const regenMode = bool(params, 'regenMode', false);
      const fadingFrac = discTempC > 550 ? Math.min(0.48, ((discTempC - 550) / 400) * 0.48) : 0;
      const stopped = vMs <= 0.05;
      const vNowKmh = vMs * 3.6;

      return {
        experimentId: 'th-car-brake',
        time: t,
        bodies: [
          { id: 'cb-base', kind: 'box', position: [0, 0.08, 0], scale: [5.4, 0.16, 3.2], material: 'bakeliteDark', layer: 'apparatus' },
          { id: 'cb-disc', kind: 'cylinder', position: [0, 1.45, 0], rotation: [Math.PI / 2, 0, 0], scale: [1.15, 0.18, 1.15], material: discTempC > 520 ? 'tungstenHot' : discTempC > 260 ? 'tungstenWarm' : 'ironCore', layer: 'apparatus' },
          { id: 'cb-caliper', kind: 'box', position: [0.95, 1.45, 0], scale: [0.55, 0.95, 0.52], material: 'enamelRed', layer: 'apparatus' },
        ],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Bremsscheibe', position: [2.2, 2.2, 4.2], target: [0, 1.45, 0] },
          { id: 'caliper', label: 'Bremssattel', position: [2.8, 1.5, 2.2], target: [0.8, 1.45, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Radachse', yAxis: '+y: Höhe' },
        defaultView: '2d',
        workflowMode: 'run',
        workflowActionLabel: stopped ? 'Erneut bremsen' : 'Vollbremsung auslösen',
        view2D: {
          kind: 'science2D',
          title: '2D-Thermodynamik: Bremsscheiben-Erwärmung, Fading & Rekuperation',
          variant: 'carBrake',
          carBrake: {
            v0Kmh,
            vNowKmh,
            massKg,
            regenMode,
            discTempC,
            fadingFrac,
            sBrakeM: sM,
            tBrakeS: t,
            eHeatKj,
            eRegenKj,
            stopped,
            time: t,
          },
        },
        statusBadge:
          fadingFrac > 0.05
            ? { label: `BREMS-FADING! (${discTempC.toFixed(0)} °C)`, detail: `Reibwert −${(fadingFrac * 100).toFixed(0)} % · Scheibe glüht!`, tone: 'alert' }
            : stopped
              ? { label: `Gestoppt nach ${sM.toFixed(1).replace('.', ',')} m (${t.toFixed(1).replace('.', ',')} s)`, detail: regenMode ? `${eRegenKj.toFixed(0)} kJ rekuperiert` : `T_End = ${discTempC.toFixed(0)} °C`, tone: 'ok' }
              : regenMode
                ? { label: 'E-Auto Rekuperation aktiv', detail: `Generator entlastet Bremsscheibe`, tone: 'ok' }
                : { label: 'Reibungsbremsung aktiv', detail: `T = ${discTempC.toFixed(0)} °C · ${vNowKmh.toFixed(0)} km/h`, tone: 'warn' },
        plot: {
          title: 'Bremsscheibentemperatur T(t) [°C] (Fading-Grenze 550 °C)',
          xLabel: 'Bremszeit t [s]',
          yLabel: 'Temperatur T [°C]',
          xMin: 0,
          xMax: Math.max(6, t + 0.5),
          yMin: 0,
          yMax: Math.max(700, discTempC * 1.15),
          cursorX: t,
          series: [{ id: 'disc-t', label: 'Scheibe T(t) [°C]', accent: 'lorentz', points: histT }],
        },
        derivativeCascade: {
          title: 'Vollbremsung: Bremsweg s(t) → Geschwindigkeit v(t) → Verzögerung |a(t)|',
          xLabel: 'Bremszeit t [s]',
          xMin: 0,
          xMax: Math.max(6, t + 0.5),
          cursorX: t,
          channels: [
            { title: 'Bremsweg s(t)', yLabel: 's [m]', yMin: 0, yMax: Math.max(120, sM * 1.15), accent: 'electric', points: histS, currentValue: `${sM.toFixed(1).replace('.', ',')} m` },
            { title: 'Tempo v(t)', yLabel: 'v [km/h]', yMin: 0, yMax: Math.max(200, v0Kmh * 1.08), accent: 'motion', points: histV, currentValue: `${vNowKmh.toFixed(0)} km/h` },
            { title: 'Verzögerung |a(t)|', yLabel: 'a [m/s²]', yMin: 0, yMax: 11, accent: 'lorentz', points: histA, currentValue: `${(histA[histA.length - 1]?.[1] ?? 0).toFixed(2).replace('.', ',')} m/s²` },
          ],
        },
        readouts: [
          { label: 'Scheibentemp. $T$', value: discTempC.toFixed(0), unit: '°C', accent: discTempC > 520 ? 'lorentz' : 'electric' },
          { label: 'Bremsweg $s$', value: sM.toFixed(1).replace('.', ','), unit: 'm', accent: 'magnetic' },
          { label: 'Reibungswärme $Q$', value: eHeatKj.toFixed(0), unit: 'kJ', accent: 'lorentz' },
          { label: 'Rekuperation $E_{\\text{Akku}}$', value: eRegenKj.toFixed(0), unit: 'kJ', accent: 'motion' },
        ],
        causalStepIndex: fadingFrac > 0.05 ? 3 : stopped ? 2 : 1,
        statusText: `Energieerhaltung $\\frac{1}{2} m v_0^2 = c_{\\text{Fe}} m_{\\text{Scheibe}} \\Delta T + E_{\\text{Rekup}}$: $${eHeatKj.toFixed(0)}\\,\\text{kJ}$ Wärme → Scheibe $${discTempC.toFixed(0)}\\,^\\circ\\text{C}$${fadingFrac > 0.05 ? ' (Fading verlängert den Bremsweg!)' : ''}.`,
        metrics: { discTempC, sM, eHeatKj, eRegenKj, fadingFrac, stopped: stopped ? 1 : 0 },
      };
    },
  };
}

/** 7.3 Wärmepumpe & Carnot-Kreisprozess (p-V-Diagramm & Leistungszahl COP) */
export function createHeatPumpRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const tColdC = num(params, 'tColdC', 2);
      const tHotC = num(params, 'tHotC', 40);
      const wElKw = num(params, 'wElKw', 2.0);
      const qualityFrac = num(params, 'qualityFrac', 0.5);

      const tColdK = tColdC + 273.15;
      const tHotK = tHotC + 273.15;
      const invalid = tHotK <= tColdK + 2;
      const copCarnot = invalid ? 0 : tHotK / (tHotK - tColdK);
      const copReal = invalid ? 0 : Math.max(1.0, copCarnot * qualityFrac);
      const qOutKw = wElKw * copReal;
      const qInKw = Math.max(0, qOutKw - wElKw);

      const copCurve: Array<[number, number]> = [];
      for (let dtK = 10; dtK <= 70; dtK += 2) {
        const th = tColdK + dtK;
        copCurve.push([dtK, (th / dtK) * qualityFrac]);
      }

      return {
        experimentId: 'th-heat-pump',
        time: t,
        bodies: [
          { id: 'hp-base', kind: 'box', position: [0, 0.08, 0], scale: [5.4, 0.16, 3.0], material: 'bakeliteDark', layer: 'apparatus' },
          { id: 'hp-evap', kind: 'box', position: [-1.6, 1.0, 0], scale: [1.1, 1.4, 1.0], material: 'enamelBlue', layer: 'apparatus' },
          { id: 'hp-cond', kind: 'box', position: [1.6, 1.0, 0], scale: [1.1, 1.4, 1.0], material: 'enamelRed', layer: 'apparatus' },
          { id: 'hp-comp', kind: 'cylinder', position: [0, 1.5, 0], scale: [0.45, 0.7, 0.45], material: 'brushedCopper', layer: 'apparatus' },
        ],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Kreislauf', position: [0, 3.0, 5.8], target: [0, 1.0, 0] },
          { id: 'side', label: 'Kompressor', position: [2.4, 2.2, 4.0], target: [0, 1.2, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Kalt → Warm', yAxis: '+y: Druck p' },
        defaultView: '2d',
        validationError: invalid ? 'Die Heiztemperatur T_warm muss über der Außentemperatur T_kalt liegen.' : undefined,
        view2D: {
          kind: 'science2D',
          title: '2D-Wärmepumpe: Energieflussdiagramm & Carnot-Kreisprozess',
          variant: 'heatPump',
          heatPump: {
            tColdC,
            tHotC,
            copCarnot,
            copReal,
            qInKw,
            wElKw,
            qOutKw,
            cyclePhase: (t * 0.45) % 1,
          },
        },
        statusBadge: invalid
          ? { label: 'Ungültige Temperaturen (T_warm ≤ T_kalt)', tone: 'alert' }
          : { label: `Leistungszahl COP = ${copReal.toFixed(2).replace('.', ',')}`, detail: `Carnot-Maximum: ${copCarnot.toFixed(1).replace('.', ',')}`, tone: copReal >= 3.5 ? 'ok' : 'warn' },
        plot: {
          title: 'Reale Leistungszahl COP als Funktion des Temperaturhubs ΔT',
          xLabel: 'Temperaturhub ΔT = T_warm − T_kalt [K]',
          yLabel: 'Leistungszahl COP',
          xMin: 10,
          xMax: 70,
          yMin: 0,
          yMax: 16,
          cursorX: Math.max(10, tHotC - tColdC),
          series: [{ id: 'cop', label: 'Realer COP(ΔT)', accent: 'motion', points: copCurve }],
        },
        readouts: [
          { label: 'Leistungszahl $\\text{COP}$', value: copReal.toFixed(2).replace('.', ','), unit: '', accent: 'motion' },
          { label: 'Carnot-Limit $\\varepsilon_{\\text{C}}$', value: copCarnot.toFixed(2).replace('.', ','), unit: '', accent: 'electric' },
          { label: 'Heizleistung $\\dot{Q}_{\\text{ab}}$', value: qOutKw.toFixed(2).replace('.', ','), unit: 'kW', accent: 'lorentz' },
          { label: 'Umweltwärme $\\dot{Q}_{\\text{zu}}$', value: qInKw.toFixed(2).replace('.', ','), unit: 'kW', accent: 'magnetic' },
        ],
        causalStepIndex: 1,
        statusText: `Aus $${wElKw.toFixed(1).replace('.', ',')}\\,\\text{kW}$ Strom und $${qInKw.toFixed(2).replace('.', ',')}\\,\\text{kW}$ Umweltwärme liefert die Wärmepumpe $${qOutKw.toFixed(2).replace('.', ',')}\\,\\text{kW}$ Heizleistung (kein Widerspruch zum 1. Hauptsatz!).`,
        metrics: { copReal, copCarnot, qOutKw },
      };
    },
  };
}

/** 7.4 Treibhauseffekt & Strahlungsbilanz der Erde (Stefan-Boltzmann, Albedo & CO₂-Forcing) */
export function createGreenhouseRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const co2Ppm = num(params, 'co2Ppm', 425); // preindustrial ~280, today ~425
      const albedo = num(params, 'albedo', 0.30);
      const solarWm2 = num(params, 'solarWm2', 1361); // solar constant S_0
      const sigma = 5.67037e-8;

      // Exact planetary equilibrium temperature WITHOUT atmosphere: T_0 = ((1 - alpha) * S_0 / (4 * sigma))^(1/4)
      const pAbsWm2 = ((1 - albedo) * solarWm2) / 4; // ~238 W/m²
      const tNoAtmK = Math.pow(pAbsWm2 / sigma, 0.25);
      const tNoAtmC = tNoAtmK - 273.15; // ≈ -18 °C!

      // Natural greenhouse effect (~33 K baseline at 280 ppm) + Myhre logarithmic CO₂ radiative forcing ΔF = 5.35 * ln(C/280)
      const forcingWm2 = 5.35 * Math.log(Math.max(10, co2Ppm) / 280);
      // Climate sensitivity ~0.8 K per W/m² (gives ~+3 K per CO₂ doubling)
      const tSurfC = tNoAtmC + 33.0 + forcingWm2 * 0.81;
      const absorbedIrFrac = Math.min(0.95, Math.max(0.55, 0.77 + 0.045 * Math.log(Math.max(10, co2Ppm) / 280)));

      const tCurve: Array<[number, number]> = [];
      for (let c = 180; c <= 1000; c += 20) {
        const df = 5.35 * Math.log(c / 280);
        tCurve.push([c, tNoAtmC + 33.0 + df * 0.81]);
      }

      return {
        experimentId: 'th-greenhouse',
        time: t,
        bodies: [
          { id: 'gh-earth', kind: 'sphere', position: [0, 1.5, 0], scale: [1.25, 1.25, 1.25], material: 'accent:magnetic', layer: 'apparatus' },
          { id: 'gh-atm', kind: 'sphere', position: [0, 1.5, 0], scale: [1.55, 1.55, 1.55], material: 'translucent:electric', layer: 'housing' },
        ],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Erde & Atmosphäre', position: [0, 2.2, 5.2], target: [0, 1.5, 0] },
          { id: 'side', label: 'Atmosphärenschicht', position: [3.4, 1.8, 3.6], target: [0, 1.5, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Strahlungsfluss', yAxis: '+y: Atmosphäre' },
        defaultView: '2d',
        view2D: {
          kind: 'science2D',
          title: '2D-Klimaphysik: Strahlungsbilanz, Albedo & Treibhauseffekt',
          variant: 'greenhouse',
          greenhouse: {
            co2Ppm,
            albedo,
            solarWm2,
            tNoAtmC,
            tSurfC,
            absorbedIrFrac,
            netForcingWm2: forcingWm2,
            time: t,
          },
        },
        statusBadge:
          tSurfC > 16.8
            ? { label: `Erwärmung +${(tSurfC - 14.5).toFixed(1).replace('.', ',')} °C (CO₂ hoch)`, detail: `ΔF = +${forcingWm2.toFixed(1).replace('.', ',')} W/m²`, tone: 'alert' }
            : tSurfC < 12
              ? { label: `Abkühlung / Eiszeit (${tSurfC.toFixed(1).replace('.', ',')} °C)`, detail: `Hohe Albedo / wenig CO₂`, tone: 'warn' }
              : { label: `Gleichgewicht: ${tSurfC.toFixed(1).replace('.', ',')} °C`, detail: `Ohne Atmosphäre: ${tNoAtmC.toFixed(1).replace('.', ',')} °C`, tone: 'ok' },
        plot: {
          title: 'Gleichgewichtstemperatur T(CO₂) — Logarithmisches Forcing',
          xLabel: 'CO₂-Konzentration [ppm]',
          yLabel: 'Oberflächentemp. T [°C]',
          xMin: 180,
          xMax: 1000,
          yMin: 10,
          yMax: 24,
          cursorX: co2Ppm,
          series: [{ id: 'gh-t', label: 'T_Erde(CO₂) [°C]', accent: 'lorentz', points: tCurve }],
        },
        readouts: [
          { label: 'Erdtemperatur $T$', value: tSurfC.toFixed(1).replace('.', ','), unit: '°C', accent: tSurfC > 16.8 ? 'lorentz' : 'electric' },
          { label: 'Ohne Atmosphäre $T_0$', value: tNoAtmC.toFixed(1).replace('.', ','), unit: '°C', accent: 'magnetic' },
          { label: 'Strahlungsantrieb $\\Delta F$', value: `${forcingWm2 >= 0 ? '+' : ''}${forcingWm2.toFixed(2).replace('.', ',')}`, unit: 'W/m²', accent: 'lorentz' },
          { label: 'IR-Gegenstrahlung', value: (absorbedIrFrac * 100).toFixed(0), unit: '%', accent: 'motion' },
        ],
        causalStepIndex: co2Ppm > 400 ? 2 : 1,
        statusText: `Ohne Atmosphäre wäre die Erde $${tNoAtmC.toFixed(1).replace('.', ',')}\\,^\\circ\\text{C}$ kalt! Durch IR-Absorption ($${(absorbedIrFrac * 100).toFixed(0)}\\,\\%$) und $${co2Ppm}\\,\\text{ppm}$ $\\text{CO}_2$ ergibt sich $T = ${tSurfC.toFixed(1).replace('.', ',')}\\,^\\circ\\text{C}$.`,
        metrics: { tSurfC, tNoAtmC, forcingWm2, co2Ppm },
      };
    },
  };
}

// ============================================================================
// 08 ASTROPHYSIK & RAUMFAHRT
// ============================================================================

/** 8.1 Raketenstart & Tsiolkovsky-Raketengleichung (Δv = v_Aus · ln(m₀/m), Stufentrennung, Max-Q & 4-Kanal-Ableitungskaskade!) */
export function createRocketLaunchRuntime(): ExperimentRuntime {
  let t = 0;
  let altM = 0;
  let vMs = 0;
  let aMs2 = 0;
  let massT = 500;
  let stage: 1 | 2 | 3 = 1;
  let maxQKpa = 0;
  let qNowKpa = 0;
  let histH: Array<[number, number]> = [[0, 0]];
  let histV: Array<[number, number]> = [[0, 0]];
  let histA: Array<[number, number]> = [[0, 0]];
  let histM: Array<[number, number]> = [[0, 500]];

  const getRocketCfg = (params: ParamValues) => {
    const m0T = num(params, 'm0T', 500); // total launch mass [t]
    const fuelFrac = num(params, 'fuelFrac', 0.84); // propellant mass fraction
    const vExhaustMs = num(params, 'vExhaustMs', 3100); // exhaust velocity [m/s] (RP-1/LOX ~3000, LH2 ~4400)
    const burnRateTps = num(params, 'burnRateTps', 2.4); // mass flow dm/dt [t/s]
    const twoStage = bool(params, 'twoStage', true);
    const dryMassT = m0T * (1 - fuelFrac);
    const thrustKn = burnRateTps * vExhaustMs; // (1000 kg/s) * m/s = kN!
    const weightKn = m0T * CONST.g;
    const twr0 = thrustKn / Math.max(1, weightKn);
    const invalid =
      twr0 <= 1.02
        ? `Schub-Gewichts-Verhältnis TWR = ${twr0.toFixed(2).replace('.', ',')} ≤ 1: Schub (${(thrustKn / 1000).toFixed(1).replace('.', ',')} MN) reicht nicht zum Abheben! Erhöhe Ausströmtempo oder Massenfluss.`
        : fuelFrac >= 0.96
          ? 'Treibstoffanteil ≥ 96 % lässt keine Strukturmasse übrig.'
          : undefined;
    return { m0T, fuelFrac, vExhaustMs, burnRateTps, twoStage, dryMassT, thrustKn, twr0, invalid };
  };

  return {
    reset(params) {
      const cfg = getRocketCfg(params);
      t = 0;
      altM = 0;
      vMs = 0;
      aMs2 = cfg.invalid ? 0 : (cfg.thrustKn - cfg.m0T * CONST.g) / cfg.m0T;
      massT = cfg.m0T;
      stage = 1;
      maxQKpa = 0;
      qNowKpa = 0;
      histH = [[0, 0]];
      histV = [[0, 0]];
      histA = [[0, aMs2]];
      histM = [[0, massT]];
    },
    step(dt, params) {
      const cfg = getRocketCfg(params);
      if (cfg.invalid) return;
      if (t > 240) return;

      // 8× real-time pacing so a 180 s orbital ascent plays smoothly in ~22 s!
      const dtSim = dt * 8.0;
      const sub = 6;
      const h = dtSim / sub;
      const rEarth = 6371000;
      const stage1SepMass = cfg.m0T * 0.34;
      const stage1DropDryT = cfg.twoStage ? cfg.dryMassT * 0.62 : 0;

      for (let i = 0; i < sub; i++) {
        // Stage separation drop of empty 1st stage hull!
        if (cfg.twoStage && stage === 1 && massT <= stage1SepMass) {
          stage = 2;
          massT = Math.max(cfg.dryMassT - stage1DropDryT, massT - stage1DropDryT);
        }
        const effectiveDry = cfg.twoStage && stage >= 2 ? Math.max(5, cfg.dryMassT - stage1DropDryT) : cfg.dryMassT;
        const burning = massT > effectiveDry + 0.2;
        if (!burning) stage = 3;

        const mdot = burning ? (stage === 2 ? cfg.burnRateTps * 0.38 : cfg.burnRateTps) : 0;
        const thrustN = mdot * 1000 * cfg.vExhaustMs;
        const gLocal = CONST.g * Math.pow(rEarth / (rEarth + Math.max(0, altM)), 2);
        // Barometric air density rho(h) = 1.225 * exp(-h / 8500 m) -> Max-Q aerodynamic pressure!
        const rhoAir = 1.225 * Math.exp(-Math.max(0, altM) / 8500);
        qNowKpa = (0.5 * rhoAir * vMs * vMs) / 1000;
        if (qNowKpa > maxQKpa) maxQKpa = qNowKpa;
        const dragN = 0.5 * rhoAir * vMs * Math.abs(vMs) * 0.32 * 14; // c_w * A

        const massKg = Math.max(1000, massT * 1000);
        aMs2 = (thrustN - dragN) / massKg - gLocal;
        vMs += aMs2 * h;
        altM = Math.max(0, altM + vMs * h);
        if (altM <= 0 && vMs < 0) vMs = 0;
        massT = Math.max(effectiveDry, massT - mdot * h);
        t += h;
      }

      if (histH.length === 0 || t - histH[histH.length - 1][0] >= 1.2) {
        histH.push([t, altM / 1000]);
        histV.push([t, vMs]);
        histA.push([t, aMs2]);
        histM.push([t, massT]);
        if (histH.length > 220) {
          histH.shift();
          histV.shift();
          histA.shift();
          histM.shift();
        }
      }
    },
    snapshot(params): ExperimentSnapshot {
      const cfg = getRocketCfg(params);
      // Theoretical vacuum Tsiolkovsky delta-v
      const idealDeltaV = cfg.twoStage
        ? cfg.vExhaustMs * Math.log(cfg.m0T / (cfg.m0T * 0.34)) + cfg.vExhaustMs * Math.log((cfg.m0T * 0.34 - cfg.dryMassT * 0.62) / Math.max(4, cfg.dryMassT * 0.38))
        : cfg.vExhaustMs * Math.log(cfg.m0T / Math.max(5, cfg.dryMassT));
      const burnedOut = stage === 3;
      const rocketY = 0.75 + Math.min(3.4, (altM / 150000) * 3.4);

      return {
        experimentId: 'ast-rocket',
        time: t,
        bodies: [
          { id: 'rk-pad', kind: 'box', position: [0, 0.08, 0], scale: [4.6, 0.16, 4.6], material: 'bakeliteDark', layer: 'apparatus' },
          { id: 'rk-body', kind: 'cylinder', position: [0, rocketY + 0.85, 0], scale: [0.34, 1.65, 0.34], material: 'ceramicWhite', layer: 'apparatus' },
          { id: 'rk-cone', kind: 'cone', position: [0, rocketY + 1.98, 0], scale: [0.34, 0.62, 0.34], material: 'enamelRed', layer: 'apparatus' },
          ...(!burnedOut && !cfg.invalid
            ? [{ id: 'rk-plume', kind: 'cone' as const, position: [0, rocketY - 0.38, 0] as Vec3, rotation: [Math.PI, 0, 0] as Vec3, scale: [0.28, 0.85, 0.28] as Vec3, material: 'tungstenHot' as const, layer: 'micro' as const }]
            : []),
        ],
        vectors: !cfg.invalid
          ? [
              { id: 'rk-thrust', origin: [0.6, rocketY + 0.6, 0], dir: [0, 1, 0], length: burnedOut ? 0.05 : 1.35, accent: 'electric', label: '\\vec{F}_{\\text{Schub}}', layer: 'forceVectors', formula: 'F_{\\text{Schub}} = \\dot{m} \\cdot v_{\\text{Aus}}' },
              { id: 'rk-fg', origin: [-0.6, rocketY + 0.6, 0], dir: [0, -1, 0], length: Math.max(0.25, (massT / cfg.m0T) * 1.0), accent: 'lorentz', label: '\\vec{F}_{\\text{G}}(t)', layer: 'forceVectors', formula: 'F_{\\text{G}} = m(t) \\cdot g(h)' },
            ]
          : [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Startrampe', position: [3.2, 2.8, 6.2], target: [0, 2.0, 0] },
          { id: 'pad', label: 'Triebwerk', position: [1.8, 1.2, 3.8], target: [0, 1.0, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Querachse', yAxis: '+y: Flughöhe h' },
        defaultView: '2d',
        workflowMode: 'run',
        workflowActionLabel: 'Rakete starten (Zündung)',
        validationError: cfg.invalid,
        view2D: {
          kind: 'science2D',
          title: '2D-Raketenstart: Tsiolkovsky-Gleichung, Stufentrennung & Max-Q',
          variant: 'rocket',
          rocket: {
            altKm: altM / 1000,
            vMs,
            aMs2,
            massT,
            m0T: cfg.m0T,
            dryMassT: cfg.dryMassT,
            stage,
            maxQKpa,
            qNowKpa,
            deltaVMs: idealDeltaV,
            burnedOut,
            time: t,
          },
        },
        statusBadge: cfg.invalid
          ? { label: 'Start blockiert (TWR ≤ 1)', detail: 'Schub kleiner als Gewichtskraft!', tone: 'alert' }
          : burnedOut
            ? { label: `MECO / Brennschluss (${(altM / 1000).toFixed(0)} km)`, detail: `v = ${(vMs / 1000).toFixed(2).replace('.', ',')} km/s`, tone: 'ok' }
            : stage === 2
              ? { label: 'Stufe 2 zündet (Masse abgeworfen!)', detail: `a = ${aMs2.toFixed(1).replace('.', ',')} m/s²`, tone: 'ok' }
              : qNowKpa > 20
                ? { label: `MAX-Q Belastung (${qNowKpa.toFixed(1).replace('.', ',')} kPa)`, detail: 'Höchster Staudruck der Atmosphäre', tone: 'warn' }
                : { label: `Stufe 1 aktiv (TWR ${cfg.twr0.toFixed(2).replace('.', ',')})`, detail: `m = ${massT.toFixed(0)} t`, tone: 'ok' },
        plot: {
          title: 'Raketen-Geschwindigkeit v(t) [m/s] (stark nichtlinear durch sinkende Masse m(t)!)',
          xLabel: 'Flugzeit t [s]',
          yLabel: 'Tempo v [m/s]',
          xMin: 0,
          xMax: Math.max(120, t + 5),
          yMin: 0,
          yMax: Math.max(4000, vMs * 1.15),
          cursorX: t,
          series: [{ id: 'rk-v', label: 'v(t) [m/s]', accent: 'motion', points: histV }],
        },
        derivativeCascade: {
          title: 'Raketen-Kaskade: Höhe h(t) → Tempo v(t) → Beschleunigung a(t) → Masse m(t)',
          xLabel: 'Flugzeit t [s]',
          xMin: 0,
          xMax: Math.max(120, t + 5),
          cursorX: t,
          channels: [
            { title: 'Höhe h(t)', yLabel: 'h [km]', yMin: 0, yMax: Math.max(120, (altM / 1000) * 1.15), accent: 'electric', points: histH, currentValue: `${(altM / 1000).toFixed(1).replace('.', ',')} km` },
            { title: 'Tempo v(t) = ḣ(t)', yLabel: 'v [m/s]', yMin: 0, yMax: Math.max(4000, vMs * 1.15), accent: 'motion', points: histV, currentValue: `${vMs.toFixed(0)} m/s` },
            { title: 'Beschleunigung a(t) = v̇(t)', yLabel: 'a [m/s²]', yMin: -12, yMax: Math.max(45, aMs2 * 1.2), accent: 'lorentz', points: histA, currentValue: `${aMs2.toFixed(1).replace('.', ',')} m/s²` },
            { title: 'Restmasse m(t)', yLabel: 'm [t]', yMin: 0, yMax: cfg.m0T * 1.05, accent: 'magnetic', points: histM, currentValue: `${massT.toFixed(0)} t` },
          ],
        },
        readouts: [
          { label: 'Flughöhe $h$', value: (altM / 1000).toFixed(1).replace('.', ','), unit: 'km', accent: 'electric' },
          { label: 'Tempo $v$', value: vMs.toFixed(0), unit: 'm/s', accent: 'motion' },
          { label: 'Beschleunigung $a$', value: aMs2.toFixed(1).replace('.', ','), unit: 'm/s²', accent: 'lorentz' },
          { label: 'Tsiolkovsky $\\Delta v$', value: idealDeltaV.toFixed(0), unit: 'm/s', accent: 'magnetic' },
        ],
        causalStepIndex: burnedOut ? 3 : stage === 2 ? 2 : 1,
        statusText: `Ziolkowski-Gleichung $\\Delta v = v_{\\text{Aus}} \\ln(m_0/m_{\\text{leer}}) = ${idealDeltaV.toFixed(0)}\\,\\text{m/s}$ · Weil $m(t)$ laufend sinkt, steigt $a(t)$ gegen Brennschluss drastisch an!`,
        metrics: { altKm: altM / 1000, vMs, aMs2, massT, idealDeltaV, maxQKpa },
      };
    },
  };
}

/** 8.2 Hertzsprung-Russell-Diagramm & Sternentwicklung (L = 4π R² σ T⁴) */
export function createHrdRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const massSolar = num(params, 'massSolar', 1.0);
      const evoStage = str(params, 'setupMode', 'main') as 'main' | 'giant' | 'dwarf';

      // Realistic astrophysical scaling relations
      let lumSolar = Math.pow(massSolar, 3.5);
      let radiusSolar = Math.pow(massSolar, 0.78);
      let tempK = 5778 * Math.pow(lumSolar / (radiusSolar * radiusSolar), 0.25);
      let stageLabel = 'Hauptreihe (Wasserstoffbrennen)';

      if (evoStage === 'giant') {
        radiusSolar = 35 * Math.pow(massSolar, 0.45);
        tempK = 3650;
        lumSolar = radiusSolar * radiusSolar * Math.pow(tempK / 5778, 4);
        stageLabel = 'Roter Riese (Heliumbrennen)';
      } else if (evoStage === 'dwarf') {
        radiusSolar = 0.012;
        tempK = 14500;
        lumSolar = radiusSolar * radiusSolar * Math.pow(tempK / 5778, 4);
        stageLabel = 'Weißer Zwerg (ausgebrannter Kern)';
      }

      const spectralClass =
        tempK > 30000 ? 'O' : tempK > 10000 ? 'B' : tempK > 7500 ? 'A' : tempK > 6000 ? 'F' : tempK > 5200 ? 'G' : tempK > 3700 ? 'K' : 'M';
      const lifetimeGyr = evoStage === 'main' ? 10 * Math.pow(massSolar, -2.5) : 0.2;

      const msCurve: Array<[number, number]> = [];
      for (let m = 0.2; m <= 12; m += 0.4) {
        msCurve.push([m, Math.log10(Math.pow(m, 3.5))]);
      }

      return {
        experimentId: 'ast-hrd',
        time: t,
        bodies: [
          { id: 'hrd-star', kind: 'sphere', position: [0, 1.5, 0], scale: [Math.min(2.2, Math.max(0.35, Math.cbrt(radiusSolar))), Math.min(2.2, Math.max(0.35, Math.cbrt(radiusSolar))), Math.min(2.2, Math.max(0.35, Math.cbrt(radiusSolar)))], material: tempK > 9000 ? 'glow:magnetic' : tempK < 4200 ? 'glow:lorentz' : 'tungstenHot', layer: 'apparatus' },
        ],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Stern', position: [0, 2.0, 5.2], target: [0, 1.5, 0] },
          { id: 'close', label: 'Oberfläche', position: [1.8, 1.8, 3.2], target: [0, 1.5, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Temperatur T (links heiß!)', yAxis: '+y: Leuchtkraft L' },
        defaultView: '2d',
        view2D: {
          kind: 'science2D',
          title: '2D-Hertzsprung-Russell-Diagramm (Spektralklassen O B A F G K M)',
          variant: 'hrd',
          hrd: { massSolar, tempK, lumSolar, radiusSolar, spectralClass, stageLabel },
        },
        statusBadge: { label: `Spektralklasse ${spectralClass} · ${stageLabel.split(' ')[0]}`, detail: `T = ${tempK.toFixed(0)} K · R = ${radiusSolar < 0.1 ? radiusSolar.toFixed(3) : radiusSolar.toFixed(1)} R_☉`, tone: 'ok' },
        plot: {
          title: 'Masse-Leuchtkraft-Beziehung log₁₀(L / L_☉) auf der Hauptreihe',
          xLabel: 'Sternmasse M [M_☉]',
          yLabel: 'log₁₀(L / L_☉)',
          xMin: 0,
          xMax: 12,
          yMin: -3,
          yMax: 4.5,
          cursorX: massSolar,
          series: [{ id: 'ml', label: 'L ∝ M^3,5', accent: 'electric', points: msCurve }],
        },
        readouts: [
          { label: 'Temperatur $T$', value: tempK.toFixed(0), unit: 'K', accent: tempK > 9000 ? 'magnetic' : 'electric' },
          { label: 'Leuchtkraft $L$', value: lumSolar >= 100 ? lumSolar.toFixed(0) : lumSolar < 0.1 ? lumSolar.toFixed(4) : lumSolar.toFixed(2), unit: 'L_☉', accent: 'electric' },
          { label: 'Radius $R$', value: radiusSolar < 0.1 ? radiusSolar.toFixed(3) : radiusSolar.toFixed(2), unit: 'R_☉', accent: 'lorentz' },
          { label: 'Lebensdauer', value: lifetimeGyr >= 1 ? lifetimeGyr.toFixed(1) : (lifetimeGyr * 1000).toFixed(0), unit: lifetimeGyr >= 1 ? 'Mrd. a' : 'Mio. a', accent: 'motion' },
        ],
        causalStepIndex: evoStage === 'main' ? 0 : evoStage === 'giant' ? 1 : 2,
        statusText: `Stefan-Boltzmann-Gesetz $L = 4\\pi R^2 \\sigma T^4$: ${stageLabel} ($T = ${tempK.toFixed(0)}\\,\\text{K}$, Spektralklasse ${spectralClass}).`,
        metrics: { tempK, lumSolar, radiusSolar, massSolar },
      };
    },
  };
}

/** 8.3 Kosmologische Rotverschiebung & Hubble-Gesetz (v = H₀·d, z = Δλ/λ₀) */
export function createRedshiftRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const distMpc = num(params, 'distMpc', 180);
      const h0 = num(params, 'h0', 70); // km/s/Mpc
      const vKms = h0 * distMpc;
      const beta = Math.min(0.95, (vKms * 1000) / CONST.c);
      // Relativistic Doppler/cosmological redshift
      const zRedshift = Math.sqrt((1 + beta) / (1 - beta)) - 1;
      const lambda0Nm = 656.3; // H-alpha rest line
      const lambdaObsNm = lambda0Nm * (1 + zRedshift);
      // Hubble time t_H = 1 / H_0 in Gyr (~978 / H_0)
      const hubbleGyr = 977.8 / Math.max(30, h0);

      const hubblePts: Array<[number, number]> = [];
      for (let d = 0; d <= 600; d += 25) {
        hubblePts.push([d, h0 * d]);
      }

      return {
        experimentId: 'ast-redshift',
        time: t,
        bodies: [
          { id: 'rs-earth', kind: 'sphere', position: [-2.6, 1.5, 0], scale: [0.32, 0.32, 0.32], material: 'accent:magnetic', layer: 'apparatus' },
          { id: 'rs-gal', kind: 'torus', position: [-1.4 + (distMpc / 600) * 4.4, 1.5, 0], rotation: [Math.PI / 2.6, 0.2, 0], scale: [0.55, 0.55, 0.14], material: 'glow:lorentz', layer: 'apparatus' },
        ],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Expansion', position: [0, 2.5, 6.2], target: [0, 1.5, 0] },
          { id: 'gal', label: 'Galaxie', position: [2.8, 2.0, 4.4], target: [0.8, 1.5, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Entfernung d [Mpc]', yAxis: '+y: Höhe' },
        defaultView: '2d',
        view2D: {
          kind: 'science2D',
          title: '2D-Spektroskopie: Kosmologische Rotverschiebung der Balmer-Linien',
          variant: 'redshift',
          redshift: { distMpc, h0, vKms, zRedshift, lambdaObsNm },
        },
        statusBadge: { label: `Rotverschiebung z = ${zRedshift.toFixed(3).replace('.', ',')}`, detail: `H_α: 656 → ${lambdaObsNm.toFixed(0)} nm`, tone: zRedshift > 0.1 ? 'warn' : 'ok' },
        plot: {
          title: `Hubble-Lemaître-Gesetz v(d) = H₀ · d (H₀ = ${h0} km/s/Mpc)`,
          xLabel: 'Entfernung d [Mpc]',
          yLabel: 'Fluchtgeschwindigkeit v [km/s]',
          xMin: 0,
          xMax: 600,
          yMin: 0,
          yMax: 48000,
          cursorX: distMpc,
          series: [{ id: 'hubble', label: 'v = H₀ · d', accent: 'lorentz', points: hubblePts }],
        },
        readouts: [
          { label: 'Rotverschiebung $z$', value: zRedshift.toFixed(4).replace('.', ','), unit: '', accent: 'lorentz' },
          { label: 'Fluchttempo $v$', value: vKms.toFixed(0), unit: 'km/s', accent: 'motion' },
          { label: '$\\text{H}_\\alpha$ beobachtet', value: lambdaObsNm.toFixed(1).replace('.', ','), unit: 'nm', accent: 'electric' },
          { label: 'Hubble-Alter $1/H_0$', value: hubbleGyr.toFixed(1).replace('.', ','), unit: 'Mrd. a', accent: 'magnetic' },
        ],
        causalStepIndex: 1,
        statusText: `Durch die Expansion des Raumes werden Lichtwellen gedehnt: Bei $d = ${distMpc}\\,\\text{Mpc}$ verschiebt sich $\\text{H}_\\alpha$ ($656{,}3\\,\\text{nm}$) auf $${lambdaObsNm.toFixed(1).replace('.', ',')}\\,\\text{nm}$ ($z = ${zRedshift.toFixed(3).replace('.', ',')}$).`,
        metrics: { distMpc, zRedshift, vKms, hubbleGyr },
      };
    },
  };
}

/** 8.4 Schwarzschildradius & Gravitationslinse (r_S = 2GM/c², Photonenbahn & Einstein-Ablenkung) */
export function createBlackHoleRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const massSolar = num(params, 'massSolar', 10); // Solar masses (1..100)
      const impactRs = num(params, 'impactRs', 3.4); // impact parameter b / r_S
      // Exact Schwarzschild radius: r_S = 2 G M / c^2 = 2.953 km * (M / M_sun)
      const rsKm = 2.95325 * massSolar;
      const bCritRs = (3 * Math.sqrt(3)) / 2; // ≈ 2.598 r_S (photon capture threshold!)
      const captured = impactRs <= bCritRs;
      // Einstein deflection angle Δα ≈ 2 * r_S / b (in rad, enhanced near photon sphere)
      const deflectRad = captured ? Math.PI : (2 / impactRs) * (1 + 1.15 / Math.max(0.35, impactRs - bCritRs + 0.35));
      const deflectDeg = Math.min(180, (deflectRad * 180) / Math.PI);
      const einsteinRingArcsec = Math.sqrt(massSolar) * 0.9;

      const deflCurve: Array<[number, number]> = [];
      for (let b = 2.65; b <= 10; b += 0.25) {
        const rad = (2 / b) * (1 + 1.15 / Math.max(0.35, b - bCritRs + 0.35));
        deflCurve.push([b, Math.min(180, (rad * 180) / Math.PI)]);
      }

      return {
        experimentId: 'ast-blackhole',
        time: t,
        bodies: [
          { id: 'bh-core', kind: 'sphere', position: [0, 1.5, 0], scale: [0.85, 0.85, 0.85], material: 'matteObsidian', layer: 'apparatus' },
          { id: 'bh-photon-ring', kind: 'torus', position: [0, 1.5, 0], rotation: [Math.PI / 2.2, 0.2, 0], scale: [1.35, 1.35, 0.08], material: 'tungstenHot', layer: 'micro' },
        ],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Ereignishorizont', position: [0, 3.0, 5.2], target: [0, 1.5, 0] },
          { id: 'ring', label: 'Photonensphäre', position: [2.6, 2.0, 3.6], target: [0, 1.5, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Lichtstrahl', yAxis: '+y: Stoßparameter b' },
        defaultView: '2d',
        view2D: {
          kind: 'science2D',
          title: '2D-Gravitationslinse: Lichtablenkung am Schwarzschild-Horizont',
          variant: 'blackhole',
          blackhole: { massSolar, rsKm, impactRs, deflectDeg, captured, einsteinRingArcsec, time: t },
        },
        statusBadge: captured
          ? { label: 'PHOTON EINGEFANGEN (b ≤ 2,60 r_S)', detail: 'Überschreitet die Photonensphäre → Ereignishorizont', tone: 'alert' }
          : { label: `Gravitationslinse: Δα = ${deflectDeg.toFixed(1).replace('.', ',')}°`, detail: `r_S = ${rsKm.toFixed(1).replace('.', ',')} km`, tone: 'ok' },
        plot: {
          title: 'Lichtablenkung Δα(b/r_S) am Schwarzen Loch (Einfanggrenze 2,60 r_S)',
          xLabel: 'Stoßparameter b / r_S',
          yLabel: 'Ablenkwinkel Δα [°]',
          xMin: 2.5,
          xMax: 10,
          yMin: 0,
          yMax: 185,
          cursorX: Math.max(2.6, impactRs),
          series: [{ id: 'defl', label: 'Ablenkung Δα [°]', accent: 'electric', points: deflCurve }],
        },
        readouts: [
          { label: 'Schwarzschildradius $r_{\\text{S}}$', value: rsKm.toFixed(1).replace('.', ','), unit: 'km', accent: 'lorentz' },
          { label: 'Photonensphäre $1{,}5\\,r_{\\text{S}}$', value: (1.5 * rsKm).toFixed(1).replace('.', ','), unit: 'km', accent: 'electric' },
          { label: 'Ablenkwinkel $\\Delta\\alpha$', value: captured ? 'Einfang' : deflectDeg.toFixed(1).replace('.', ','), unit: captured ? '' : '°', accent: 'magnetic' },
          { label: 'Stoßparameter $b$', value: impactRs.toFixed(2).replace('.', ','), unit: 'r_S', accent: 'motion' },
        ],
        causalStepIndex: captured ? 2 : 1,
        statusText: captured
          ? `Stoßparameter $b = ${impactRs.toFixed(2).replace('.', ',')}\\,r_{\\text{S}} \\le 2{,}60\\,r_{\\text{S}}$: Das Lichtquant spiralt unumkehrbar in den Ereignishorizont!`
          : `Raumzeitkrümmung lenkt das Licht um $\\Delta\\alpha = ${deflectDeg.toFixed(1).replace('.', ',')}^\\circ$ ab ($r_{\\text{S}} = \\frac{2GM}{c^2} = ${rsKm.toFixed(1).replace('.', ',')}\\,\\text{km}$).`,
        metrics: { rsKm, deflectDeg, captured: captured ? 1 : 0 },
      };
    },
  };
}

// ============================================================================
// 09 AERODYNAMIK & FLUGPHYSIK (BERUF / PRAXIS · LUFT- & RAUMFAHRT)
// ============================================================================

/** 9.1 Tragfläche im 2D-Windkanal (Anstellwinkel α, Auftrieb, Widerstand, Polardiagramm & Strömungsabriss/Stall!) */
export function createAirfoilRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const alphaDeg = num(params, 'alphaDeg', 6);
      const vMs = num(params, 'vMs', 70); // ~250 km/h approach / takeoff speed
      const camber = num(params, 'camber', 0.04); // profile camber (0 = symmetric, 0.06 = high lift)
      const rho = 1.225;
      const wingAreaM2 = 122; // A320 reference wing area

      const alphaCrit = 15.0 + camber * 45; // critical stall angle ~15–17.5°
      const stalled = alphaDeg > alphaCrit;
      const evalCL = (a: number): number => {
        const a0 = -camber * 90; // zero-lift angle
        const linear = 0.108 * (a - a0);
        if (a <= alphaCrit) return Math.max(-0.8, linear);
        const over = a - alphaCrit;
        const peak = 0.108 * (alphaCrit - a0);
        // Sharp post-stall lift collapse!
        return Math.max(0.35, peak * Math.exp(-over * 0.14) - over * 0.035);
      };
      const evalCD = (a: number): number => {
        const cl = evalCL(a);
        const base = 0.018 + 0.048 * cl * cl;
        return a > alphaCrit ? base + 0.042 * (a - alphaCrit) : base;
      };

      const cL = evalCL(alphaDeg);
      const cD = evalCD(alphaDeg);
      const qDyn = 0.5 * rho * vMs * vMs;
      const liftKn = (qDyn * wingAreaM2 * cL) / 1000;
      const dragKn = (qDyn * wingAreaM2 * cD) / 1000;
      const glideRatio = liftKn / Math.max(0.1, dragKn);

      const clCurve: Array<[number, number]> = [];
      for (let a = -6; a <= 24; a += 0.5) {
        clCurve.push([a, evalCL(a)]);
      }

      return {
        experimentId: 'aero-airfoil',
        time: t,
        bodies: [
          { id: 'af-base', kind: 'box', position: [0, 0.08, 0], scale: [6.4, 0.16, 3.6], material: 'bakeliteDark', layer: 'apparatus' },
          { id: 'af-wing', kind: 'box', position: [0, 1.5, 0], rotation: [0, 0, -(alphaDeg * Math.PI) / 180], scale: [2.8, 0.24, 1.8], material: 'brushedAlu', layer: 'apparatus' },
        ],
        vectors: [
          { id: 'af-lift', origin: [0, 1.55, 0], dir: [0, cL >= 0 ? 1 : -1, 0], length: Math.min(1.6, Math.abs(cL) * 0.85), accent: 'motion', label: '\\vec{F}_{\\text{A}}', layer: 'forceVectors', formula: 'F_{\\text{A}} = \\frac{1}{2} \\rho v^2 A c_{\\text{A}}(\\alpha)' },
          { id: 'af-drag', origin: [0, 1.55, 0], dir: [1, 0, 0], length: Math.min(1.3, cD * 2.2), accent: 'lorentz', label: '\\vec{F}_{\\text{W}}', layer: 'forceVectors', formula: 'F_{\\text{W}} = \\frac{1}{2} \\rho v^2 A c_{\\text{W}}(\\alpha)' },
        ],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Windkanal', position: [0.4, 2.2, 5.4], target: [0, 1.5, 0] },
          { id: 'profile', label: 'Profilschnitt', position: [0, 1.5, 4.6], target: [0, 1.5, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Anströmung v', yAxis: '+y: Auftrieb F_A' },
        defaultView: '2d',
        view2D: {
          kind: 'science2D',
          title: '2D-Windkanal: Tragflächenprofil, Stromlinien & Strömungsabriss (Stall)',
          variant: 'airfoil',
          airfoil: { alphaDeg, vMs, cL, cD, liftKn, dragKn, stalled, camber, time: t },
        },
        statusBadge: stalled
          ? { label: `STRÖMUNGSABRISS (STALL · α > ${alphaCrit.toFixed(0)}°)!`, detail: 'Auftrieb bricht ein · Wirbelschleppe!', tone: 'alert' }
          : alphaDeg > alphaCrit - 2.5
            ? { label: `Nahe Stall-Grenze (α_krit ≈ ${alphaCrit.toFixed(1).replace('.', ',')}°)`, detail: `c_A = ${cL.toFixed(2).replace('.', ',')}`, tone: 'warn' }
            : { label: `Laminare Strömung (Gleitzahl ${glideRatio.toFixed(1).replace('.', ',')})`, detail: `F_A = ${liftKn.toFixed(0)} kN`, tone: 'ok' },
        plot: {
          title: `Auftriebspolare c_A(α) (Stall-Abriss bei α_krit ≈ ${alphaCrit.toFixed(1).replace('.', ',')}°)`,
          xLabel: 'Anstellwinkel α [°]',
          yLabel: 'Auftriebsbeiwert c_A',
          xMin: -6,
          xMax: 24,
          yMin: -0.6,
          yMax: 2.3,
          cursorX: alphaDeg,
          series: [{ id: 'cl-alpha', label: 'c_A(α)', accent: stalled ? 'lorentz' : 'motion', points: clCurve }],
        },
        readouts: [
          { label: 'Auftrieb $F_{\\text{A}}$', value: liftKn.toFixed(0), unit: 'kN', accent: stalled ? 'lorentz' : 'motion' },
          { label: 'Widerstand $F_{\\text{W}}$', value: dragKn.toFixed(1).replace('.', ','), unit: 'kN', accent: 'lorentz' },
          { label: 'Beiwerte $c_{\\text{A}} / c_{\\text{W}}$', value: `${cL.toFixed(2).replace('.', ',')} / ${cD.toFixed(3).replace('.', ',')}`, unit: '', accent: 'electric' },
          { label: 'Gleitzahl $F_{\\text{A}}/F_{\\text{W}}$', value: glideRatio.toFixed(1).replace('.', ','), unit: '', accent: 'magnetic' },
        ],
        causalStepIndex: stalled ? 3 : 1,
        statusText: stalled
          ? `Kritischer Anstellwinkel ($\\alpha_{\\text{krit}} \\approx ${alphaCrit.toFixed(1).replace('.', ',')}^\\circ$) überschritten: Die Grenzschicht löst ab — Auftrieb bricht ein, Widerstand explodiert (Stall)!`
          : `Anstellwinkel $\\alpha = ${alphaDeg.toFixed(1).replace('.', ',')}^\\circ$, $v = ${(vMs * 3.6).toFixed(0)}\\,\\text{km/h}$: Umlenkung & Unterdruck oben erzeugen $F_{\\text{A}} = ${liftKn.toFixed(0)}\\,\\text{kN}$ (A320 Gewicht $\\approx 735\\,\\text{kN}$).`,
        metrics: { cL, cD, liftKn, dragKn, stalled: stalled ? 1 : 0 },
      };
    },
  };
}

/** 9.2 Flugzeug-Startabbruch & Karbon-Bremse (RTO bei V₁ — A320/A350, trocken/nass/Eis, > 1000 °C, Runway Overrun!) */
export function createAircraftRtoRuntime(): ExperimentRuntime {
  let t = 0;
  let vMs = 74;
  let usedM = 0;
  let brakeTempC = 65;
  let histS: Array<[number, number]> = [[0, 0]];
  let histV: Array<[number, number]> = [[0, 144]];
  let histA: Array<[number, number]> = [[0, 0]];

  const getRtoCfg = (params: ParamValues) => {
    const aircraft = str(params, 'aircraft', 'a320') as 'a320' | 'a350';
    const surface = str(params, 'surface', 'dry') as 'dry' | 'wet' | 'ice';
    const v1Kts = num(params, 'v1Kts', aircraft === 'a350' ? 156 : 144);
    const runwayM = num(params, 'runwayM', 2400);
    const reverserOn = bool(params, 'reverserOn', true);
    const spoilersOn = bool(params, 'spoilersOn', true);
    const massKg = aircraft === 'a350' ? 255000 : 75000;
    const carbonMassKg = aircraft === 'a350' ? 540 : 210; // carbon-carbon brake heat-sink mass (c ≈ 1150 J/(kg K))
    const mu = surface === 'dry' ? 0.52 : surface === 'wet' ? 0.28 : 0.11;
    // Take-off acceleration roll up to V1 already consumes roughly 48% of nominal field!
    const v1Ms = v1Kts * 0.514444;
    const startDistM = Math.min(runwayM * 0.65, (v1Ms * v1Ms) / (2 * 2.5));
    return { aircraft, surface, v1Kts, v1Ms, runwayM, reverserOn, spoilersOn, massKg, carbonMassKg, mu, startDistM };
  };

  return {
    reset(params) {
      const cfg = getRtoCfg(params);
      t = 0;
      vMs = cfg.v1Ms;
      usedM = cfg.startDistM;
      brakeTempC = 75;
      histS = [[0, usedM]];
      histV = [[0, cfg.v1Kts]];
      histA = [[0, 0]];
    },
    step(dt, params) {
      const cfg = getRtoCfg(params);
      if (vMs <= 0.1) {
        vMs = 0;
        return;
      }
      const sub = 4;
      const h = (dt * 2.0) / sub;
      for (let i = 0; i < sub; i++) {
        if (vMs <= 0.1) {
          vMs = 0;
          break;
        }
        // Ground spoilers dump wing lift so normal force on main landing gear rises dramatically!
        const liftFrac = cfg.spoilersOn ? 0.08 * Math.pow(vMs / cfg.v1Ms, 2) : 0.62 * Math.pow(vMs / cfg.v1Ms, 2);
        const normalN = cfg.massKg * CONST.g * Math.max(0.15, 1 - liftFrac);
        const fBrakeN = cfg.mu * normalN;
        const fRevN = cfg.reverserOn ? cfg.massKg * 0.55 : 0;
        const fAeroN = (cfg.spoilersOn ? 13.5 : 6.0) * vMs * vMs;
        const aDecel = (fBrakeN + fRevN + fAeroN) / cfg.massKg;
        const vNext = Math.max(0, vMs - aDecel * h);
        const ds = 0.5 * (vMs + vNext) * h;
        usedM += ds;
        // Carbon brakes absorb fBrakeN * ds!
        const dQ = fBrakeN * ds;
        brakeTempC = Math.min(1650, brakeTempC + dQ / (cfg.carbonMassKg * 1150));
        vMs = vNext;
        t += h;
      }

      const liftFracNow = cfg.spoilersOn ? 0.08 * Math.pow(vMs / Math.max(1, cfg.v1Ms), 2) : 0.62 * Math.pow(vMs / Math.max(1, cfg.v1Ms), 2);
      const aShow = vMs <= 0.1 ? 0 : (cfg.mu * CONST.g * Math.max(0.15, 1 - liftFracNow) + (cfg.reverserOn ? 1.15 : 0));
      if (histV.length === 0 || t - histV[histV.length - 1][0] >= 0.18) {
        histS.push([t, usedM]);
        histV.push([t, vMs / 0.514444]);
        histA.push([t, aShow]);
        if (histV.length > 220) {
          histS.shift();
          histV.shift();
          histA.shift();
        }
      }
    },
    snapshot(params): ExperimentSnapshot {
      const cfg = getRtoCfg(params);
      const vNowKts = vMs / 0.514444;
      const stopped = vMs <= 0.1;
      const overrun = usedM > cfg.runwayM;
      const remM = cfg.runwayM - usedM;

      return {
        experimentId: 'aero-rto-brake',
        time: t,
        bodies: [
          { id: 'rto-rwy', kind: 'box', position: [0, 0.08, 0], scale: [9.0, 0.16, 2.8], material: cfg.surface === 'ice' ? 'labGlass' : 'bakeliteDark', layer: 'apparatus' },
          { id: 'rto-fuselage', kind: 'cylinder', position: [-3.2 + Math.min(6.4, (usedM / cfg.runwayM) * 6.4), 0.85, 0], rotation: [0, 0, Math.PI / 2], scale: [0.36, 2.2, 0.36], material: 'ceramicWhite', layer: 'apparatus' },
          { id: 'rto-brake-glow', kind: 'sphere', position: [-3.2 + Math.min(6.4, (usedM / cfg.runwayM) * 6.4), 0.36, 0.42], scale: [0.16, 0.16, 0.16], material: brakeTempC > 750 ? 'tungstenHot' : brakeTempC > 350 ? 'tungstenWarm' : 'darkSteel', layer: 'micro' },
        ],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Startbahn', position: [0, 3.2, 6.8], target: [0, 0.6, 0] },
          { id: 'gear', label: 'Karbon-Bremse', position: [1.8, 1.4, 3.4], target: [0, 0.6, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Startbahn (m)', yAxis: '+y: Höhe' },
        defaultView: '2d',
        workflowMode: 'run',
        workflowActionLabel: stopped ? 'RTO wiederholen' : 'Startabbruch (RTO) auslösen',
        view2D: {
          kind: 'science2D',
          title: `2D-Startabbruch (RTO bei V₁): ${cfg.aircraft.toUpperCase()} · Karbon-Bremsen & Bahnlänge`,
          variant: 'aircraftRto',
          aircraftRto: {
            aircraft: cfg.aircraft,
            surface: cfg.surface,
            v1Kts: cfg.v1Kts,
            vNowKts,
            runwayM: cfg.runwayM,
            usedM,
            brakeTempC,
            reverserOn: cfg.reverserOn,
            spoilersOn: cfg.spoilersOn,
            overrun,
            stopped,
            time: t,
          },
        },
        statusBadge: overrun
          ? { label: `RUNWAY OVERRUN (+${Math.abs(remM).toFixed(0)} m über Ende!)`, detail: 'Ab V₁ hätte abgehoben werden müssen!', tone: 'alert' }
          : stopped
            ? { label: `Sicher gestoppt (Restbahn ${remM.toFixed(0)} m)`, detail: `Karbon-Bremse ${brakeTempC.toFixed(0)} °C`, tone: 'ok' }
            : brakeTempC > 950
              ? { label: `Weißglut-Karbonbremsen (${brakeTempC.toFixed(0)} °C!)`, detail: `${vNowKts.toFixed(0)} kt · Rest ${Math.max(0, remM).toFixed(0)} m`, tone: 'warn' }
              : { label: `RTO-Vollbremsung aktiv (${vNowKts.toFixed(0)} kt)`, detail: `Restbahn ${Math.max(0, remM).toFixed(0)} m`, tone: 'warn' },
        plot: {
          title: 'RTO-Bremsweg s(t) gegen verfügbare Startbahnlänge',
          xLabel: 'Bremszeit t [s]',
          yLabel: 'Strecke auf Bahn s [m]',
          xMin: 0,
          xMax: Math.max(25, t + 2),
          yMin: 0,
          yMax: Math.max(cfg.runwayM * 1.15, usedM * 1.1),
          cursorX: t,
          series: [{ id: 'rto-s', label: 'Position s(t) [m]', accent: overrun ? 'lorentz' : 'electric', points: histS }],
        },
        derivativeCascade: {
          title: 'RTO-Ableitungskaskade: Bahnposition s(t) → Tempo v(t) → Verzögerung |a(t)|',
          xLabel: 'Bremszeit t [s]',
          xMin: 0,
          xMax: Math.max(25, t + 2),
          cursorX: t,
          channels: [
            { title: 'Bahnposition s(t)', yLabel: 's [m]', yMin: 0, yMax: Math.max(cfg.runwayM * 1.15, usedM * 1.1), accent: overrun ? 'lorentz' : 'electric', points: histS, currentValue: `${usedM.toFixed(0)} / ${cfg.runwayM} m` },
            { title: 'Tempo v(t)', yLabel: 'v [kt]', yMin: 0, yMax: cfg.v1Kts * 1.1, accent: 'motion', points: histV, currentValue: `${vNowKts.toFixed(0)} kt` },
            { title: 'Verzögerung |a(t)|', yLabel: 'a [m/s²]', yMin: 0, yMax: 8, accent: 'lorentz', points: histA, currentValue: `${(histA[histA.length - 1]?.[1] ?? 0).toFixed(2).replace('.', ',')} m/s²` },
          ],
        },
        readouts: [
          { label: 'Tempo $v$', value: vNowKts.toFixed(0), unit: 'kt', accent: 'motion' },
          { label: 'Restbahn', value: remM.toFixed(0), unit: 'm', accent: overrun ? 'lorentz' : 'electric' },
          { label: 'Karbon-Bremse $T$', value: brakeTempC.toFixed(0), unit: '°C', accent: brakeTempC > 900 ? 'lorentz' : 'electric' },
          { label: 'Reibwert $\\mu$', value: cfg.mu.toFixed(2).replace('.', ','), unit: cfg.surface === 'dry' ? 'trocken' : cfg.surface === 'wet' ? 'nass' : 'Eis', accent: 'magnetic' },
        ],
        causalStepIndex: overrun ? 3 : stopped ? 2 : 1,
        statusText: overrun
          ? `Runway Overrun! Auf ${cfg.surface === 'ice' ? 'vereister' : cfg.surface === 'wet' ? 'nasser' : 'zu kurzer'} Bahn reicht die Reibkraft ($\\mu = ${cfg.mu.toFixed(2).replace('.', ',')}$) nicht mehr — nach $V_1$ ist Weiterstarten sicherer!`
          : `RTO bei $V_1 = ${cfg.v1Kts}\\,\\text{kt}$: Spoiler erhöhen $F_{\\text{N}}$, Karbonbremsen nehmen die gewaltige kinetische Energie auf ($T = ${brakeTempC.toFixed(0)}\\,^\\circ\\text{C}$).`,
        metrics: { usedM, remM, brakeTempC, overrun: overrun ? 1 : 0, stopped: stopped ? 1 : 0 },
      };
    },
  };
}
