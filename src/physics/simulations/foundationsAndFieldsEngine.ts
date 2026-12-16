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
// GRUNDPRINZIPIEN (PURE INTERACTIVE 2D-ONLY LABS — ZERO FAKE 3D PLACEHOLDERS!)
// ============================================================================

/** Grundprinzip 1: Magnet-Labor mit interaktiver Maus-Hall-Sonde & Kompass-Matrix */
export function createMagnetLabRuntime(): ExperimentRuntime {
  let t = 0;
  let probeNormX = 0.5;
  let probeNormY = 0.32;
  let probeActive = false;

  const evalFieldAtNorm = (
    nx: number,
    ny: number,
    setup: 'bar' | 'horseshoe' | 'attract' | 'repel',
    strength: number,
    sepFrac: number
  ): { bx: number; by: number; bMt: number; angleDeg: number } => {
    // Normalized pole layout matching science2dRenderer exactly
    const poles: Array<{ x: number; y: number; q: number }> = [];
    if (setup === 'bar') {
      poles.push({ x: 0.36, y: 0.52, q: 1 }, { x: 0.64, y: 0.52, q: -1 });
    } else if (setup === 'horseshoe') {
      poles.push({ x: 0.60, y: 0.38, q: 1 }, { x: 0.60, y: 0.66, q: -1 });
    } else {
      const gap = 0.08 + sepFrac * 0.14;
      const repel = setup === 'repel';
      poles.push(
        { x: 0.5 - gap - 0.16, y: 0.52, q: -1 },
        { x: 0.5 - gap, y: 0.52, q: 1 },
        { x: 0.5 + gap, y: 0.52, q: repel ? 1 : -1 },
        { x: 0.5 + gap + 0.16, y: 0.52, q: repel ? -1 : 1 }
      );
    }

    let bx = 0;
    let by = 0;
    for (const p of poles) {
      const dx = nx - p.x;
      const dy = (ny - p.y) * 0.66;
      const r2 = dx * dx + dy * dy + 0.0028;
      const inv = (p.q * strength * 1.45) / Math.pow(r2, 1.5);
      bx += dx * inv;
      by += dy * inv;
    }
    const bMt = Math.min(420, Math.hypot(bx, by));
    const angleDeg = (Math.atan2(by, bx) * 180) / Math.PI;
    return { bx, by, bMt, angleDeg };
  };

  return {
    reset() {
      t = 0;
      probeNormX = 0.5;
      probeNormY = 0.32;
      probeActive = false;
    },
    step(dt) {
      t += dt;
    },
    onPointer2D(ev) {
      if (ev.type === 'down' || (ev.type === 'move' && ev.dragging)) {
        probeNormX = Math.max(0.06, Math.min(0.94, ev.normX));
        probeNormY = Math.max(0.14, Math.min(0.88, ev.normY));
        probeActive = true;
      }
      return undefined;
    },
    snapshot(params): ExperimentSnapshot {
      const setup = str(params, 'setup', 'bar') as 'bar' | 'horseshoe' | 'attract' | 'repel';
      const strength = num(params, 'strength', 1.0);
      const sepFrac = num(params, 'sepFrac', 0.45);
      const showCompass = bool(params, 'showCompass', true);
      const showFilings = bool(params, 'showFilings', false);
      const showFieldLines = bool(params, 'showFieldLines', true);

      const probeField = evalFieldAtNorm(probeNormX, probeNormY, setup, strength, sepFrac);
      const distCm = Math.max(1.5, Math.hypot((probeNormX - 0.5) * 32, (probeNormY - 0.52) * 22));

      const bProfile: Array<[number, number]> = [];
      for (let r = 2; r <= 20; r += 0.6) {
        bProfile.push([r, Math.min(250, (420 * strength) / Math.pow(r / 3.5, 3))]);
      }

      return {
        experimentId: 'found-magnet',
        time: t,
        bodies: [{ id: 'mag-2d-anchor', kind: 'box', position: [0, 0.08, 0], scale: [1, 0.1, 1], material: 'bakeliteDark', layer: 'apparatus' }],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: '2D-Feld', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'detail', label: 'Sonde', position: [0, 3, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Magnetachse', yAxis: '+y: Querachse' },
        defaultView: '2d',
        only2D: true,
        interactive2DHint: 'Ziehen: Hall-Sonde im Feld bewegen',
        view2D: {
          kind: 'foundation2D',
          title: '2D-Magnet-Labor: Feldlinien, Kompass-Matrix & bewegliche Hall-Sonde',
          variant: 'magnet',
          magnet: {
            setup,
            strength,
            showCompass,
            showFilings,
            showFieldLines,
            sepFrac,
            probeX: probeNormX,
            probeY: probeNormY,
            probeActive,
            bProbeMt: probeField.bMt,
            bProbeAngleDeg: probeField.angleDeg,
          },
        },
        statusBadge:
          setup === 'attract'
            ? { label: 'Anziehung (N ↔ S)', detail: `Sonde: B = ${probeField.bMt.toFixed(1).replace('.', ',')} mT`, tone: 'ok' }
            : setup === 'repel'
              ? { label: 'Abstoßung (N ↔ N)', detail: 'Feldfreier Nullpunkt im Zentrum (B = 0)', tone: 'warn' }
              : setup === 'horseshoe'
                ? { label: 'Nahezu homogenes Spaltfeld', detail: `Sonde: ${probeField.bMt.toFixed(1).replace('.', ',')} mT`, tone: 'ok' }
                : { label: 'Dipol-Magnetfeld (N → S)', detail: `Sonde: ${probeField.bMt.toFixed(1).replace('.', ',')} mT · Ziehen zum Messen`, tone: 'neutral' },
        plot: {
          title: 'Abnahme der magnetischen Flussdichte B(r) ∝ 1/r³',
          xLabel: 'Abstand r [cm]',
          yLabel: 'Flussdichte B [mT]',
          xMin: 2,
          xMax: 20,
          yMin: 0,
          yMax: 260,
          cursorX: Math.min(20, distCm),
          series: [{ id: 'b-r', label: 'B(r) [mT]', accent: 'magnetic', points: bProfile }],
        },
        readouts: [
          { label: 'Hall-Sonde $B$', value: probeField.bMt.toFixed(1).replace('.', ','), unit: 'mT', accent: 'magnetic' },
          { label: 'Feldwinkel $\\varphi$', value: `${probeField.angleDeg.toFixed(0)}`, unit: '°', accent: 'electric' },
          { label: 'Sondenabstand $r$', value: distCm.toFixed(1).replace('.', ','), unit: 'cm', accent: 'neutral' },
          { label: 'Konfiguration', value: setup === 'bar' ? 'Stabmagnet' : setup === 'horseshoe' ? 'Hufeisen' : setup === 'attract' ? 'Anziehung' : 'Abstoßung', unit: '', accent: 'lorentz' },
        ],
        causalStepIndex: setup === 'repel' ? 2 : 1,
        statusText:
          setup === 'repel'
            ? 'Gleichnamige Pole ($\\text{N} \\leftrightarrow \\text{N}$) stoßen sich ab — bewege die Hall-Sonde per Maus ins Zentrum ($B \\to 0\\,\\text{mT}$).'
            : `Ziehe mit der Maus über die 2D-Fläche, um die Hall-Sonde zu verschieben: $B = ${probeField.bMt.toFixed(1).replace('.', ',')}\\,\\text{mT}$ unter $${probeField.angleDeg.toFixed(0)}^\\circ$.`,
        metrics: { bProbeMt: probeField.bMt, strength, isRepel: setup === 'repel' ? 1 : 0 },
      };
    },
  };
}

/** Grundprinzip 2: Wie Strom fließt — interaktiver 2D-Potential-Stromkreis & klickbare 10-A-Sicherung */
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
    onPointer2D(ev, params) {
      if (ev.type !== 'down') return;
      // Click on fuse box (top-left x ~0.30..0.42, y ~0.20..0.34) to replace blown fuse!
      if (ev.normX >= 0.28 && ev.normX <= 0.44 && ev.normY >= 0.18 && ev.normY <= 0.36 && fuseBlown) {
        fuseBlown = false;
        wireTempC = 24;
        return { shortCircuit: false };
      }
      // Click on short-circuit zone (x ~0.42..0.52, y ~0.36..0.68) to toggle short-circuit bridge!
      if (ev.normX >= 0.40 && ev.normX <= 0.54 && ev.normY >= 0.36 && ev.normY <= 0.70) {
        const curShort = bool(params, 'shortCircuit', false);
        if (curShort) {
          fuseBlown = false;
          wireTempC = 24;
        }
        return { shortCircuit: !curShort };
      }
    },
    step(dt, params) {
      const topology = str(params, 'topology', 'series') as 'single' | 'series' | 'parallel';
      const uV = num(params, 'voltageV', 12);
      const r1 = Math.max(1, num(params, 'r1Ohm', 6));
      const r2 = Math.max(1, num(params, 'r2Ohm', 12));
      const shortCircuit = bool(params, 'shortCircuit', false);

      if (!shortCircuit && wireTempC <= 26) {
        fuseBlown = false;
      }

      const rEq = shortCircuit
        ? 0.35
        : topology === 'single'
          ? r1
          : topology === 'series'
            ? r1 + r2
            : (r1 * r2) / (r1 + r2);
      const iNow = fuseBlown ? 0 : uV / rEq;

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

      return {
        experimentId: 'found-current',
        time: t,
        bodies: [{ id: 'cur-2d-anchor', kind: 'box', position: [0, 0.08, 0], scale: [1, 0.1, 1], material: 'bakeliteDark', layer: 'apparatus' }],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: '2D-Stromkreis', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'fuse', label: 'Sicherung', position: [0, 3, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Leiterachse', yAxis: '+y: Zweige' },
        defaultView: '2d',
        only2D: true,
        interactive2DHint: 'Klick: Sicherung tauschen / Kurzschluss',
        view2D: {
          kind: 'foundation2D',
          title: '2D-Stromkreis: Potentialprofil, Elektronendrift & 10-A-Schmelzsicherung',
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
          ? { label: 'KURZSCHLUSS · Sicherung ausgelöst!', detail: 'Klick auf Sicherung zum Tauschen', tone: 'alert' }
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
          ? 'Die 10-A-Schmelzsicherung hat den Kurzschluss unterbrochen — klicke direkt auf die Sicherung im Schaltbild oder auf Reset.'
          : shortCircuit
            ? `Kurzschluss-Brücke aktiv ($R \\approx 0{,}35\\,\\Omega$): Extremstrom $I = ${iTotalA.toFixed(1).replace('.', ',')}\\,\\text{A}$ erhitzt den Leiter rapide!`
            : `Ohmsches Gesetz $I = \\frac{U}{R_{\\text{ges}}} = ${iTotalA.toFixed(2).replace('.', ',')}\\,\\text{A}$ · ${showConventional ? 'Technische Richtung (+ → −)' : 'Elektronendrift (− → +)'} aktiv.`,
        metrics: { iTotalA, rEq, wireTempC, fuseBlown: fuseBlown ? 1 : 0 },
      };
    },
  };
}

/** Grundprinzip 3: 2D-DIN-Schaltplan-Explorer mit klickbarem Hauptschalter & Messgeräte-Diagnose */
export function createCircuitExplorer2DRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    onPointer2D(ev, params) {
      if (ev.type !== 'down') return;
      // Click on top switch S (center x 0.40..0.60, y 0.16..0.34)
      if (ev.normX >= 0.38 && ev.normX <= 0.62 && ev.normY >= 0.14 && ev.normY <= 0.36) {
        return { switchClosed: !bool(params, 'switchClosed', true) };
      }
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
        faultKind = 'short';
        fuseBlown = uV / 0.1 > 10;
        iCircuitA = fuseBlown ? 0 : uV / 0.1;
        uLoadV = 0;
      } else if (preset === 'voltmeterWrong') {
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
        bodies: [{ id: 'c2d-anchor', kind: 'box', position: [0, 0.08, 0], scale: [1, 0.1, 1], material: 'bakeliteDark', layer: 'apparatus' }],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'DIN-Schaltplan', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'meters', label: 'Messgeräte', position: [0, 3, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Schaltplan', yAxis: '+y: Zweig' },
        defaultView: '2d',
        only2D: true,
        interactive2DHint: 'Klick auf Schalter S: Ein / Aus',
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
            ? { label: 'Schalter offen (I = 0 A)', detail: 'Klick auf Schalter S zum Schließen', tone: 'neutral' }
            : faultKind === 'short'
              ? { label: 'FEHLANSCHLUSS: Kurzschluss!', detail: 'Amperemeter niemals parallel anschließen!', tone: 'alert' }
              : faultKind === 'open'
                ? { label: 'FEHLANSCHLUSS: Voltmeter in Reihe', detail: 'R_i ≈ 10 MΩ blockiert den Strom (Lampe dunkel)', tone: 'warn' }
                : { label: 'Schaltung korrekt (A in Reihe, V parallel)', detail: `I = ${iCircuitA.toFixed(2).replace('.', ',')} A · U = ${uLoadV.toFixed(1).replace('.', ',')} V`, tone: 'ok' },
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

/** Grundprinzip 4 (NEU): Strahlenoptik — Sammellinse, Zerstreuungslinse & Prisma mit verschiebbarem Gegenstand! */
export function createOpticsLensRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    onPointer2D(ev, params): ParamValues | undefined {
      if (ev.type !== 'down' && !(ev.type === 'move' && ev.dragging)) return;
      const lensKind = str(params, 'lensKind', 'convex');
      if (lensKind === 'prism') {
        // Drag vertically to change incidence angle
        const ang = Math.round(Math.max(15, Math.min(70, 15 + ev.normY * 55)));
        return { incidenceDeg: ang };
      }
      // Lens sits at normX = 0.50; left half maps g from 60 cm (normX=0.08) down to 5 cm (normX=0.46)
      if (ev.normX < 0.48) {
        const gCm = Math.round(Math.max(5, Math.min(60, ((0.50 - ev.normX) / 0.42) * 60)));
        return { objDistCm: gCm };
      }
      return undefined;
    },
    snapshot(params): ExperimentSnapshot {
      const lensKind = str(params, 'lensKind', 'convex') as 'convex' | 'concave' | 'prism';
      const fAbs = num(params, 'focalCm', 15);
      const fCm = lensKind === 'concave' ? -fAbs : fAbs;
      const gCm = num(params, 'objDistCm', 30);
      const objHCm = num(params, 'objHeightCm', 8);
      const nGlass = num(params, 'nGlass', 1.52);
      const incidenceDeg = num(params, 'incidenceDeg', 42);

      // Thin lens equation: 1/f = 1/g + 1/b => b = (f * g) / (g - f)
      const atFocus = lensKind === 'convex' && Math.abs(gCm - fCm) < 0.6;
      const bCm = atFocus ? 999 : (fCm * gCm) / (gCm - fCm);
      const mag = atFocus ? 99 : -bCm / gCm;
      const imgHCm = atFocus ? 99 : objHCm * mag;
      const virtual = bCm < 0;

      // Plot b(g) hyperbola for thin lens
      const bgPts: Array<[number, number]> = [];
      for (let g = 5; g <= 60; g += 1) {
        if (lensKind === 'convex' && Math.abs(g - fCm) < 1.8) continue;
        const b = (fCm * g) / (g - fCm);
        if (Math.abs(b) <= 80) bgPts.push([g, b]);
      }

      const regimeBadge =
        lensKind === 'prism'
          ? { label: `Dispersion im Glasprisma (n = ${nGlass.toFixed(2).replace('.', ',')})`, detail: 'Blau bricht stärker als Rot', tone: 'ok' as const }
          : atFocus
            ? { label: 'Gegenstand im Brennpunkt (g = f)', detail: 'Strahlen laufen parallel → Bild im Unendlichen!', tone: 'warn' as const }
            : virtual
              ? { label: lensKind === 'concave' ? 'Virtuelles verkleinertes Bild' : 'Lupen-Effekt! (g < f · virtuell)', detail: `A = ${Math.abs(mag).toFixed(2).replace('.', ',')}× aufrecht`, tone: 'ok' as const }
              : { label: `Reelles umgekehrtes Bild (${Math.abs(mag) > 1.05 ? 'vergrößert' : Math.abs(mag) < 0.95 ? 'verkleinert' : 'gleich groß'})`, detail: `b = ${bCm.toFixed(1).replace('.', ',')} cm`, tone: 'ok' as const };

      return {
        experimentId: 'found-optics-lens',
        time: t,
        bodies: [{ id: 'opt-2d-anchor', kind: 'box', position: [0, 0.08, 0], scale: [1, 0.1, 1], material: 'bakeliteDark', layer: 'apparatus' }],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Strahlengang', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'lens', label: 'Linse', position: [0, 3, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Optische Achse', yAxis: '+y: Bildhöhe' },
        defaultView: '2d',
        only2D: true,
        interactive2DHint: lensKind === 'prism' ? 'Ziehen: Einfallswinkel ändern' : 'Ziehen: Gegenstand auf Achse verschieben',
        view2D: {
          kind: 'foundation2D',
          title: lensKind === 'prism' ? '2D-Strahlenoptik: Dispersion von weißem Licht am Glasprisma' : '2D-Strahlenoptik: Abbildungsgleichung & Hauptstrahlen (1/f = 1/g + 1/b)',
          variant: 'opticsLens',
          opticsLens: {
            lensKind,
            focalCm: fAbs,
            objDistCm: gCm,
            objHeightCm: objHCm,
            imgDistCm: bCm,
            imgHeightCm: imgHCm,
            magnification: mag,
            virtual,
            atFocus,
            nGlass,
            incidenceDeg,
          },
        },
        statusBadge: regimeBadge,
        plot: {
          title: 'Linsengleichung: Bildweite b(g) [cm]',
          xLabel: 'Gegenstandsweite g [cm]',
          yLabel: 'Bildweite b [cm]',
          xMin: 4,
          xMax: 60,
          yMin: -60,
          yMax: 80,
          cursorX: gCm,
          series: [{ id: 'bg', label: 'b(g) [cm]', accent: 'electric', points: bgPts }],
        },
        readouts: [
          { label: 'Brennweite $f$', value: fCm.toFixed(0), unit: 'cm', accent: 'magnetic' },
          { label: 'Gegenstand $g$', value: gCm.toFixed(0), unit: 'cm', accent: 'electric' },
          { label: 'Bildweite $b$', value: atFocus ? '∞' : bCm.toFixed(1).replace('.', ','), unit: atFocus ? '' : 'cm', accent: virtual ? 'lorentz' : 'motion' },
          { label: 'Maßstab $|B/G|$', value: atFocus ? '∞' : Math.abs(mag).toFixed(2).replace('.', ','), unit: '×', accent: 'neutral' },
        ],
        causalStepIndex: virtual ? 2 : 1,
        statusText:
          lensKind === 'prism'
            ? `Dispersion am $60^\\circ$-Prisma ($n_{\\text{D}} = ${nGlass.toFixed(2).replace('.', ',')}$): Kurzwelliges Violett ($n$ größer) wird stärker abgelenkt als Rot.`
            : atFocus
              ? `Gegenstand steht exakt im Brennpunkt ($g = f = ${fAbs}\\,\\text{cm}$): Alle gebrochenen Strahlen laufen parallel — kein scharfes Bild im Endlichen.`
              : `Linsengleichung $\\frac{1}{f} = \\frac{1}{g} + \\frac{1}{b}$: $b = ${bCm.toFixed(1).replace('.', ',')}\\,\\text{cm}$ (${virtual ? 'virtuell, aufrecht' : 'reell, umgekehrt'}) · Ziehe den Gegenstand direkt mit der Maus!`,
        metrics: { bCm, mag, virtual: virtual ? 1 : 0, atFocus: atFocus ? 1 : 0 },
      };
    },
  };
}

// ============================================================================
// 07 THERMODYNAMIK & KLIMAPHYSIK
// ============================================================================

/** 7.1 Ideales Gas (Echtes HD-3D-Kolben-Apparat mit 36 Teilen + 2D-Gaskinetik!) */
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
        if (p.x < 0.04) {
          p.x = 0.04;
          p.vx = Math.abs(p.vx);
        } else if (p.x > 0.96) {
          p.x = 0.96;
          p.vx = -Math.abs(p.vx);
        }
        if (p.y < topWall + 0.04) {
          p.y = topWall + 0.04;
          p.vy = Math.abs(p.vy);
        } else if (p.y > 0.96) {
          p.y = 0.96;
          p.vy = -Math.abs(p.vy);
        }
      }
    },
    snapshot(params): ExperimentSnapshot {
      const tempK = num(params, 'tempK', 300);
      const volFrac = num(params, 'volFrac', 0.65);
      const molN = num(params, 'molN', 1.0);
      const R = 8.31446;
      const volL = 10 + volFrac * 30;
      const volM3 = volL * 1e-3;
      const pPa = (molN * R * tempK) / volM3;
      const pKpa = pPa / 1000;
      const mMolarN2 = 0.028013;
      const vRmsMs = Math.sqrt((3 * R * tempK) / mMolarN2);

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

      const pistonY = 0.55 + volFrac * 2.25;
      const heaterMat: SceneBody3D['material'] = tempK > 520 ? 'tungstenHot' : tempK > 340 ? 'tungstenWarm' : 'darkSteel';
      const bodies: SceneBody3D[] = [
        // Heavy machined laboratory baseplate & rubber feet
        { id: 'gas-base', kind: 'box', position: [0, 0.08, 0], scale: [5.4, 0.16, 3.4], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'gas-heater-plate', kind: 'cylinder', position: [0, 0.25, 0], scale: [1.45, 0.18, 1.45], material: 'darkSteel', layer: 'apparatus' },
        { id: 'gas-heater-coil', kind: 'torus', position: [0, 0.35, 0], rotation: [Math.PI / 2, 0, 0], scale: [0.92, 0.92, 0.07], material: heaterMat, layer: 'micro' },
        // Twin vertical precision steel guide posts & top yoke frame
        { id: 'gas-post-l', kind: 'cylinder', position: [-1.42, 1.95, 0], scale: [0.09, 3.55, 0.09], material: 'enamelSilver', layer: 'apparatus' },
        { id: 'gas-post-r', kind: 'cylinder', position: [1.42, 1.95, 0], scale: [0.09, 3.55, 0.09], material: 'enamelSilver', layer: 'apparatus' },
        { id: 'gas-yoke', kind: 'box', position: [0, 3.74, 0], scale: [3.2, 0.18, 0.42], material: 'darkSteel', layer: 'apparatus' },
        // Bottom & top brass cylinder flanges + borosilicate glass cylinder with auto-fade!
        { id: 'gas-flange-bot', kind: 'torus', position: [0, 0.42, 0], rotation: [Math.PI / 2, 0, 0], scale: [1.15, 1.15, 0.08], material: 'brass', layer: 'apparatus' },
        { id: 'gas-flange-top', kind: 'torus', position: [0, 3.05, 0], rotation: [Math.PI / 2, 0, 0], scale: [1.15, 1.15, 0.08], material: 'brass', layer: 'apparatus' },
        { id: 'gas-cyl', kind: 'hollowCylinder', position: [0, 1.74, 0], scale: [1.12, 2.62, 1.12], material: 'labGlass', geo: { innerRadius: 0.91 }, layer: 'housing', autoFade: { focusPoint: [0, 1.4, 0], nearDist: 1.8, farDist: 4.5, minOpacity: 0.16 } },
        // Machined aluminum piston head + black Viton O-ring seal + threaded rod + top pressure wheel
        { id: 'gas-piston', kind: 'cylinder', position: [0, pistonY, 0], scale: [1.0, 0.22, 1.0], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'gas-oring', kind: 'torus', position: [0, pistonY, 0], rotation: [Math.PI / 2, 0, 0], scale: [1.01, 1.01, 0.04], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'gas-rod', kind: 'cylinder', position: [0, (pistonY + 4.15) * 0.5, 0], scale: [0.11, Math.max(0.2, 4.15 - pistonY), 0.11], material: 'enamelSilver', layer: 'apparatus' },
        { id: 'gas-wheel', kind: 'torus', position: [0, 4.16, 0], rotation: [Math.PI / 2, 0, 0], scale: [0.46, 0.46, 0.06], material: 'brass', layer: 'apparatus' },
        // Analog pressure manometer manifold mounted cleanly on right post (high-contrast dark instrument dial + live needle!)
        { id: 'gas-pipe', kind: 'cylinder', position: [1.52, 0.72, 0], rotation: [0, 0, Math.PI / 2], scale: [0.055, 0.85, 0.055], material: 'brushedCopper', layer: 'measuring' },
        { id: 'gas-gauge-body', kind: 'cylinder', position: [2.05, 1.05, 0], rotation: [Math.PI / 2, 0, 0], scale: [0.42, 0.16, 0.42], material: 'brass', layer: 'measuring' },
        { id: 'gas-gauge-face', kind: 'cylinder', position: [2.05, 1.05, 0.08], rotation: [Math.PI / 2, 0, 0], scale: [0.35, 0.03, 0.35], material: 'matteObsidian', layer: 'measuring' },
        {
          id: 'gas-gauge-needle',
          kind: 'box',
          position: [2.05, 1.05, 0.11],
          rotation: [0, 0, 2.2 - Math.min(4.4, (pKpa / 450) * 4.4)],
          scale: [0.025, 0.28, 0.02],
          material: 'enamelRed',
          layer: 'measuring',
        },
        { id: 'gas-gauge-hub', kind: 'sphere', position: [2.05, 1.05, 0.12], scale: [0.05, 0.05, 0.05], material: 'brass', layer: 'measuring' },
        // Digital thermocouple probe on left
        { id: 'gas-thermo-box', kind: 'box', position: [-2.05, 0.65, 0], scale: [0.55, 0.9, 0.45], material: 'darkSteel', layer: 'measuring' },
        ...particles.slice(0, 22).map((p, idx) => ({
          id: `gp-${idx}`,
          kind: 'sphere' as const,
          position: [
            (p.x - 0.5) * 1.55,
            0.46 + (1 - p.y) * Math.max(0.3, pistonY - 0.58),
            Math.sin(idx * 2.1) * 0.58,
          ] as Vec3,
          scale: [0.075, 0.075, 0.075] as Vec3,
          material: (tempK > 550 ? 'glow:lorentz' : tempK < 220 ? 'glow:magnetic' : 'glow:electric') as SceneBody3D['material'],
          layer: 'micro' as const,
        })),
      ];

      return {
        experimentId: 'th-ideal-gas',
        time: t,
        bodies,
        vectors: [
          {
            id: 'gas-p-vec',
            origin: [0, pistonY + 0.12, 0],
            dir: [0, 1, 0],
            length: Math.min(1.4, 0.25 + (pKpa / 380) * 1.15),
            accent: 'lorentz',
            label: '\\vec{F}_{\\text{Druck}} = p \\cdot A',
            layer: 'forceVectors',
            formula: 'p \\cdot V = n \\cdot R \\cdot T',
            magnitudeText: `${pKpa.toFixed(1).replace('.', ',')} kPa`,
            description: 'Gasmoleküle übertragen durch elastische Stöße kontinuierlich Impuls auf die Kolbenfläche.',
          },
        ],
        trails: [],
        annotations: [
          { id: 'ann-gas-cyl', position: [0, 1.75, 1.15], title: `Kolbenzylinder ($V = ${volL.toFixed(1).replace('.', ',')}\\,\\text{L}$)`, detail: 'Borosilikatglas-Zylinder mit beweglicher Viton-Dichtung für isotherme und isobare Zustandsänderungen.' },
          { id: 'ann-gas-gauge', position: [2.05, 1.55, 0], title: `Manometer ($p = ${pKpa.toFixed(1).replace('.', ',')}\\,\\text{kPa}$)`, detail: 'Misst den makroskopischen Gasdruck aus den mikroskopischen Wandstößen.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Zylinder Gesamt', position: [3.2, 2.8, 5.2], target: [0, 1.7, 0] },
          { id: 'micro', label: 'Teilchenkammer', position: [0.4, 1.6, 2.7], target: [0, 1.35, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Apparatur', yAxis: '+y: Kolbenhub V', zAxis: '+z: Tiefe' },
        defaultView: '3d',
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

/** 7.2 Auto-Fahrdynamik & Bremsen-Thermik (Pure 2D Interactive: Anfahren, Luftwiderstand, Pedal, Rekuperation & Brems-Fading!) */
export function createCarBrakeRuntime(): ExperimentRuntime {
  let t = 0;
  let vMs = 0;
  let aMs2 = 0;
  let sM = 0;
  let discTempC = 45;
  let eHeatKj = 0;
  let eRegenKj = 0;
  let wheelAngle = 0;
  let pitchDeg = 0;
  let fDriveN = 0;
  let fDragN = 0;
  let fBrakeN = 0;
  let histS: Array<[number, number]> = [[0, 0]];
  let histV: Array<[number, number]> = [[0, 0]];
  let histA: Array<[number, number]> = [[0, 0]];
  let histT: Array<[number, number]> = [[0, 45]];

  return {
    reset(params) {
      const driveMode = str(params, 'driveMode', 'accelBrake') as 'accelBrake' | 'emergency' | 'pass';
      const v0Kmh = num(params, 'v0Kmh', 180);
      t = 0;
      vMs = driveMode === 'accelBrake' ? 0 : driveMode === 'pass' ? 95 / 3.6 : v0Kmh / 3.6;
      aMs2 = 0;
      sM = 0;
      discTempC = num(params, 'initTempC', driveMode === 'pass' ? 280 : 45);
      eHeatKj = 0;
      eRegenKj = 0;
      wheelAngle = 0;
      pitchDeg = 0;
      fDriveN = 0;
      fDragN = 0;
      fBrakeN = 0;
      histS = [[0, 0]];
      histV = [[0, vMs * 3.6]];
      histA = [[0, 0]];
      histT = [[0, discTempC]];
    },
    step(dt, params) {
      const driveMode = str(params, 'driveMode', 'accelBrake') as 'accelBrake' | 'emergency' | 'pass';
      const roadSurface = str(params, 'roadSurface', 'dry') as 'dry' | 'wet' | 'ice';
      const massKg = num(params, 'massKg', 1800);
      const powerKw = num(params, 'powerKw', 180);
      const pedalPct = num(params, 'pedalPct', driveMode === 'accelBrake' ? 85 : -100);
      const v0Kmh = num(params, 'v0Kmh', 180);
      const regenMode = bool(params, 'regenMode', false);
      const discMassKg = num(params, 'discMassKg', 18);
      const muRoad = roadSurface === 'dry' ? 0.96 : roadSurface === 'wet' ? 0.56 : 0.16;

      // In accelBrake auto-cycle: accelerate to target v0, then automatically perform full braking unless user drags pedal!
      const effectivePedal =
        driveMode === 'emergency'
          ? -100
          : driveMode === 'pass'
            ? -35 // sustained Alpine downhill braking (8% slope!)
            : pedalPct;

      if (driveMode === 'emergency' && vMs <= 0.05) {
        vMs = 0;
        aMs2 = 0;
        fDriveN = 0;
        fBrakeN = 0;
        pitchDeg += (0 - pitchDeg) * Math.min(1, dt * 6);
        return;
      }

      const sub = 4;
      const h = dt / sub;
      for (let i = 0; i < sub; i++) {
        const fadingFrac = discTempC > 550 ? Math.min(0.48, ((discTempC - 550) / 380) * 0.48) : 0;
        const slopeForceN = driveMode === 'pass' ? massKg * 9.81 * 0.12 : 0; // 12% alpine descent!
        const fRollN = vMs > 0.05 ? 0.012 * massKg * 9.81 : 0;
        // Aerodynamic drag F_W = 0.5 * rho * c_W * A * v^2 (c_W*A ≈ 0.64 m²)
        fDragN = 0.5 * 1.225 * 0.64 * vMs * vMs;

        let fRegenN = 0;
        let fFricBrakeN = 0;
        fDriveN = 0;

        if (driveMode === 'pass') {
          // Sustained Alpine downhill brake modulation: driver holds ~85 km/h against 12% grade!
          const vHoldMs = 85 / 3.6;
          const fNeedN = Math.max(0, slopeForceN - fDragN - fRollN + (vMs - vHoldMs) * massKg * 0.8);
          const fMaxGrip = muRoad * massKg * 9.81;
          const fTarget = Math.min(fMaxGrip, fNeedN);
          fRegenN = regenMode && vMs > 2.5 ? Math.min(fTarget * 0.55, massKg * 2.2) : 0;
          fFricBrakeN = Math.max(0, fTarget - fRegenN) * (1 - fadingFrac);
        } else if (effectivePedal > 0) {
          const frac = effectivePedal / 100;
          const pW = powerKw * 1000 * frac;
          // Traction-limited acceleration at low speeds + power-limited P/v at high speeds!
          const fTractionMax = muRoad * massKg * 9.81 * 0.62;
          fDriveN = Math.min(fTractionMax, pW / Math.max(4.5, vMs));
        } else if (effectivePedal < 0 && vMs > 0.05) {
          const bFrac = Math.abs(effectivePedal) / 100;
          const fMaxGrip = muRoad * massKg * 9.81 * bFrac;
          fRegenN = regenMode && vMs > 2.5 ? Math.min(fMaxGrip * 0.45, massKg * 3.1 * bFrac) : 0;
          const fWantFric = Math.max(0, fMaxGrip - fRegenN);
          fFricBrakeN = fWantFric * (1 - fadingFrac);
        }
        fBrakeN = fRegenN + fFricBrakeN;

        const fNetN = fDriveN + slopeForceN - fDragN - fRollN - fBrakeN;
        aMs2 = fNetN / massKg;
        const vNext = Math.max(0, vMs + aMs2 * h);
        const ds = 0.5 * (vMs + vNext) * h;
        sM += ds;
        wheelAngle += ds / 0.34; // 0.34 m wheel radius

        // Brake energy & thermal balance (convective cooling grows with speed v!)
        const dEHeatJ = fFricBrakeN * ds;
        const dERegenJ = fRegenN * ds;
        eHeatKj += dEHeatJ / 1000;
        eRegenKj += dERegenJ / 1000;
        // Realistic passenger-car rotor convective cooling (~12–18 W/K at highway speed -> ~6–8 kW at 500 °C)
        const coolW = (6 + 0.55 * Math.pow(vMs, 0.85)) * (discTempC - 24);
        discTempC = Math.max(24, discTempC + (dEHeatJ - coolW * h) / (discMassKg * 460));

        vMs = vNext;
        t += h;
        if (driveMode === 'emergency' && vMs <= 0.05) {
          vMs = 0;
          break;
        }
        // In pass mode keep cruising downhill realistically; stop auto-recording after 40 s
        if (driveMode === 'accelBrake' && effectivePedal > 0 && vMs * 3.6 >= v0Kmh && t > 1.5) {
          // Cruise cleanly at target v0 until user hits brake!
          vMs = v0Kmh / 3.6;
        }
      }

      const targetPitch = Math.max(-3.6, Math.min(3.2, -aMs2 * 0.32));
      pitchDeg += (targetPitch - pitchDeg) * Math.min(1, dt * 8);

      if (histV.length === 0 || t - histV[histV.length - 1][0] >= 0.08) {
        histS.push([t, sM]);
        histV.push([t, vMs * 3.6]);
        histA.push([t, aMs2]);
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
      const driveMode = str(params, 'driveMode', 'accelBrake') as 'accelBrake' | 'emergency' | 'pass';
      const roadSurface = str(params, 'roadSurface', 'dry') as 'dry' | 'wet' | 'ice';
      const v0Kmh = num(params, 'v0Kmh', 180);
      const massKg = num(params, 'massKg', 1800);
      const pedalPct = num(params, 'pedalPct', driveMode === 'accelBrake' ? 85 : -100);
      const regenMode = bool(params, 'regenMode', false);
      const fadingFrac = discTempC > 550 ? Math.min(0.48, ((discTempC - 550) / 380) * 0.48) : 0;
      const stopped = vMs <= 0.05 && (driveMode === 'emergency' || pedalPct <= 0);
      const vNowKmh = vMs * 3.6;

      return {
        experimentId: 'th-car-brake',
        time: t,
        bodies: [{ id: 'cb-2d-anchor', kind: 'box', position: [0, 0.08, 0], scale: [1, 0.1, 1], material: 'bakeliteDark', layer: 'apparatus' }],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: '2D-Fahrzeug', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'brake', label: 'Bremsscheibe', position: [0, 3, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Fahrtrichtung', yAxis: '+y: Höhe' },
        defaultView: '2d',
        only2D: true,
        workflowMode: 'run',
        workflowActionLabel: driveMode === 'emergency' ? 'Vollbremsung starten' : 'Fahrt neu starten',
        view2D: {
          kind: 'science2D',
          title: '2D-Auto-Labor: Anfahren, Luftwiderstand, Rekuperation & Bremsen-Thermik',
          variant: 'carBrake',
          carBrake: {
            driveMode,
            roadSurface,
            pedalPct: driveMode === 'emergency' ? -100 : driveMode === 'pass' ? -35 : pedalPct,
            v0Kmh,
            vNowKmh,
            aMs2,
            fDriveKn: fDriveN / 1000,
            fDragKn: fDragN / 1000,
            fBrakeKn: fBrakeN / 1000,
            massKg,
            regenMode,
            discTempC,
            fadingFrac,
            sBrakeM: sM,
            tBrakeS: t,
            eHeatKj,
            eRegenKj,
            wheelAngle,
            pitchDeg,
            stopped,
            time: t,
          },
        },
        statusBadge:
          fadingFrac > 0.05
            ? { label: `BREMS-FADING! (${discTempC.toFixed(0)} °C)`, detail: `Reibwert −${(fadingFrac * 100).toFixed(0)} % · Scheibe glüht!`, tone: 'alert' }
            : stopped
              ? { label: `Stillstand nach ${sM.toFixed(1).replace('.', ',')} m (${t.toFixed(1).replace('.', ',')} s)`, detail: regenMode ? `${eRegenKj.toFixed(0)} kJ rekuperiert` : `Scheibe ${discTempC.toFixed(0)} °C`, tone: 'ok' }
              : aMs2 > 0.3
                ? { label: `Beschleunigung (${aMs2.toFixed(1).replace('.', ',')} m/s²)`, detail: `Luftwiderstand ${(fDragN / 1000).toFixed(2).replace('.', ',')} kN`, tone: 'ok' }
                : regenMode && fBrakeN > 500
                  ? { label: 'E-Auto Rekuperation aktiv', detail: `Generator entlastet Bremse (${discTempC.toFixed(0)} °C)`, tone: 'ok' }
                  : { label: driveMode === 'pass' ? 'Alpenpass-Abfahrt (9,5 % Gefälle)' : 'Bremsung aktiv', detail: `${vNowKmh.toFixed(0)} km/h · T = ${discTempC.toFixed(0)} °C`, tone: 'warn' },
        plot: {
          title: 'Bremsscheibentemperatur T(t) [°C] (Fading-Grenze 550 °C)',
          xLabel: 'Zeit t [s]',
          yLabel: 'Temperatur T [°C]',
          xMin: 0,
          xMax: Math.max(8, t + 0.5),
          yMin: 0,
          yMax: Math.max(700, discTempC * 1.15),
          cursorX: t,
          series: [{ id: 'disc-t', label: 'Scheibe T(t) [°C]', accent: 'lorentz', points: histT }],
        },
        derivativeCascade: {
          title: 'Fahrdynamik & Thermik: Weg s(t) → Tempo v(t) → Beschleunigung a(t) → Temp. T(t)',
          xLabel: 'Zeit t [s]',
          xMin: 0,
          xMax: Math.max(8, t + 0.5),
          cursorX: t,
          channels: [
            { title: 'Weg s(t)', yLabel: 's [m]', yMin: 0, yMax: Math.max(120, sM * 1.15), accent: 'electric', points: histS, currentValue: `${sM.toFixed(1).replace('.', ',')} m` },
            { title: 'Tempo v(t)', yLabel: 'v [km/h]', yMin: 0, yMax: Math.max(200, v0Kmh * 1.08), accent: 'motion', points: histV, currentValue: `${vNowKmh.toFixed(0)} km/h` },
            { title: 'Beschl. a(t)', yLabel: 'a [m/s²]', yMin: -11, yMax: 8, accent: 'magnetic', points: histA, currentValue: `${aMs2.toFixed(2).replace('.', ',')} m/s²` },
            { title: 'Bremse T(t)', yLabel: 'T [°C]', yMin: 0, yMax: Math.max(650, discTempC * 1.15), accent: 'lorentz', points: histT, currentValue: `${discTempC.toFixed(0)} °C` },
          ],
        },
        readouts: [
          { label: 'Tempo $v$', value: vNowKmh.toFixed(0), unit: 'km/h', accent: 'motion' },
          { label: 'Scheibe $T$', value: discTempC.toFixed(0), unit: '°C', accent: discTempC > 520 ? 'lorentz' : 'electric' },
          { label: 'Strecke $s$', value: sM.toFixed(1).replace('.', ','), unit: 'm', accent: 'magnetic' },
          { label: 'Rekuperation', value: eRegenKj.toFixed(0), unit: 'kJ', accent: 'motion' },
        ],
        causalStepIndex: fadingFrac > 0.05 ? 3 : stopped ? 2 : 1,
        statusText: `Gekoppelte Mechanik & Thermik: $F_{\\text{Antrieb}} - F_{\\text{W}} - F_{\\text{Brems}} = m a$ · Bremswärme $Q = ${eHeatKj.toFixed(0)}\\,\\text{kJ}$ → Bremsscheibe $${discTempC.toFixed(0)}\\,^\\circ\\text{C}$.`,
        metrics: { discTempC, sM, eHeatKj, eRegenKj, fadingFrac, vNowKmh, stopped: stopped ? 1 : 0 },
      };
    },
  };
}

/** 7.3 Wärmepumpe & Carnot-Kreisprozess (Pure 2D-only Energiefluss & Carnot) */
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
        bodies: [{ id: 'hp-2d-anchor', kind: 'box', position: [0, 0.08, 0], scale: [1, 0.1, 1], material: 'bakeliteDark', layer: 'apparatus' }],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Kreislauf', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'detail', label: 'Carnot', position: [0, 3, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Kalt → Warm', yAxis: '+y: Druck p' },
        defaultView: '2d',
        only2D: true,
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

/** 7.4 Treibhauseffekt & Strahlungsbilanz (Pure 2D-only) */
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
      const co2Ppm = num(params, 'co2Ppm', 425);
      const albedo = num(params, 'albedo', 0.30);
      const solarWm2 = num(params, 'solarWm2', 1361);
      const sigma = 5.670374419e-8;

      const pAbsWm2 = ((1 - albedo) * solarWm2) / 4;
      const tNoAtmK = Math.pow(pAbsWm2 / sigma, 0.25);
      const tNoAtmC = tNoAtmK - 273.15;

      // Exact nonlinear Stefan-Boltzmann radiative balance: (1 - alpha) * S0 / 4 = eps_eff(C) * sigma * T^4
      // Calibrated so at pre-industrial reference (alpha=0.30, S0=1361, C=280 ppm), T_0 = 287.15 K (14.0 °C)
      const tRefK = 287.15;
      const eps0 = ((1 - 0.30) * (1361 / 4)) / (sigma * Math.pow(tRefK, 4)); // ≈ 0.6178
      const solveSurfaceTempC = (cPpm: number) => {
        const df = 5.35 * Math.log(Math.max(10, cPpm) / 280);
        // Include Planck + water-vapor optical-depth feedback in effective atmospheric transmittance eps_eff
        const epsEff = Math.max(0.28, Math.min(0.98, eps0 - 0.0068 * df));
        const tK = Math.pow(Math.max(1, pAbsWm2) / (epsEff * sigma), 0.25);
        return { tC: tK - 273.15, epsEff, df };
      };

      const solved = solveSurfaceTempC(co2Ppm);
      const forcingWm2 = solved.df;
      const tSurfC = solved.tC;
      const absorbedIrFrac = Math.min(0.95, Math.max(0.05, 1 - solved.epsEff));

      const tCurve: Array<[number, number]> = [];
      for (let c = 180; c <= 1000; c += 20) {
        tCurve.push([c, solveSurfaceTempC(c).tC]);
      }

      return {
        experimentId: 'th-greenhouse',
        time: t,
        bodies: [{ id: 'gh-2d-anchor', kind: 'box', position: [0, 0.08, 0], scale: [1, 0.1, 1], material: 'bakeliteDark', layer: 'apparatus' }],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Strahlungsbilanz', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'detail', label: 'Atmosphäre', position: [0, 3, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Strahlungsfluss', yAxis: '+y: Atmosphäre' },
        defaultView: '2d',
        only2D: true,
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
              ? { label: `Abkühlung / Eiszeit (${tSurfC.toFixed(1).replace('.', ',')} °C)`, detail: 'Hohe Albedo / wenig CO₂', tone: 'warn' }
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

/** 7.5 (NEU) Zustandsänderungen im p-V-Diagramm & 1. Hauptsatz (Isobar, Isochor, Isotherm, Adiabatisch — Pure 2D-only!) */
export function createPvProcessRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const process = str(params, 'process', 'isotherm') as 'isobar' | 'isochor' | 'isotherm' | 'adiabat';
      const v1L = num(params, 'v1L', 15);
      const v2L = process === 'isochor' ? v1L : num(params, 'v2L', 35);
      const t1K = num(params, 't1K', 300);
      const heatRatio = num(params, 'heatRatio', 1.8); // used for isochor pressure ratio T2/T1
      const kappa = 1.4; // diatomic ideal gas (air / N2: f = 5 -> c_V = 2.5 R, kappa = 7/5 = 1.4)
      const R = 8.31446;
      const nMol = 1.0;

      const v1M3 = v1L * 1e-3;
      const v2M3 = v2L * 1e-3;
      const p1Pa = (nMol * R * t1K) / v1M3;
      const p1Kpa = p1Pa / 1000;

      let p2Pa = p1Pa;
      let t2K = t1K;
      let workJ = 0; // W = -∫ p dV (work DONE ON gas; negative during expansion!)
      let deltaUJ = 0;
      let heatJ = 0;
      const curvePts: Array<[number, number]> = [];

      if (process === 'isobar') {
        p2Pa = p1Pa;
        t2K = t1K * (v2L / v1L);
        workJ = -p1Pa * (v2M3 - v1M3);
        deltaUJ = 2.5 * nMol * R * (t2K - t1K);
        heatJ = deltaUJ - workJ;
        for (let i = 0; i <= 40; i++) {
          const v = v1L + (i / 40) * (v2L - v1L);
          curvePts.push([v, p1Kpa]);
        }
      } else if (process === 'isochor') {
        t2K = t1K * heatRatio;
        p2Pa = p1Pa * heatRatio;
        workJ = 0;
        deltaUJ = 2.5 * nMol * R * (t2K - t1K);
        heatJ = deltaUJ;
        for (let i = 0; i <= 30; i++) {
          const p = p1Kpa + (i / 30) * (p2Pa / 1000 - p1Kpa);
          curvePts.push([v1L, p]);
        }
      } else if (process === 'isotherm') {
        t2K = t1K;
        p2Pa = p1Pa * (v1L / v2L);
        workJ = -nMol * R * t1K * Math.log(v2L / v1L);
        deltaUJ = 0;
        heatJ = -workJ;
        for (let i = 0; i <= 50; i++) {
          const v = v1L + (i / 50) * (v2L - v1L);
          curvePts.push([v, (p1Kpa * v1L) / v]);
        }
      } else {
        // Adiabatic: p * V^kappa = const, Q = 0, ΔU = W
        p2Pa = p1Pa * Math.pow(v1L / v2L, kappa);
        t2K = t1K * Math.pow(v1L / v2L, kappa - 1);
        deltaUJ = 2.5 * nMol * R * (t2K - t1K);
        workJ = deltaUJ;
        heatJ = 0;
        for (let i = 0; i <= 50; i++) {
          const v = v1L + (i / 50) * (v2L - v1L);
          curvePts.push([v, p1Kpa * Math.pow(v1L / v, kappa)]);
        }
      }

      const p2Kpa = p2Pa / 1000;
      const pMax = Math.max(300, p1Kpa * 1.15, p2Kpa * 1.15);

      return {
        experimentId: 'th-pv-process',
        time: t,
        bodies: [{ id: 'pv-2d-anchor', kind: 'box', position: [0, 0.08, 0], scale: [1, 0.1, 1], material: 'bakeliteDark', layer: 'apparatus' }],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'p-V-Diagramm', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'detail', label: '1. Hauptsatz', position: [0, 3, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Volumen V [L]', yAxis: '+y: Druck p [kPa]' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'science2D',
          title: '2D-Thermodynamik: p-V-Zustandsänderung & Volumenarbeit (ΔU = Q + W)',
          variant: 'pvProcess',
          pvProcess: {
            process,
            p1Kpa,
            v1L,
            p2Kpa,
            v2L,
            t1K,
            t2K,
            workJ,
            heatJ,
            deltaUJ,
            kappa,
            curvePts,
          },
        },
        statusBadge: {
          label:
            process === 'isobar'
              ? 'Isobar (p = konst.)'
              : process === 'isochor'
                ? 'Isochor (V = konst. · W = 0)'
                : process === 'isotherm'
                  ? 'Isotherm (T = konst. · ΔU = 0)'
                  : 'Adiabatisch (Q = 0 · p·V^κ = konst.)',
          detail: `W = ${(workJ / 1000).toFixed(2).replace('.', ',')} kJ · ΔU = ${(deltaUJ / 1000).toFixed(2).replace('.', ',')} kJ`,
          tone: 'ok',
        },
        plot: {
          title: 'Zustandskurve p(V) [kPa] (Fläche unter Kurve = |W|)',
          xLabel: 'Volumen V [L]',
          yLabel: 'Druck p [kPa]',
          xMin: 5,
          xMax: 55,
          yMin: 0,
          yMax: pMax,
          series: [{ id: 'pv', label: 'p(V) [kPa]', accent: 'electric', points: curvePts }],
        },
        readouts: [
          { label: 'Volumenarbeit $W$', value: (workJ / 1000).toFixed(2).replace('.', ','), unit: 'kJ', accent: 'electric' },
          { label: 'Wärme $Q$', value: (heatJ / 1000).toFixed(2).replace('.', ','), unit: 'kJ', accent: 'lorentz' },
          { label: 'Innere Energie $\\Delta U$', value: (deltaUJ / 1000).toFixed(2).replace('.', ','), unit: 'kJ', accent: 'motion' },
          { label: 'Endtemperatur $T_2$', value: t2K.toFixed(0), unit: 'K', accent: 'magnetic' },
        ],
        causalStepIndex: 1,
        statusText: `1. Hauptsatz $\\Delta U = Q + W$: $${(deltaUJ / 1000).toFixed(2).replace('.', ',')}\\,\\text{kJ} = ${(heatJ / 1000).toFixed(2).replace('.', ',')}\\,\\text{kJ} + (${(workJ / 1000).toFixed(2).replace('.', ',')}\\,\\text{kJ})$ · $T: ${t1K}\\,\\text{K} \\to ${t2K.toFixed(0)}\\,\\text{K}$.`,
        metrics: { workJ, heatJ, deltaUJ, t2K, p2Kpa },
      };
    },
  };
}

/** 7.6 (NEU) Plancksches Strahlungsgesetz, Wiensches Verschiebungsgesetz & UV-Katastrophe (Pure 2D-only!) */
export function createBlackbodyRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const tempK = num(params, 'tempK', 5778); // Sun default
      const showClassical = bool(params, 'showClassical', true);
      const h = 6.62607e-34;
      const c = 2.99792e8;
      const kB = 1.38065e-23;
      const sigma = 5.67037e-8;

      // Wien displacement law: lambda_max * T = 2.89777e-3 m*K
      const lambdaPeakNm = (2.89777e6) / tempK;
      const powerMWm2 = (sigma * Math.pow(tempK, 4)) / 1e6;

      // Sample Planck spectral radiance B(λ, T) from 150 nm to 2600 nm (normalized to peak = 100)
      const planckRaw: Array<[number, number]> = [];
      let peakVal = 1e-30;
      for (let nm = 160; nm <= 2600; nm += 25) {
        const lam = nm * 1e-9;
        const x = (h * c) / (lam * kB * tempK);
        const val = x > 80 ? 0 : (2 * h * c * c) / (Math.pow(lam, 5) * (Math.exp(x) - 1));
        if (val > peakVal) peakVal = val;
        planckRaw.push([nm, val]);
      }
      const planckPts: Array<[number, number]> = planckRaw.map(([nm, v]) => [nm, (v / peakVal) * 100]);
      const rjPts: Array<[number, number]> = [];
      for (let nm = 200; nm <= 2600; nm += 25) {
        const lam = nm * 1e-9;
        const rj = (2 * c * kB * tempK) / Math.pow(lam, 4);
        const norm = (rj / peakVal) * 100;
        if (norm <= 155) rjPts.push([nm, norm]);
      }

      const regime =
        lambdaPeakNm > 740 ? 'Infrarot (Wärmestrahler)' : lambdaPeakNm < 380 ? 'Ultraviolett (heißer O/B-Stern)' : 'Sichtbares Spektrum';

      return {
        experimentId: 'th-blackbody',
        time: t,
        bodies: [{ id: 'bb-2d-anchor', kind: 'box', position: [0, 0.08, 0], scale: [1, 0.1, 1], material: 'bakeliteDark', layer: 'apparatus' }],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Planck-Spektrum', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'uv', label: 'UV-Bereich', position: [0, 3, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Wellenlänge λ [nm]', yAxis: '+y: Intensität B(λ)' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'science2D',
          title: '2D-Strahlungsphysik: Planck-Spektrum, Wien-Maximum & UV-Katastrophe',
          variant: 'blackbody',
          blackbody: {
            tempK,
            lambdaPeakNm,
            powerMWm2,
            showClassical,
            planckPts,
            rjPts,
          },
        },
        statusBadge: {
          label: `λ_max = ${lambdaPeakNm.toFixed(0)} nm (${regime})`,
          detail: `T = ${tempK} K · S = ${powerMWm2 >= 1 ? powerMWm2.toFixed(1).replace('.', ',') + ' MW/m²' : (powerMWm2 * 1000).toFixed(0) + ' kW/m²'}`,
          tone: 'ok',
        },
        plot: {
          title: 'Plancksche Strahlungskurve vs. klassische Rayleigh-Jeans-Divergenz',
          xLabel: 'Wellenlänge λ [nm]',
          yLabel: 'Relative Intensität [%]',
          xMin: 150,
          xMax: 2600,
          yMin: 0,
          yMax: 115,
          cursorX: Math.min(2600, lambdaPeakNm),
          series: [
            { id: 'planck', label: 'Planck (Quanten)', accent: 'electric', points: planckPts },
            ...(showClassical ? [{ id: 'rj', label: 'Rayleigh-Jeans (UV-Katastrophe)', accent: 'lorentz' as const, points: rjPts }] : []),
          ],
        },
        readouts: [
          { label: 'Wien-Maximum $\\lambda_{\\max}$', value: lambdaPeakNm.toFixed(0), unit: 'nm', accent: 'electric' },
          { label: 'Temperatur $T$', value: `${tempK}`, unit: 'K', accent: 'lorentz' },
          { label: 'Strahlungsfluss $S$', value: powerMWm2 >= 1 ? powerMWm2.toFixed(2).replace('.', ',') : (powerMWm2 * 1000).toFixed(1).replace('.', ','), unit: powerMWm2 >= 1 ? 'MW/m²' : 'kW/m²', accent: 'motion' },
          { label: 'Maximum-Bereich', value: lambdaPeakNm < 380 ? 'UV' : lambdaPeakNm <= 740 ? 'Sichtbar' : 'Infrarot', unit: '', accent: 'magnetic' },
        ],
        causalStepIndex: showClassical ? 2 : 1,
        statusText: `Wiensches Gesetz $\\lambda_{\\max} = \\frac{2{,}898\\,\\text{mm}\\cdot\\text{K}}{${tempK}\\,\\text{K}} = ${lambdaPeakNm.toFixed(0)}\\,\\text{nm}$ — erst Plancks Quantenhypothese $E = h f$ beseitigte die klassische UV-Katastrophe!`,
        metrics: { tempK, lambdaPeakNm, powerMWm2 },
      };
    },
  };
}
