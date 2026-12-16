import { CONST } from '../constants';
import { rk45Integrate } from '../integrators/rk45';
import type {
  ExperimentRuntime,
  ExperimentSnapshot,
  ParamValues,
  SceneBody3D,
  Trail3D,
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

const ANCHOR_2D = (id: string): SceneBody3D[] => [
  { id: `${id}-2d-anchor`, kind: 'box', position: [0, 0.08, 0], scale: [1, 0.1, 1], material: 'bakeliteDark', layer: 'apparatus' },
];

// ============================================================================
// 5. THERMODYNAMIK & KLIMA (+3): th-entropy, th-phase-diagram, th-heat-transfer
// ============================================================================

/** 5.1 Entropie & 2. Hauptsatz (Statistische Mechanik: Gas-Expansion & Maxwellscher Dämon) */
export function createEntropyRuntime(): ExperimentRuntime {
  let t = 0;
  interface Mol { x: number; y: number; vx: number; vy: number; hot: boolean }
  let mols: Mol[] = [];
  let histS: Array<[number, number]> = [[0, 0]];

  const logFact = (n: number): number => {
    let s = 0;
    for (let i = 2; i <= n; i++) s += Math.log(i);
    return s;
  };
  const lnBinom = (n: number, k: number): number => {
    if (k <= 0 || k >= n) return 0;
    return logFact(n) - logFact(k) - logFact(n - k);
  };

  const initMols = (nTotal: number, startLeftOnly: boolean) => {
    mols = [];
    let seed = 424242;
    const rng = () => {
      seed = (1664525 * seed + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    for (let i = 0; i < nTotal; i++) {
      const hot = i % 2 === 0;
      const spd = hot ? 0.52 : 0.24;
      const ang = rng() * Math.PI * 2;
      const x = startLeftOnly ? 0.06 + rng() * 0.4 : 0.06 + rng() * 0.88;
      const y = 0.08 + rng() * 0.84;
      mols.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, hot });
    }
  };

  return {
    reset(params) {
      t = 0;
      const nTotal = Math.round(Math.max(20, Math.min(80, num(params, 'nParticles', 52))));
      const demonActive = bool(params, 'demonActive', false);
      initMols(nTotal, !demonActive);
      const nHot = mols.filter((m) => m.hot).length;
      const nCold = mols.length - nHot;
      const nHotL = mols.filter((m) => m.hot && m.x < 0.5).length;
      const nColdL = mols.filter((m) => !m.hot && m.x < 0.5).length;
      histS = [[0, lnBinom(nHot, nHotL) + lnBinom(nCold, nColdL)]];
    },
    step(dt, params) {
      const nTotal = Math.round(Math.max(20, Math.min(80, num(params, 'nParticles', 52))));
      if (mols.length !== nTotal) initMols(nTotal, !bool(params, 'demonActive', false));
      const gateOpen = bool(params, 'gateOpen', true);
      const demonActive = bool(params, 'demonActive', false);
      t += dt;

      const sub = 3;
      const h = (dt * 0.9) / sub;
      for (let s = 0; s < sub; s++) {
        for (const m of mols) {
          const prevX = m.x;
          m.x += m.vx * h;
          m.y += m.vy * h;
          if (m.x < 0.04) { m.x = 0.04; m.vx = Math.abs(m.vx); }
          if (m.x > 0.96) { m.x = 0.96; m.vx = -Math.abs(m.vx); }
          if (m.y < 0.06) { m.y = 0.06; m.vy = Math.abs(m.vy); }
          if (m.y > 0.94) { m.y = 0.94; m.vy = -Math.abs(m.vy); }

          // Center dividing wall at x = 0.5 with central gate (y in 0.34..0.66)
          const crossed = (prevX < 0.5 && m.x >= 0.5) || (prevX > 0.5 && m.x <= 0.5);
          if (crossed) {
            const inGate = m.y > 0.32 && m.y < 0.68;
            let allow = gateOpen && inGate;
            if (demonActive && inGate) {
              // Maxwell's Demon lets HOT pass L->R and COLD pass R->L!
              allow = (m.hot && m.vx > 0) || (!m.hot && m.vx < 0);
            }
            if (!allow) {
              m.vx = -m.vx;
              m.x = prevX < 0.5 ? 0.492 : 0.508;
            }
          }
        }
      }

      // Species-resolved Boltzmann configurational entropy: S/k_B = ln(C(N_hot, n_hot,L)) + ln(C(N_cold, n_cold,L))
      // -> rises during free expansion AND genuinely drops toward 0 when Maxwell's Demon sorts hot/cold!
      const nHot = mols.filter((m) => m.hot).length;
      const nCold = mols.length - nHot;
      const nHotL = mols.filter((m) => m.hot && m.x < 0.5).length;
      const nColdL = mols.filter((m) => !m.hot && m.x < 0.5).length;
      const sKb = lnBinom(nHot, nHotL) + lnBinom(nCold, nColdL);
      if (histS.length === 0 || t - histS[histS.length - 1][0] >= 0.1) {
        histS.push([t, sKb]);
        if (histS.length > 180) histS.shift();
      }
    },
    snapshot(params): ExperimentSnapshot {
      const gateOpen = bool(params, 'gateOpen', true);
      const demonActive = bool(params, 'demonActive', false);
      const nTotal = mols.length || 52;
      const leftMols = mols.filter((m) => m.x < 0.5);
      const rightMols = mols.filter((m) => m.x >= 0.5);
      const nLeft = leftMols.length;
      const nRight = rightMols.length;
      const nHot = mols.filter((m) => m.hot).length;
      const nCold = nTotal - nHot;
      const nHotL = leftMols.filter((m) => m.hot).length;
      const nColdL = leftMols.length - nHotL;
      const sKb = lnBinom(nHot, nHotL) + lnBinom(nCold, nColdL);
      const sMaxKb = lnBinom(nHot, Math.floor(nHot / 2)) + lnBinom(nCold, Math.floor(nCold / 2));
      const avgTemp = (arr: Mol[]) =>
        arr.length === 0 ? 300 : arr.reduce((acc, m) => acc + (m.hot ? 460 : 210), 0) / arr.length;
      const tLeftK = avgTemp(leftMols);
      const tRightK = avgTemp(rightMols);

      return {
        experimentId: 'th-entropy',
        time: t,
        bodies: ANCHOR_2D('th-entropy'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'Teilchenbox 2D', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'ent', label: 'Entropie', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'Kammer Links | Rechts', yAxis: 'Mikrozustände Ω' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'expansion2D',
          title: 'Entropie S = k_B · ln(Ω) & 2. Hauptsatz (Expansion vs. Maxwellscher Dämon)',
          variant: 'entropy',
          entropy: {
            gateOpen,
            demonActive,
            nLeft,
            nRight,
            nTotal,
            sEntropyKb: sKb,
            sMaxKb,
            tLeftK,
            tRightK,
            particles: mols.map((m) => ({ x: m.x, y: m.y, hot: m.hot })),
          },
        },
        statusBadge: demonActive
          ? { label: `Maxwellscher Dämon aktiv: ΔT = ${(tRightK - tLeftK).toFixed(0)} K`, detail: 'Scheinbare Entropiesenkung kostet mindestens k_B·T·ln(2) beim Löschen der Information (Landauer)!', tone: 'warn' }
          : {
              label: `S / k_B = ${sKb.toFixed(1).replace('.', ',')} (Max ${sMaxKb.toFixed(1).replace('.', ',')})`,
              detail: `Verteilung ${nLeft} links | ${nRight} rechts · Spontane Rückkehr extrem unwahrscheinlich!`,
              tone: sKb > sMaxKb * 0.85 ? 'ok' : 'neutral',
            },
        plot: {
          title: 'Boltzmann-Entropie S(t) / k_B = ln(Ω)',
          xLabel: 't [s]',
          yLabel: 'S / k_B',
          xMin: Math.max(0, t - 16),
          xMax: Math.max(16, t),
          yMin: 0,
          yMax: Math.max(20, sMaxKb * 1.12),
          series: [{ id: 'ent', label: 'S(t)/k_B', accent: 'electric', points: histS }],
        },
        readouts: [
          { label: 'S / k_B', value: sKb.toFixed(1).replace('.', ','), unit: '', accent: 'electric' },
          { label: 'Links | Rechts', value: `${nLeft} | ${nRight}`, unit: 'Teilchen', accent: 'magnetic' },
          { label: 'T_Links', value: tLeftK.toFixed(0), unit: 'K', accent: 'electron' },
          { label: 'T_Rechts', value: tRightK.toFixed(0), unit: 'K', accent: 'lorentz' },
        ],
        causalStepIndex: demonActive ? 2 : sKb > sMaxKb * 0.7 ? 2 : 1,
        statusText: `N = ${nLeft} | ${nRight} → ln(Ω) = ${sKb.toFixed(1).replace('.', ',')} (Max ${sMaxKb.toFixed(1).replace('.', ',')})`,
        metrics: { sKb, sMaxKb, nLeft, nRight, deltaT: tRightK - tLeftK },
      };
    },
  };
}

/** 5.2 Phasenübergänge & p-T-Phasendiagramm (2D-Präzision + ziehbarer Punkt im p-T-Diagramm!) */
export function createPhaseDiagramRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const substance = str(params, 'substance', 'water') === 'co2' ? 'co2' : 'water';
    const tempC = Math.max(-100, Math.min(420, num(params, 'tempC', 25)));
    const pressBar = Math.max(0.002, Math.min(250, num(params, 'pressBar', 1.013)));

    const tripleT = substance === 'water' ? 0.01 : -56.6;
    const tripleP = substance === 'water' ? 0.006117 : 5.11;
    const critT = substance === 'water' ? 374.0 : 31.1;
    const critP = substance === 'water' ? 220.64 : 73.8;

    // Self-consistent Antoine / Clausius-Clapeyron vapor & sublimation pressure curves with exact analytical inverse!
    // Water Antoine fitted exactly through triple (0.01°C, 0.006117 bar), 1 atm (100°C, 1.01325 bar) & critical (374°C, 220.64 bar)
    const H2O_A = 5.19029;
    const H2O_B = 1729.52;
    const H2O_C = 233.59;
    const pBoundary = (tc: number): number => {
      const tk = Math.max(80, tc + 273.15);
      if (substance === 'water') {
        if (tc < tripleT) {
          // Exact ice sublimation Clausius-Clapeyron (ΔH_sub/R ≈ 6139 K)
          return tripleP * Math.exp(6139 * (1 / 273.16 - 1 / tk));
        }
        return Math.pow(10, H2O_A - H2O_B / Math.max(10, tc + H2O_C));
      }
      if (tc < tripleT) {
        // Exact CO2 sublimation anchored at (-78.5°C, 1.013 bar) and triple (-56.6°C, 5.11 bar)
        return tripleP * Math.exp(3114.5 * (1 / 216.55 - 1 / tk));
      }
      // Exact CO2 boiling anchored at triple (-56.6°C, 5.11 bar) and critical (+31.1°C, 73.8 bar)
      return tripleP * Math.exp(2006.0 * (1 / 216.55 - 1 / tk));
    };

    const pVap = pBoundary(tempC);
    const tMelt =
      substance === 'water'
        ? 0.01 - 0.0074 * Math.max(0, pressBar - tripleP) // negative slope (anomalous water!)
        : tripleT + 0.021 * Math.max(0, pressBar - tripleP);

    // Exact analytical inverse of pBoundary(T) for boiling / sublimation temperature at current pressBar
    let boilAtP: number;
    if (substance === 'water') {
      if (pressBar < tripleP) {
        boilAtP = 1 / (1 / 273.16 - Math.log(Math.max(1e-6, pressBar) / tripleP) / 6139) - 273.15;
      } else {
        boilAtP = Math.min(critT, H2O_B / Math.max(0.1, H2O_A - Math.log10(Math.min(critP, pressBar))) - H2O_C);
      }
    } else if (pressBar < tripleP) {
      boilAtP = 1 / (1 / 216.55 - Math.log(Math.max(1e-4, pressBar) / tripleP) / 3114.5) - 273.15;
    } else {
      boilAtP = Math.min(critT, 1 / (1 / 216.55 - Math.log(Math.min(critP, pressBar) / tripleP) / 2006.0) - 273.15);
    }

    let phase: 'solid' | 'liquid' | 'gas' | 'supercritical';
    if (tempC >= critT && pressBar >= critP) {
      phase = 'supercritical';
    } else if (pressBar < tripleP) {
      phase = tempC < boilAtP ? 'solid' : 'gas';
    } else if (tempC < tMelt) {
      phase = 'solid';
    } else if (pressBar >= pVap) {
      phase = 'liquid';
    } else {
      phase = 'gas';
    }

    return { substance, tempC, pressBar, phase, tripleT, tripleP, critT, critP, boilAtP, pBoundary } as const;
  };

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    onPointer2D(ev, params) {
      if ((ev.type === 'down' || ev.dragging) && ev.normX < 0.62) {
        // Direct drag inside left p-T diagram!
        const uX = Math.max(0, Math.min(1, (ev.normX - 0.08) / 0.5));
        const uY = Math.max(0, Math.min(1, 1 - (ev.normY - 0.14) / 0.72));
        const tempC = Math.round(-90 + uX * 490);
        // Log pressure mapping from 0.003 to 250 bar
        const pressBar = Number((0.003 * Math.pow(250 / 0.003, uY)).toFixed(3));
        return { ...params, tempC, pressBar };
      }
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      const phaseLabel =
        c.phase === 'solid'
          ? 'Fest (Kristallgitter)'
          : c.phase === 'liquid'
            ? 'Flüssig (nahgeordnet)'
            : c.phase === 'gas'
              ? 'Gasförmig (frei beweglich)'
              : 'Überkritisches Fluid';

      const vapCurve: Array<[number, number]> = [];
      const tStart = c.substance === 'co2' ? -95 : c.tripleT;
      for (let i = 0; i <= 48; i++) {
        const tc = tStart + (i / 48) * (c.critT - tStart);
        vapCurve.push([tc, Math.log10(Math.max(1e-3, c.pBoundary(tc)))]);
      }

      return {
        experimentId: 'th-phase-diagram',
        time: t,
        bodies: ANCHOR_2D('th-phase-diagram'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'p-T-Diagramm + Teilchen', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'micro', label: 'Teilchenbild', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'Temperatur T [°C]', yAxis: 'Druck p [bar] (log)' },
        defaultView: '2d',
        only2D: true,
        interactive2DHint: 'Ziehen im p-T-Diagramm: Zustandspunkt (T, p) direkt verschieben',
        view2D: {
          kind: 'expansion2D',
          title: `p-T-Phasendiagramm (${c.substance === 'water' ? 'Wasser H₂O' : 'Kohlendioxid CO₂'}) & Teilchenbild`,
          variant: 'phaseDiagram',
          phaseDiagram: { ...c, time: t },
        },
        statusBadge: {
          label: `Phase: ${phaseLabel}`,
          detail: c.substance === 'co2' && c.pressBar < 5.11 ? 'Unter 5,11 bar sublimiert CO₂ (Trockeneis) direkt ohne flüssige Phase!' : `Siedepunkt bei ${c.pressBar.toFixed(2).replace('.', ',')} bar: ${c.boilAtP.toFixed(1).replace('.', ',')} °C`,
          tone: c.phase === 'supercritical' ? 'warn' : 'ok',
        },
        plot: {
          title: 'Dampfdruckkurve log₁₀(p [bar]) über T [°C]',
          xLabel: 'T [°C]',
          yLabel: 'log₁₀(p / bar)',
          xMin: Math.min(-80, c.tripleT - 30),
          xMax: Math.max(100, c.critT + 30),
          yMin: -2.5,
          yMax: 2.5,
          cursorX: c.tempC,
          series: [{ id: 'vap', label: 'Siedekurve', accent: 'electric', points: vapCurve }],
        },
        readouts: [
          { label: 'T', value: c.tempC.toFixed(1).replace('.', ','), unit: '°C', accent: 'lorentz' },
          { label: 'p', value: c.pressBar < 1 ? c.pressBar.toFixed(3).replace('.', ',') : c.pressBar.toFixed(2).replace('.', ','), unit: 'bar', accent: 'magnetic' },
          { label: 'Tripelpunkt', value: `${c.tripleT.toFixed(1).replace('.', ',')} °C`, unit: `${c.tripleP} bar`, accent: 'electric' },
          { label: 'T_Siede(p)', value: c.pressBar < c.tripleP ? 'Sublim.' : c.boilAtP.toFixed(1).replace('.', ','), unit: c.pressBar < c.tripleP ? '' : '°C', accent: 'motion' },
        ],
        causalStepIndex: c.phase === 'supercritical' ? 2 : 1,
        statusText: `${c.substance === 'water' ? 'H₂O' : 'CO₂'} bei ${c.tempC} °C und ${c.pressBar} bar → ${phaseLabel}`,
        metrics: { tempC: c.tempC, pressBar: c.pressBar, boilAtP: c.boilAtP },
      };
    },
  };
}

/** 5.3 Wärmetransport & Gebäude-Thermografie (2D-Präzision Heatmap + Wand-Schichten & U-Wert) */
export function createHeatTransferRuntime(): ExperimentRuntime {
  let t = 0;

  const LAMBDA = { brick: 0.72, concrete: 2.1, wood: 0.13 };

  const calc = (params: ParamValues) => {
    const tInC = Math.max(10, Math.min(30, num(params, 'tInC', 21)));
    const tOutC = Math.max(-25, Math.min(20, num(params, 'tOutC', -5)));
    const wallCm = Math.max(10, Math.min(50, num(params, 'wallCm', 24)));
    const insulCm = Math.max(0, Math.min(24, num(params, 'insulCm', 12)));
    const rawW = str(params, 'wallType', 'brick');
    const wallType = rawW === 'concrete' ? 'concrete' : rawW === 'wood' ? 'wood' : 'brick';
    const thermalBridge = bool(params, 'thermalBridge', false);

    // DIN 4108 standard surface resistances R_si = 0.13, R_se = 0.04 m²K/W; EPS insulation λ = 0.035 W/(m·K)
    const rSi = 0.13;
    const rSe = 0.04;
    const rWall = (wallCm / 100) / LAMBDA[wallType];
    const rInsul = (insulCm / 100) / 0.035;
    const rTotal = rSi + rWall + rInsul + rSe;
    let uValue = 1 / rTotal;
    if (thermalBridge) uValue += 0.18; // concrete balcony slab thermal bridge penalty
    const deltaT = tInC - tOutC;
    const heatFluxWm2 = uValue * deltaT;
    const lossWatt100m2 = heatFluxWm2 * 100;
    const tInterfaceC = tInC - (deltaT * (rSi + rWall)) / rTotal;
    return { tInC, tOutC, wallCm, insulCm, wallType, thermalBridge, uValue, heatFluxWm2, lossWatt100m2, tInterfaceC } as const;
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
      const uCurve: Array<[number, number]> = [];
      const rWall = (c.wallCm / 100) / LAMBDA[c.wallType];
      for (let d = 0; d <= 24; d += 1) {
        uCurve.push([d, 1 / (0.17 + rWall + (d / 100) / 0.035) + (c.thermalBridge ? 0.18 : 0)]);
      }

      return {
        experimentId: 'th-heat-transfer',
        time: t,
        bodies: ANCHOR_2D('th-heat-transfer'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'Wand-Thermografie 2D', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'uval', label: 'U-Wert', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'Wandquerschnitt (Innen → Außen)', yAxis: 'Temperatur T(x) [°C]' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'expansion2D',
          title: 'Wärmetransport & Gebäude-Thermografie (U-Wert, Dämmung & Wärmebrücke)',
          variant: 'heatTransfer',
          heatTransfer: { ...c },
        },
        statusBadge: c.uValue <= 0.24
          ? { label: `GEG-Neubaustandard erfüllt (U = ${c.uValue.toFixed(2).replace('.', ',')} W/m²K)`, detail: `Wärmeverlust auf 100 m² Fassade: ${c.lossWatt100m2.toFixed(0)} W`, tone: 'ok' }
          : { label: `Hoher Wärmeverlust! U = ${c.uValue.toFixed(2).replace('.', ',')} W/m²K`, detail: `${c.lossWatt100m2.toFixed(0)} W auf 100 m²${c.thermalBridge ? ' (Wärmebrücke aktiv!)' : ''}`, tone: c.uValue > 0.8 ? 'alert' : 'warn' },
        plot: {
          title: 'Wärmedurchgangskoeffizient U in Abhängigkeit der Dämmstärke',
          xLabel: 'Dämmdicke d_EPS [cm]',
          yLabel: 'U-Wert [W/(m²·K)]',
          xMin: 0,
          xMax: 24,
          yMin: 0,
          yMax: Math.max(2.0, uCurve[0][1] * 1.1),
          cursorX: c.insulCm,
          series: [{ id: 'uval', label: 'U(d_Dämm)', accent: 'lorentz', points: uCurve }],
        },
        readouts: [
          { label: 'U-Wert', value: c.uValue.toFixed(2).replace('.', ','), unit: 'W/(m²·K)', accent: c.uValue <= 0.24 ? 'motion' : 'lorentz' },
          { label: 'Wärmestrom q', value: c.heatFluxWm2.toFixed(1).replace('.', ','), unit: 'W/m²', accent: 'electric' },
          { label: 'Verlust (100 m²)', value: c.lossWatt100m2.toFixed(0), unit: 'W', accent: 'lorentz' },
          { label: 'T_Grenze', value: c.tInterfaceC.toFixed(1).replace('.', ','), unit: '°C', accent: 'magnetic' },
        ],
        causalStepIndex: c.insulCm >= 12 ? 2 : 1,
        statusText: `U = ${c.uValue.toFixed(2).replace('.', ',')} W/(m²·K) · ΔT = ${(c.tInC - c.tOutC).toFixed(0)} K → P(100 m²) = ${c.lossWatt100m2.toFixed(0)} W`,
        metrics: { uValue: c.uValue, heatFluxWm2: c.heatFluxWm2, lossWatt100m2: c.lossWatt100m2 },
      };
    },
  };
}

// ============================================================================
// 6. ASTROPHYSIK & RAUMFAHRT (+3): ast-exoplanet, ast-swingby-lagrange, ast-tides-roche
// ============================================================================

/** 6.1 Exoplaneten-Detektion (HD-3D drehbares Mini-System + 2D-Transit-Lichtkurve & Radialgeschwindigkeit) */
export function createExoplanetRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const inclinationDeg = Math.max(45, Math.min(90, num(params, 'inclinationDeg', 89)));
    const planetRadiusRe = Math.max(1, Math.min(18, num(params, 'planetRadiusRe', 11))); // 11 R_Earth ≈ 1 R_Jupiter
    const planetMassMj = Math.max(0.05, Math.min(8, num(params, 'planetMassMj', 1.2)));
    const periodDays = Math.max(1.5, Math.min(30, num(params, 'periodDays', 4.5)));

    // Transit depth ΔF/F = (R_p / R_star)^2  (R_sun ≈ 109.1 R_earth)
    const rRatio = planetRadiusRe / 109.1;
    const transitDepthPpm = rRatio * rRatio * 1e6;
    // Exact Kepler 3rd Law around 1 M_sun / 1 R_sun star: a/R_star = 10.60 * (P / 4 d)^(2/3)
    const aOverRStar = 10.60 * Math.pow(periodDays / 4.0, 2 / 3);
    const incRad = (inclinationDeg * Math.PI) / 180;
    const impactB = aOverRStar * Math.cos(incRad);
    const hasTransit = impactB < 1 + rRatio;
    // Radial velocity semi-amplitude K ≈ 28.4 m/s * M_j * (P/1yr)^(-1/3) * sin(i)
    const rvAmpMs = 28.4 * planetMassMj * Math.pow(periodDays / 365.25, -1 / 3) * Math.sin(incRad);
    // Couple 3D orbital period speed inversely with periodDays!
    const phase = (t * 0.24 * (4.5 / periodDays)) % 1; // 0..1 orbit; transit centered at phase = 0.5
    return { inclinationDeg, incRad, planetRadiusRe, planetMassMj, periodDays, rRatio, aOverRStar, transitDepthPpm, impactB, hasTransit, rvAmpMs, phase };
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
      // 3D Mini-system raised to cy = 1.92 so even at 45° inclination planet clears base!
      const cy = 1.92;
      const orbR = Math.min(2.32, 1.35 + Math.pow(c.periodDays / 4.5, 2 / 3) * 0.62);
      const theta = (c.phase - 0.5) * 2 * Math.PI; // 0 = front (+Z, transit!)
      const px = Math.sin(theta) * orbR;
      const pzRaw = Math.cos(theta) * orbR;
      const tilt = Math.PI / 2 - c.incRad;
      const py = cy - pzRaw * Math.sin(tilt);
      const pz = pzRaw * Math.cos(tilt);
      // Star reflex wobble opposite to planet (v_rad > 0 = receding toward -Z = redshift!)
      const wobR = Math.min(0.24, 0.04 + c.planetMassMj * 0.025);
      const sx = -Math.sin(theta) * wobR;
      const sy = cy + Math.cos(theta) * wobR * Math.sin(tilt);
      const sz = -Math.cos(theta) * wobR * Math.cos(tilt);
      // Astrophysical radial velocity: positive when star recedes (-Z, redshift), negative when approaching (+Z, blueshift)
      const vRadNow = -c.rvAmpMs * Math.sin(theta);

      const bodies: SceneBody3D[] = [
        { id: 'exo-base', kind: 'cylinder', position: [0, 0.06, 0], scale: [2.6, 0.12, 2.6], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'exo-barycenter', kind: 'sphere', position: [0, cy, 0], scale: [0.06, 0.06, 0.06], material: 'ceramicWhite', layer: 'measuring' },
        { id: 'exo-star', kind: 'sphere', position: [sx, sy, sz], scale: [0.64, 0.64, 0.64], material: 'tungstenHot', layer: 'apparatus' },
        { id: 'exo-corona', kind: 'sphere', position: [sx, sy, sz], scale: [0.78, 0.78, 0.78], material: 'translucent:electric', opacity: 0.24, layer: 'micro' },
        { id: 'exo-planet', kind: 'sphere', position: [px, py, pz], scale: [0.11 + c.planetRadiusRe * 0.011, 0.11 + c.planetRadiusRe * 0.011, 0.11 + c.planetRadiusRe * 0.011], material: 'enamelBlue', layer: 'apparatus' },
        // Observer telescope reference on +Z axis aligned with system center cy
        { id: 'exo-tel-stand', kind: 'cylinder', position: [0, cy * 0.5, 3.25], scale: [0.08, cy - 0.12, 0.08], material: 'brushedAlu', layer: 'measuring' },
        { id: 'exo-tel-tube', kind: 'cylinder', position: [0, cy, 3.25], rotation: [Math.PI / 2, 0, 0], scale: [0.14, 0.65, 0.14], material: 'darkSteel', layer: 'measuring' },
        { id: 'exo-tel-lens', kind: 'ring', position: [0, cy, 2.92], scale: [0.14, 0.14, 1], material: 'glow:magnetic', layer: 'measuring' },
        { id: 'exo-pedestal', kind: 'cylinder', position: [0, (cy - 0.36) * 0.5, 0], scale: [0.09, cy - 0.44, 0.09], material: 'darkSteel', layer: 'apparatus' },
        { id: 'exo-degree-ring', kind: 'ring', position: [0, 0.13, 0], rotation: [-Math.PI / 2, 0, 0], scale: [2.2, 2.2, 1], material: 'brushedAlu', layer: 'measuring' },
      ];

      const orbTrail: Vec3[] = [];
      for (let k = 0; k <= 60; k++) {
        const a = (k / 60) * Math.PI * 2;
        const x = Math.sin(a) * orbR;
        const z0 = Math.cos(a) * orbR;
        orbTrail.push([x, cy - z0 * Math.sin(tilt), z0 * Math.cos(tilt)]);
      }

      // Compute normalized light curve (with smooth grazing transit overlap!) & RV curve over phase 0..1
      const lightCurve: Array<[number, number]> = [];
      const rvCurve: Array<[number, number]> = [];
      for (let i = 0; i <= 96; i++) {
        const ph = i / 96;
        const th = (ph - 0.5) * 2 * Math.PI;
        let flux = 1.0;
        if (c.hasTransit && Math.cos(th) > 0) {
          const dSky = Math.hypot(Math.sin(th) * c.aOverRStar, c.impactB);
          const rp = c.rRatio;
          if (dSky < 1 + rp) {
            let overlapFrac = 1.0;
            if (dSky > 1 - rp) {
              // Exact circle-circle intersection area divided by (pi * rp^2) for smooth ingress/egress & grazing transit!
              const c1 = Math.max(-1, Math.min(1, (dSky * dSky + rp * rp - 1) / (2 * dSky * rp)));
              const c2 = Math.max(-1, Math.min(1, (dSky * dSky + 1 - rp * rp) / (2 * dSky)));
              const term = Math.max(0, (-dSky + rp + 1) * (dSky + rp - 1) * (dSky - rp + 1) * (dSky + rp + 1));
              const area = rp * rp * Math.acos(c1) + Math.acos(c2) - 0.5 * Math.sqrt(term);
              overlapFrac = Math.max(0, Math.min(1, area / (Math.PI * rp * rp)));
            }
            const limb = Math.sqrt(Math.max(0.15, 1 - Math.min(1, dSky * dSky)));
            flux = 1 - (c.transitDepthPpm / 1e6) * overlapFrac * (0.75 + 0.25 * limb);
          }
        }
        lightCurve.push([ph, flux * 100]);
        rvCurve.push([ph, -c.rvAmpMs * Math.sin(th)]);
      }

      return {
        experimentId: 'ast-exoplanet',
        time: t,
        bodies,
        vectors: [
          { id: 'vec-exo-v', origin: [px, py, pz], dir: [Math.cos(theta), Math.sin(theta) * Math.sin(tilt), -Math.sin(theta) * Math.cos(tilt)], length: 0.75, accent: 'motion', label: '\\vec{v}_{\\text{Planet}}', layer: 'kinematicVectors' },
          { id: 'vec-exo-rv', origin: [sx, sy, sz], dir: [0, 0, vRadNow >= 0 ? -1 : 1], length: Math.max(0.15, Math.abs(Math.sin(theta)) * 0.8), accent: vRadNow >= 0 ? 'lorentz' : 'magnetic', label: 'v_{\\text{rad}}', layer: 'kinematicVectors', magnitudeText: `${vRadNow >= 0 ? '+' : ''}${vRadNow.toFixed(0)} m/s (${vRadNow >= 0 ? 'Rot' : 'Blau'})` },
        ],
        trails: [{ id: 'exo-orbit', points: orbTrail, accent: 'magnetic', layer: 'trajectory' }],
        cameraPresets: [
          { id: 'overview', label: 'Orbit 3D (Kippbar)', position: [3.4, 2.8, 4.6], target: [0, cy, 0] },
          { id: 'telescope', label: 'Blick von der Erde (+z)', position: [0, cy, 5.4], target: [0, cy, 0] },
          { id: 'top', label: 'Draufsicht', position: [0.05, 6.2, 0.05], target: [0, cy, 0] },
        ],
        annotations: [
          { id: 'ann-exo-tr', position: [0, cy, orbR], title: c.hasTransit ? 'Transit sichtbar!' : 'Kein Transit (Inklination zu flach)', detail: 'Nur wenn i ≈ 90° ist, zieht der Planet vor der Sternscheibe vorbei.' },
        ],
        coordinateLegend: { xAxis: '+x: Bahnebene', yAxis: '+y: Himmelsebene', zAxis: '+z: Blick zur Erde' },
        view2D: {
          kind: 'expansion2D',
          title: 'Exoplaneten-Detektion: Transit-Lichtkurve & Doppler-Radialgeschwindigkeit',
          variant: 'exoplanet2d',
          exoplanet2d: {
            inclinationDeg: c.inclinationDeg,
            planetRadiusRe: c.planetRadiusRe,
            planetMassMj: c.planetMassMj,
            periodDays: c.periodDays,
            transitDepthPpm: c.transitDepthPpm,
            rvAmpMs: c.rvAmpMs,
            hasTransit: c.hasTransit,
            phase: c.phase,
            lightCurve,
            rvCurve,
          },
        },
        statusBadge: c.hasTransit
          ? { label: `Transit erkannt! ΔF/F = ${(c.transitDepthPpm / 10000).toFixed(2).replace('.', ',')} %`, detail: `Doppler-Amplitude K = ${c.rvAmpMs.toFixed(0)} m/s → Radius & Masse messbar!`, tone: 'ok' }
          : { label: `Kein Transit bei i = ${c.inclinationDeg}° (b = ${c.impactB.toFixed(2).replace('.', ',')} > 1)`, detail: `Nur über Radialgeschwindigkeit (K = ${c.rvAmpMs.toFixed(0)} m/s) nachweisbar!`, tone: 'warn' },
        plot: {
          title: 'Doppler-Radialgeschwindigkeit v_rad(Phase) [m/s]',
          xLabel: 'Orbitalphase',
          yLabel: 'v_rad [m/s]',
          xMin: 0,
          xMax: 1,
          yMin: -Math.max(50, c.rvAmpMs * 1.2),
          yMax: Math.max(50, c.rvAmpMs * 1.2),
          cursorX: c.phase,
          series: [{ id: 'rv', label: 'v_rad (Stern-Wackeln)', accent: 'lorentz', points: rvCurve }],
        },
        readouts: [
          { label: 'ΔF / F', value: c.hasTransit ? (c.transitDepthPpm / 10000).toFixed(2).replace('.', ',') : '0,00', unit: '%', accent: 'electric' },
          { label: 'K (Doppler)', value: c.rvAmpMs.toFixed(1).replace('.', ','), unit: 'm/s', accent: 'lorentz' },
          { label: 'Inklination i', value: c.inclinationDeg.toFixed(1).replace('.', ','), unit: '°', accent: 'magnetic' },
          { label: 'Periode P', value: c.periodDays.toFixed(1).replace('.', ','), unit: 'd', accent: 'neutral' },
        ],
        causalStepIndex: c.hasTransit ? 2 : 1,
        statusText: c.hasTransit ? `Transit-Tiefe ${(c.transitDepthPpm / 10000).toFixed(2).replace('.', ',')} % · RV-Amplitude ${c.rvAmpMs.toFixed(0)} m/s` : `i = ${c.inclinationDeg}°: Planet verfehlt Sternscheibe (nur Doppler-Nachweis!)`,
        metrics: { transitDepthPpm: c.transitDepthPpm, rvAmpMs: c.rvAmpMs, hasTransit: c.hasTransit ? 1 : 0 },
      };
    },
  };
}

/** 6.2 Swing-by-Manöver & Lagrange-Punkte (L1–L5) (2D-Präzision Orbital-Sandbox + Drag) */
export function createSwingbyLagrangeRuntime(): ExperimentRuntime {
  let t = 0;
  let cachedFlybySig = '';
  let cachedTrajPts: Array<[number, number]> = [];
  let cachedDeflRad = 0;

  const integrateHyperbolicFlyby = (approachKm: number, vInfKms: number) => {
    const sig = `${approachKm.toFixed(1)}|${vInfKms.toFixed(3)}`;
    if (sig === cachedFlybySig && cachedTrajPts.length > 0) {
      return { trajPts: cachedTrajPts, deflRad: cachedDeflRad };
    }
    const muJ = 1.26686e8; // Jupiter GM in km^3 / s^2
    const rp = approachKm * 1000; // periapsis radius in km
    const eHyp = 1 + (rp * vInfKms * vInfKms) / muJ;
    const vPeri = Math.sqrt(vInfKms * vInfKms + (2 * muJ) / rp);

    // Integrate backward & forward from periapsis (0, rp) with adaptive Dormand-Prince RK45
    const deriv = (_tt: number, s: readonly number[]): number[] => {
      const r2 = s[0] * s[0] + s[1] * s[1];
      const r3 = Math.max(1e6, r2 * Math.sqrt(r2));
      return [s[2], s[3], (-muJ * s[0]) / r3, (-muJ * s[1]) / r3];
    };

    const spanS = Math.min(2.6e6, Math.max(2.5e5, (rp * 5.2) / Math.max(2, vInfKms)));
    const halfSamples = 24;
    const stepS = spanS / halfSamples;

    const backPts: Array<[number, number]> = [];
    let sb = [0, rp, vPeri, 0];
    let tb = 0;
    for (let i = 1; i <= halfSamples; i++) {
      const res = rk45Integrate(deriv, tb, sb, -stepS, { rtol: 1e-6, atol: 1e-4, minH: 10, maxH: stepS });
      sb = res.y;
      tb = res.t;
      backPts.push([sb[0], sb[1]]);
    }
    const vInVec: [number, number] = [sb[2], sb[3]];

    const fwdPts: Array<[number, number]> = [];
    let sf = [0, rp, vPeri, 0];
    let tf = 0;
    for (let i = 1; i <= halfSamples; i++) {
      const res = rk45Integrate(deriv, tf, sf, stepS, { rtol: 1e-6, atol: 1e-4, minH: 10, maxH: stepS });
      sf = res.y;
      tf = res.t;
      fwdPts.push([sf[0], sf[1]]);
    }
    const vOutVec: [number, number] = [sf[2], sf[3]];

    const dot = vInVec[0] * vOutVec[0] + vInVec[1] * vOutVec[1];
    const mag = Math.max(1e-9, Math.hypot(vInVec[0], vInVec[1]) * Math.hypot(vOutVec[0], vOutVec[1]));
    const deflRad = Math.acos(Math.max(-1, Math.min(1, dot / mag)));

    const rawPts: Array<[number, number]> = [...backPts.reverse(), [0, rp], ...fwdPts];
    const inAng = Math.atan2(vInVec[1], vInVec[0]);
    const cosR = Math.cos(-inAng);
    const sinR = Math.sin(-inAng);
    let maxExtent = rp * 2.2;
    const rotPts: Array<[number, number]> = rawPts.map(([x, y]) => {
      const xr = x * cosR - y * sinR;
      const yr = x * sinR + y * cosR;
      maxExtent = Math.max(maxExtent, Math.abs(xr), Math.abs(yr));
      return [xr, yr];
    });
    const norm = 0.82 / Math.max(1, maxExtent);
    cachedTrajPts = rotPts.map(([x, y]) => [x * norm, -y * norm * 0.85]);
    cachedDeflRad = Number.isFinite(deflRad) ? deflRad : 2 * Math.asin(1 / Math.max(1.02, eHyp));
    cachedFlybySig = sig;
    return { trajPts: cachedTrajPts, deflRad: cachedDeflRad };
  };

  const calc = (params: ParamValues) => {
    const mode = str(params, 'mode', 'swingby') === 'lagrange' ? 'lagrange' : 'swingby';
    const frame = str(params, 'frame', 'sun') === 'planet' ? 'planet' : 'sun';
    const approachKm = Math.max(150, Math.min(1800, num(params, 'approachKm', 480)));
    const vInKms = Math.max(6, Math.min(22, num(params, 'vInKms', 11)));
    const selectedL = Math.max(1, Math.min(5, Math.round(num(params, 'selectedL', 2)))) as 1 | 2 | 3 | 4 | 5;

    const vPlanet = 13.1;
    const vInf = Math.max(2, Math.hypot(vInKms - vPlanet * 0.4, vPlanet * 0.6));
    const { trajPts, deflRad } = integrateHyperbolicFlyby(approachKm, vInf);
    const deltaVKms = 2 * Math.min(vPlanet, vInf) * Math.sin(deflRad / 2);
    const vOutKms = frame === 'planet' ? vInKms : vInKms + deltaVKms;

    return { mode, frame, approachKm, vInKms, vOutKms, deltaVKms, selectedL, trajPts } as const;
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
        const mode = str(params, 'mode', 'swingby');
        if (mode === 'swingby') {
          const dist = Math.round(Math.max(150, Math.min(1800, (0.85 - ev.normY) * 2400)) / 10) * 10;
          return { ...params, approachKm: dist };
        }
      }
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      const lDesc: Record<1 | 2 | 3 | 4 | 5, string> = {
        1: 'L1 (Sonnenbeobachter SOHO · instabiler Sattelpunkt zwischen Sonne & Erde)',
        2: 'L2 (James-Webb-Teleskop JWST · 1,5 Mio km hinter Erde im Schatten)',
        3: 'L3 (Gegenüber auf Erdbahn · instabil)',
        4: 'L4 (60° voraus · stabil durch Corioliskraft, Trojaner-Asteroiden)',
        5: 'L5 (60° nacheilend · stabil durch Corioliskraft)',
      };

      const dvCurve: Array<[number, number]> = [];
      for (let a = 150; a <= 1800; a += 50) {
        const vInf = Math.max(2, Math.hypot(c.vInKms - 13.1 * 0.4, 13.1 * 0.6));
        const eH = 1 + (a * 1000 * vInf * vInf) / 1.26686e8;
        const dR = 2 * Math.asin(1 / Math.max(1.02, eH));
        dvCurve.push([a, 2 * Math.min(13.1, vInf) * Math.sin(dR / 2)]);
      }

      return {
        experimentId: 'ast-swingby-lagrange',
        time: t,
        bodies: ANCHOR_2D('ast-swingby-lagrange'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'Orbital-Sandbox 2D', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'lag', label: 'Lagrange', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'Bahnebene x', yAxis: 'Bahnebene y' },
        defaultView: '2d',
        only2D: true,
        interactive2DHint: c.mode === 'swingby' ? 'Ziehen (vertikal): Vorbeiflug-Abstand am Planeten justieren' : 'Lagrange-Punkt L1–L5 über Regler inspizieren',
        view2D: {
          kind: 'expansion2D',
          title: c.mode === 'swingby' ? 'Swing-by (Gravity Assist): Energiegewinn im Sonnen- vs. Planetensystem' : 'Lagrange-Punkte (L1–L5) & Roche-Äquipotenzialflächen',
          variant: 'swingbyLagrange',
          swingbyLagrange: { ...c, time: t },
        },
        statusBadge:
          c.mode === 'swingby'
            ? {
                label: c.frame === 'planet' ? `Planetensystem: |v_ein| = |v_aus| = ${c.vInKms.toFixed(1).replace('.', ',')} km/s (ΔE = 0!)` : `Sonnensystem: Gratis-Schub Δv = +${c.deltaVKms.toFixed(1).replace('.', ',')} km/s!`,
                detail: c.frame === 'planet' ? 'Nur Richtungsänderung — im Sonnensystem addiert sich v_Planet!' : `Sonde verlässt Jupiter mit ${c.vOutKms.toFixed(1).replace('.', ',')} km/s (ohne Treibstoff!)`,
                tone: 'ok',
              }
            : { label: lDesc[c.selectedL], detail: 'Gleichgewicht aus Gravitation beider Körper + Zentrifugalkraft', tone: c.selectedL >= 4 ? 'ok' : 'neutral' },
        plot: {
          title: 'Geschwindigkeitsgewinn Δv in Abhängigkeit des Vorbeiflug-Abstands',
          xLabel: 'Vorbeiflug-Abstand r_p [10³ km]',
          yLabel: 'Δv [km/s]',
          xMin: 150,
          xMax: 1800,
          yMin: 0,
          yMax: 18,
          cursorX: c.approachKm,
          series: [{ id: 'dv', label: 'Δv(r_p)', accent: 'motion', points: dvCurve }],
        },
        readouts: [
          { label: 'v_ein', value: c.vInKms.toFixed(1).replace('.', ','), unit: 'km/s', accent: 'magnetic' },
          { label: 'v_aus', value: c.vOutKms.toFixed(1).replace('.', ','), unit: 'km/s', accent: 'motion' },
          { label: 'Δv_Schub', value: (c.frame === 'planet' ? 0 : c.deltaVKms).toFixed(1).replace('.', ','), unit: 'km/s', accent: 'electric' },
          { label: 'r_min', value: c.approachKm.toFixed(0), unit: '10³ km', accent: 'neutral' },
        ],
        causalStepIndex: c.mode === 'swingby' ? (c.frame === 'sun' ? 2 : 1) : 2,
        statusText: c.mode === 'swingby' ? `Swing-by (${c.frame === 'sun' ? 'Sonnensystem' : 'Planetensystem'}): v = ${c.vInKms} → ${c.vOutKms.toFixed(1).replace('.', ',')} km/s` : lDesc[c.selectedL],
        metrics: { deltaVKms: c.deltaVKms, vOutKms: c.vOutKms },
      };
    },
  };
}

/** 6.3 Gezeitenkräfte & Roche-Grenze (2D-Präzision: Differenzvektoren a - a_Zentrum & Mond-Zerreißung) */
export function createTidesRocheRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const distRe = Math.max(1.4, Math.min(8.0, num(params, 'distRe', 3.4))); // distance in planet radii R_p
    const densityRatio = Math.max(0.8, Math.min(3.0, num(params, 'densityRatio', 1.65))); // rho_planet / rho_moon
    // Exact fluid Roche limit: d_Roche = 2.44 * R_p * (rho_p / rho_m)^(1/3)
    const rocheRe = 2.44 * Math.pow(densityRatio, 1 / 3);
    const disrupted = distRe <= rocheRe;
    // Tidal acceleration at Earth/Moon-like scale ~ 2 G M R / d^3 [mm/s²]
    const R_p = 6.371e6;
    const M_p = 5.972e24;
    const R_m = 1.737e6;
    const d = distRe * R_p;
    const tidalAccelMmS2 = ((2 * CONST.G * M_p * R_m) / (d * d * d)) * 1000;
    return { distRe, densityRatio, rocheRe, disrupted, tidalAccelMmS2 };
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
      const curve: Array<[number, number]> = [];
      for (let i = 0; i <= 40; i++) {
        const dr = 1.4 + (i / 40) * 6.6;
        const d = dr * 6.371e6;
        curve.push([dr, ((2 * CONST.G * 5.972e24 * 1.737e6) / (d * d * d)) * 1000]);
      }

      return {
        experimentId: 'ast-tides-roche',
        time: t,
        bodies: ANCHOR_2D('ast-tides-roche'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'Gezeiten & Roche 2D', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'roche', label: 'Roche-Grenze', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'Abstand d / R_Planet', yAxis: 'Gezeiten-Differenzfeld Δa' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'expansion2D',
          title: 'Gezeitenkräfte (a − a_Zentrum) & Roche-Grenze (Ringsystem-Entstehung)',
          variant: 'tidesRoche',
          tidesRoche: {
            distRe: c.distRe,
            rocheRe: c.rocheRe,
            tidalAccelMmS2: c.tidalAccelMmS2,
            disrupted: c.disrupted,
            moonAngleRad: t * 0.35,
            time: t,
          },
        },
        statusBadge: c.disrupted
          ? { label: `ROCHE-GRENZE UNTERSCHRITTEN (d = ${c.distRe.toFixed(1).replace('.', ',')} ≤ ${c.rocheRe.toFixed(2).replace('.', ',')} R_P)!`, detail: 'Gezeitenkräfte zerreißen den Mond zu einem planetaren Ringsystem (wie Saturn)!', tone: 'alert' }
          : { label: `Mond stabil (d = ${c.distRe.toFixed(1).replace('.', ',')} R_P > Roche ${c.rocheRe.toFixed(2).replace('.', ',')} R_P)`, detail: 'Zwei symmetrische Flutberge durch Differenzfeld a − a_Zentrum ∝ 1/d³', tone: 'ok' },
        plot: {
          title: 'Gezeitenbeschleunigung a_Gez(d) ∝ 1/d³',
          xLabel: 'Abstand d [R_Planet]',
          yLabel: 'a_Gez [mm/s²]',
          xMin: 1.4,
          xMax: 8.0,
          yMin: 0,
          yMax: Math.min(2000, curve[0][1] * 1.05),
          cursorX: c.distRe,
          series: [{ id: 'tid', label: 'a_Gez ∝ 1/d³', accent: 'lorentz', points: curve }],
        },
        readouts: [
          { label: 'Abstand d', value: c.distRe.toFixed(2).replace('.', ','), unit: 'R_P', accent: 'magnetic' },
          { label: 'd_Roche', value: c.rocheRe.toFixed(2).replace('.', ','), unit: 'R_P', accent: 'lorentz' },
          { label: 'a_Gez', value: c.tidalAccelMmS2.toFixed(1).replace('.', ','), unit: 'mm/s²', accent: 'electric' },
          { label: 'Zustand', value: c.disrupted ? 'Ringsystem' : 'Intakt', unit: '', accent: c.disrupted ? 'lorentz' : 'motion' },
        ],
        causalStepIndex: c.disrupted ? 2 : 1,
        statusText: `d = ${c.distRe.toFixed(2).replace('.', ',')} R_P vs. Roche ${c.rocheRe.toFixed(2).replace('.', ',')} R_P → a_Gez = ${c.tidalAccelMmS2.toFixed(1).replace('.', ',')} mm/s²`,
        metrics: { rocheRe: c.rocheRe, disrupted: c.disrupted ? 1 : 0, tidalAccelMmS2: c.tidalAccelMmS2 },
      };
    },
  };
}

// ============================================================================
// 7. AERODYNAMIK & FLUGPHYSIK (+4):
//    aero-ground-effect, aero-supersonic, aero-flight-stability, aero-turbofan
// ============================================================================

/** 7.1 Bodeneffekt, Wirbelschleppen & Winglets (HD-3D Tragfläche + Randwirbelzöpfe + Landebahn) */
export function createGroundEffectRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const heightSpanFrac = Math.max(0.08, Math.min(1.5, num(params, 'heightSpanFrac', 0.25))); // h / b
    const aspectRatio = Math.max(4, Math.min(18, num(params, 'aspectRatio', 9.5)));
    const winglets = bool(params, 'winglets', true);
    const cL = Math.max(0.2, Math.min(1.6, num(params, 'cL', 0.95)));
    // Exact Wieselsberger ground-effect factor φ = (16 h/b)^2 / (1 + (16 h/b)^2)
    const hb16 = 16 * heightSpanFrac;
    const phiGround = (hb16 * hb16) / (1 + hb16 * hb16);
    const arEff = aspectRatio * (winglets ? 1.18 : 1.0);
    const cDiFree = (cL * cL) / (Math.PI * 0.85 * arEff);
    const cDiNow = cDiFree * phiGround;
    const dragSavingPct = (1 - cDiNow / Math.max(1e-4, (cL * cL) / (Math.PI * 0.85 * aspectRatio))) * 100;
    return { heightSpanFrac, aspectRatio, winglets, cL, phiGround, arEff, cDiFree, cDiNow, dragSavingPct };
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
      const wingY = 0.28 + c.heightSpanFrac * 1.85;
      const halfSpan = 1.65 + (c.aspectRatio - 4) * 0.06;

      const bodies: SceneBody3D[] = [
        // Detailed asphalt runway floor (y >= 0!)
        { id: 'ge-base', kind: 'box', position: [0, 0.04, 0], scale: [6.8, 0.08, 7.6], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'ge-center-1', kind: 'box', position: [0, 0.085, -2.2], scale: [0.14, 0.01, 1.0], material: 'ceramicWhite', layer: 'measuring' },
        { id: 'ge-center-2', kind: 'box', position: [0, 0.085, 0], scale: [0.14, 0.01, 1.0], material: 'ceramicWhite', layer: 'measuring' },
        { id: 'ge-center-3', kind: 'box', position: [0, 0.085, 2.2], scale: [0.14, 0.01, 1.0], material: 'ceramicWhite', layer: 'measuring' },
        { id: 'ge-edge-l', kind: 'box', position: [-3.1, 0.085, 0], scale: [0.1, 0.01, 7.4], material: 'ceramicWhite', layer: 'measuring' },
        { id: 'ge-edge-r', kind: 'box', position: [3.1, 0.085, 0], scale: [0.1, 0.01, 7.4], material: 'ceramicWhite', layer: 'measuring' },
        // Sleek aircraft fuselage + tapered wings + tailplane
        { id: 'ge-fuselage', kind: 'cylinder', position: [0, wingY + 0.05, -0.5], rotation: [Math.PI / 2, 0, 0], scale: [0.22, 2.5, 0.22], material: 'enamelSilver', layer: 'apparatus' },
        { id: 'ge-nose', kind: 'cone', position: [0, wingY + 0.05, -1.98], rotation: [-Math.PI / 2, 0, 0], scale: [0.22, 0.55, 0.22], material: 'enamelSilver', layer: 'apparatus' },
        { id: 'ge-cockpit', kind: 'dome', position: [0, wingY + 0.17, -1.45], scale: [0.17, 0.12, 0.36], material: 'bakeliteDark', layer: 'apparatus' },
        // Positive dihedral (wingtips rise slightly upward!) + sweptback wings
        { id: 'ge-wing-l', kind: 'box', position: [-halfSpan * 0.5, wingY, -0.65], rotation: [0.05, 0.22, -0.04], scale: [halfSpan, 0.07, 0.52], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'ge-wing-r', kind: 'box', position: [halfSpan * 0.5, wingY, -0.65], rotation: [0.05, -0.22, 0.04], scale: [halfSpan, 0.07, 0.52], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'ge-tail-v', kind: 'box', position: [0, wingY + 0.38, 0.62], rotation: [-0.25, 0, 0], scale: [0.06, 0.68, 0.42], material: 'enamelBlue', layer: 'apparatus' },
        { id: 'ge-tail-h', kind: 'box', position: [0, wingY + 0.14, 0.68], scale: [1.1, 0.05, 0.28], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'ge-eng-l', kind: 'hollowCylinder', position: [-0.72, wingY - 0.12, -0.78], rotation: [Math.PI / 2, 0, 0], scale: [0.14, 0.42, 0.14], material: 'darkSteel', geo: { innerRadius: 0.72 }, layer: 'apparatus' },
        { id: 'ge-eng-r', kind: 'hollowCylinder', position: [0.72, wingY - 0.12, -0.78], rotation: [Math.PI / 2, 0, 0], scale: [0.14, 0.42, 0.14], material: 'darkSteel', geo: { innerRadius: 0.72 }, layer: 'apparatus' },
      ];

      // Exact swept wingtip coordinates for anchored winglets & vortices!
      const tipX = halfSpan * 0.5 + halfSpan * 0.5 * Math.cos(0.22);
      const tipY = wingY + halfSpan * 0.5 * Math.sin(0.04);
      const tipZ = -0.65 + halfSpan * 0.5 * Math.sin(0.22);

      if (c.winglets) {
        bodies.push(
          { id: 'ge-winglet-l', kind: 'box', position: [-tipX, tipY + 0.19, tipZ], rotation: [0, 0, 0.22], scale: [0.05, 0.42, 0.28], material: 'enamelRed', layer: 'apparatus' },
          { id: 'ge-winglet-r', kind: 'box', position: [tipX, tipY + 0.19, tipZ], rotation: [0, 0, -0.22], scale: [0.05, 0.42, 0.28], material: 'enamelRed', layer: 'apparatus' },
        );
      }

      // Helical counter-rotating wingtip vortices: curl UP around wingtip -> INWARD -> DOWNWASH behind wing!
      const trails: Trail3D[] = [];
      const vortexAmp = (0.14 + c.cL * 0.16) * (c.winglets ? 0.68 : 1.0) * (0.45 + 0.55 * c.phiGround);
      for (const side of [-1, 1]) {
        const pts: Vec3[] = [];
        for (let i = 0; i <= 48; i++) {
          const u = i / 48;
          const z = tipZ + u * 4.2;
          const phase = u * 16 - t * 6.5;
          const rHelix = vortexAmp * (0.55 + u * 0.9);
          // Ground pushes vortices outward and flattens them!
          const outward = (1 - c.phiGround) * u * 0.65;
          const x = side * (tipX + outward) + Math.cos(phase) * rHelix * side;
          // Negated sin(phase) ensures dy/dt > 0 outboard (upwash outside tip) and dy/dt < 0 inboard (downwash!)
          const y = Math.max(0.14, tipY - u * 0.18 * c.phiGround - Math.sin(phase) * rHelix);
          pts.push([x, y, z]);
        }
        trails.push({ id: `ge-vortex-${side > 0 ? 'r' : 'l'}`, points: pts, accent: side > 0 ? 'lorentz' : 'magnetic', layer: 'trajectory' });
      }

      // 6 chordwise ground-cushion streamlines + 12 luminous airflow tracers
      for (let i = 0; i < 6; i++) {
        const xOff = -1.25 + i * 0.5;
        const pts: Vec3[] = [];
        for (let s = 0; s <= 18; s++) {
          const z = -1.5 + (s / 18) * 3.4;
          const overWing = z > -0.75 && z < 0.75 ? Math.exp(-Math.pow(z / 0.45, 2)) : 0;
          const yBase = i % 2 === 0 ? wingY + 0.24 : Math.max(0.14, wingY - 0.16);
          const y = i % 2 === 0 ? yBase + overWing * 0.16 : Math.max(0.12, yBase - overWing * 0.04);
          pts.push([xOff, y, z]);
        }
        trails.push({ id: `ge-cushion-${i}`, points: pts, accent: i % 2 === 0 ? 'electron' : 'electric', layer: 'fieldVectors' });
        for (let k = 0; k < 2; k++) {
          const phase = ((t * 1.4 + i * 0.31 + k * 0.5) % 1);
          const z = -1.5 + phase * 3.4;
          const overWing = z > -0.75 && z < 0.75 ? Math.exp(-Math.pow(z / 0.45, 2)) : 0;
          const yBase = i % 2 === 0 ? wingY + 0.24 : Math.max(0.14, wingY - 0.16);
          const y = i % 2 === 0 ? yBase + overWing * 0.16 : Math.max(0.12, yBase - overWing * 0.04);
          bodies.push({
            id: `ge-flow-${i}-${k}`,
            kind: 'cylinder',
            position: [xOff, y, z],
            rotation: [Math.PI / 2, 0, 0],
            scale: [0.02, 0.24, 0.02],
            material: i % 2 === 0 ? 'glow:electron' : 'glow:electric',
            layer: 'fieldVectors',
          });
        }
      }

      const geCurve: Array<[number, number]> = [];
      for (let i = 0; i <= 40; i++) {
        const hb = 0.06 + (i / 40) * 1.44;
        const q = (16 * hb) ** 2;
        geCurve.push([hb, (q / (1 + q)) * 100]);
      }

      return {
        experimentId: 'aero-ground-effect',
        time: t,
        bodies,
        vectors: [
          { id: 'vec-ge-lift', origin: [0, wingY + 0.15, -0.6], dir: [0, 1, 0], length: 0.6 + c.cL * 0.6, accent: 'motion', label: '\\vec{F}_{\\text{A}}', layer: 'forceVectors' },
          { id: 'vec-ge-drag', origin: [0, wingY, -0.2], dir: [0, 0, 1], length: Math.min(1.4, 0.25 + c.cDiNow * 14), accent: 'lorentz', label: '\\vec{F}_{\\text{W,ind}}', layer: 'forceVectors', magnitudeText: `c_W,i = ${c.cDiNow.toFixed(4).replace('.', ',')}` },
        ],
        trails,
        cameraPresets: [
          { id: 'overview', label: 'Wirbelschleppen 3D', position: [3.6, 2.2, 4.2], target: [0, wingY, 0.6] },
          { id: 'rear', label: 'Heckansicht (Randwirbel)', position: [0, wingY + 0.4, 4.8], target: [0, wingY, -0.4] },
          { id: 'wingtip', label: 'Winglet Detail', position: [tipX + 1.4, tipY + 0.7, tipZ + 1.2], target: [tipX, tipY, tipZ] },
        ],
        annotations: [
          { id: 'ann-ge-vort', position: [tipX, tipY + 0.3, 1.2], title: 'Randwirbel (Wirbelschleppe)', detail: 'Druckausgleich von Flügelunterseite nach Oberseite rollt sich zu hochenergetischen Wirbelzöpfen auf (innen: Abwind).' },
        ],
        coordinateLegend: { xAxis: '+x: Spannweite b', yAxis: '+y: Höhe h/b', zAxis: '+z: Nachlaufwirbel' },
        statusBadge: {
          label: `Bodeneffekt: c_W,i reduziert auf ${(c.phiGround * 100).toFixed(0)} % (${c.dragSavingPct.toFixed(0)} % Gesamtersparnis)`,
          detail: `h/b = ${c.heightSpanFrac.toFixed(2).replace('.', ',')} · Streckung Λ = ${c.aspectRatio.toFixed(1).replace('.', ',')}${c.winglets ? ' + Winglets' : ''}`,
          tone: c.heightSpanFrac < 0.4 ? 'ok' : 'neutral',
        },
        plot: {
          title: 'McCormick/Wieselsberger-Näherung: Induzierter Widerstand φ(h/b)',
          xLabel: 'Relative Höhe h / b',
          yLabel: 'c_W,i / c_W,i,frei [%]',
          xMin: 0,
          xMax: 1.5,
          yMin: 0,
          yMax: 105,
          cursorX: c.heightSpanFrac,
          series: [{ id: 'phi', label: 'φ(h/b) [%]', accent: 'magnetic', points: geCurve }],
        },
        readouts: [
          { label: 'c_W,ind', value: c.cDiNow.toFixed(4).replace('.', ','), unit: '', accent: 'lorentz' },
          { label: 'φ(h/b)', value: (c.phiGround * 100).toFixed(0), unit: '%', accent: 'magnetic' },
          { label: 'Ersparnis', value: c.dragSavingPct.toFixed(0), unit: '%', accent: 'motion' },
          { label: 'Λ_eff', value: c.arEff.toFixed(1).replace('.', ','), unit: '', accent: 'electric' },
        ],
        causalStepIndex: c.heightSpanFrac < 0.4 ? 2 : 1,
        statusText: `h/b = ${c.heightSpanFrac.toFixed(2).replace('.', ',')}, Λ = ${c.aspectRatio.toFixed(1).replace('.', ',')} → c_W,i = ${c.cDiNow.toFixed(4).replace('.', ',')}`,
        metrics: { phiGround: c.phiGround, cDiNow: c.cDiNow, dragSavingPct: c.dragSavingPct },
      };
    },
  };
}

/** 7.2 Überschall-Aerodynamik & Stoßwellen (2D-Präzision Schlieren-Optik: M = 0,6..3,0, Mach-Kegel) */
export function createSupersonicRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const mach = Math.max(0.5, Math.min(3.0, num(params, 'mach', 1.6)));
    const rawW = str(params, 'wingType', 'swept');
    const wingType = rawW === 'straight' ? 'straight' : rawW === 'delta' ? 'delta' : 'swept';
    const machAngleDeg = mach > 1 ? (Math.asin(1 / mach) * 180) / Math.PI : 90;
    const regime = mach < 0.85 ? 'subsonic' : mach <= 1.18 ? 'transonic' : 'supersonic';
    // Realistic transonic drag-divergence peak around M = 1.05, alleviated by swept / delta wing!
    const peakCenter = wingType === 'straight' ? 1.0 : wingType === 'swept' ? 1.08 : 1.15;
    const peakAmp = wingType === 'straight' ? 0.088 : wingType === 'swept' ? 0.052 : 0.036;
    const transonicBump = peakAmp * Math.exp(-Math.pow((mach - peakCenter) / 0.16, 2));
    const supersonicWave = mach > 1.02 ? (wingType === 'delta' ? 0.018 : wingType === 'swept' ? 0.028 : 0.045) / Math.sqrt(mach * mach - 0.85) : 0;
    const cdWave = 0.015 + transonicBump + supersonicWave;
    const shockStrength = mach > 1 ? (2 * 1.4 * mach * mach - 0.4) / 2.4 : 1; // normal shock pressure ratio p2/p1
    return { mach, wingType, machAngleDeg, regime, cdWave, shockStrength } as const;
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
      const cdCurve: Array<[number, number]> = [];
      for (let i = 0; i <= 50; i++) {
        const m = 0.5 + (i / 50) * 2.5;
        const pc = c.wingType === 'straight' ? 1.0 : c.wingType === 'swept' ? 1.08 : 1.15;
        const pa = c.wingType === 'straight' ? 0.088 : c.wingType === 'swept' ? 0.052 : 0.036;
        const tb = pa * Math.exp(-Math.pow((m - pc) / 0.16, 2));
        const sw = m > 1.02 ? (c.wingType === 'delta' ? 0.018 : c.wingType === 'swept' ? 0.028 : 0.045) / Math.sqrt(m * m - 0.85) : 0;
        cdCurve.push([m, 0.015 + tb + sw]);
      }

      return {
        experimentId: 'aero-supersonic',
        time: t,
        bodies: ANCHOR_2D('aero-supersonic'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'Schlieren-Optik 2D', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'mach', label: 'Mach-Kegel', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'Anströmung M = v/c_Schall', yAxis: 'Mach-Kegel μ = arcsin(1/M)' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'expansion2D',
          title: 'Überschall-Aerodynamik & Schlieren-Stoßwellen (Transsonik & Mach-Kegel)',
          variant: 'supersonic',
          supersonic: { ...c, time: t },
        },
        statusBadge:
          c.regime === 'supersonic'
            ? { label: `Überschall M = ${c.mach.toFixed(2).replace('.', ',')} · Mach-Winkel μ = ${c.machAngleDeg.toFixed(1).replace('.', ',')}°`, detail: `Stoß-Drucksprung p₂/p₁ ≈ ${c.shockStrength.toFixed(1).replace('.', ',')}×`, tone: 'ok' }
            : c.regime === 'transonic'
              ? { label: `Transsonischer Widerstandsanstieg (M = ${c.mach.toFixed(2).replace('.', ',')})!`, detail: `Lokale Verdichtungsstöße am Flügel · c_W = ${c.cdWave.toFixed(3).replace('.', ',')}`, tone: 'warn' }
              : { label: `Unterschall (M = ${c.mach.toFixed(2).replace('.', ',')}) — kein Stoß`, detail: 'Druckstörungen laufen schneller als das Flugzeug voraus.', tone: 'neutral' },
        plot: {
          title: 'Wellenwiderstand c_W(M) an der Schallmauer',
          xLabel: 'Mach-Zahl M',
          yLabel: 'c_W',
          xMin: 0.5,
          xMax: 3.0,
          yMin: 0,
          yMax: 0.14,
          cursorX: c.mach,
          series: [{ id: 'cdm', label: 'c_W(M)', accent: 'lorentz', points: cdCurve }],
        },
        readouts: [
          { label: 'Mach M', value: c.mach.toFixed(2).replace('.', ','), unit: '', accent: 'electric' },
          { label: 'Mach-Winkel μ', value: c.mach > 1 ? c.machAngleDeg.toFixed(1).replace('.', ',') : '—', unit: c.mach > 1 ? '°' : '', accent: 'magnetic' },
          { label: 'c_W,ges', value: c.cdWave.toFixed(3).replace('.', ','), unit: '', accent: 'lorentz' },
          { label: 'p₂ / p₁', value: c.shockStrength.toFixed(2).replace('.', ','), unit: '', accent: 'motion' },
        ],
        causalStepIndex: c.regime === 'supersonic' ? 2 : c.regime === 'transonic' ? 1 : 0,
        statusText: `M = ${c.mach.toFixed(2).replace('.', ',')} (${c.wingType}) → μ = ${c.mach > 1 ? `${c.machAngleDeg.toFixed(1).replace('.', ',')}°` : 'Unterschall'}, c_W = ${c.cdWave.toFixed(3).replace('.', ',')}`,
        metrics: { mach: c.mach, machAngleDeg: c.machAngleDeg, cdWave: c.cdWave },
      };
    },
  };
}

/** 7.3 Flugstabilität, Schwerpunkt (CG) & Trimmung (2D-Präzision + ziehbarer CG-Marker!) */
export function createFlightStabilityRuntime(): ExperimentRuntime {
  let t = 0;
  let pitchDeg = 4.5;
  let pitchRate = 0;
  let histPitch: Array<[number, number]> = [[0, 4.5]];

  const calcCfg = (params: ParamValues) => {
    const cgPctMac = Math.max(12, Math.min(58, num(params, 'cgPctMac', 26)));
    const npPctMac = 38; // Neutral point at 38% MAC
    const trimDeg = Math.max(-10, Math.min(10, num(params, 'trimDeg', 0)));
    const staticMarginPct = npPctMac - cgPctMac; // Positive = statically stable!
    const stable = staticMarginPct > 0;
    return { cgPctMac, npPctMac, trimDeg, staticMarginPct, stable };
  };

  return {
    reset() {
      t = 0;
      pitchDeg = 6.0; // Initial gust perturbation to show damped vs divergent response!
      pitchRate = 0;
      histPitch = [[0, 6.0]];
    },
    step(dt, params) {
      const cfg = calcCfg(params);
      t += dt;
      // Pitching moment equation: θ'' = -k_stiffness * (θ - θ_eq) - d_damp * θ'
      // When staticMargin > 0: restoring stiffness > 0 (damped oscillation!). When < 0: divergent stall!
      const kStiff = cfg.staticMarginPct * 0.42;
      const damp = 1.65;
      const eqPitch = cfg.trimDeg * 0.8;
      const sub = 4;
      const h = dt / sub;
      for (let i = 0; i < sub; i++) {
        const accel = -kStiff * (pitchDeg - eqPitch) - damp * pitchRate;
        pitchRate += accel * h;
        pitchDeg += pitchRate * h;
        if (pitchDeg > 38) { pitchDeg = 38; pitchRate = 0; }
        if (pitchDeg < -28) { pitchDeg = -28; pitchRate = 0; }
      }
      if (histPitch.length === 0 || t - histPitch[histPitch.length - 1][0] >= 0.08) {
        histPitch.push([t, pitchDeg]);
        if (histPitch.length > 160) histPitch.shift();
      }
    },
    onPointer2D(ev, params) {
      if (ev.type === 'down' || ev.dragging) {
        // Drag CG marker horizontally along the fuselage wing chord!
        const cg = Math.round(Math.max(12, Math.min(58, 12 + ((ev.normX - 0.25) / 0.5) * 46)));
        pitchDeg = 6.0;
        pitchRate = 0;
        return { ...params, cgPctMac: cg };
      }
    },
    snapshot(params): ExperimentSnapshot {
      const cfg = calcCfg(params);
      return {
        experimentId: 'aero-flight-stability',
        time: t,
        bodies: ANCHOR_2D('aero-flight-stability'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'Längsstabilität 2D', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'cg', label: 'CG / NP', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'Rumpfachse (% MAC)', yAxis: 'Nickwinkel θ [°]' },
        defaultView: '2d',
        only2D: true,
        interactive2DHint: 'Ziehen (horizontal): Schwerpunkt CG relativ zum Neutralpunkt NP verschieben',
        view2D: {
          kind: 'expansion2D',
          title: 'Flugstabilität: Schwerpunkt (CG), Neutralpunkt (NP) & Leitwerks-Trimmung',
          variant: 'flightStability',
          flightStability: {
            cgPctMac: cfg.cgPctMac,
            npPctMac: cfg.npPctMac,
            staticMarginPct: cfg.staticMarginPct,
            trimDeg: cfg.trimDeg,
            pitchDeg,
            pitchRateDegS: pitchRate,
            stable: cfg.stable,
            time: t,
          },
        },
        statusBadge: cfg.stable
          ? { label: `Eigenstabil! Stabilitätsmaß SM = +${cfg.staticMarginPct.toFixed(0)} % MAC`, detail: 'CG liegt vor dem Neutralpunkt (38 % MAC) → Böen werden selbsttätig gedämpft!', tone: 'ok' }
          : { label: `INSTABIL! CG hinter Neutralpunkt (SM = ${cfg.staticMarginPct.toFixed(0)} % MAC)`, detail: 'Kleinste Störung führt zum unkontrollierten Aufbäumen (Deep Stall)!', tone: 'alert' },
        plot: {
          title: 'Nickwinkel-Antwort θ(t) nach vertikaler Böe (+6°)',
          xLabel: 't [s]',
          yLabel: 'Nickwinkel θ [°]',
          xMin: Math.max(0, t - 12),
          xMax: Math.max(12, t),
          yMin: -28,
          yMax: 40,
          series: [{ id: 'pitch', label: 'θ(t) [°]', accent: cfg.stable ? 'motion' : 'lorentz', points: histPitch }],
        },
        readouts: [
          { label: 'CG', value: cfg.cgPctMac.toFixed(0), unit: '% MAC', accent: 'electric' },
          { label: 'NP', value: cfg.npPctMac.toFixed(0), unit: '% MAC', accent: 'magnetic' },
          { label: 'SM (NP−CG)', value: `${cfg.staticMarginPct >= 0 ? '+' : ''}${cfg.staticMarginPct.toFixed(0)}`, unit: '% MAC', accent: cfg.stable ? 'motion' : 'lorentz' },
          { label: 'Nickwinkel θ', value: pitchDeg.toFixed(1).replace('.', ','), unit: '°', accent: 'neutral' },
        ],
        causalStepIndex: cfg.stable ? 2 : 0,
        statusText: `CG = ${cfg.cgPctMac} % vs. NP = 38 % MAC → ${cfg.stable ? 'Stabil gedämpft' : 'Hecklastig instabil!'}`,
        metrics: { staticMarginPct: cfg.staticMarginPct, stable: cfg.stable ? 1 : 0, pitchDeg },
      };
    },
  };
}

/** 7.4 Strahltriebwerk (Turbofan) & Schubgleichung (HD-3D Auto-Fade Triebwerk + 2D Joule-T-s-Diagramm) */
export function createTurbofanRuntime(): ExperimentRuntime {
  let t = 0;
  let fanAngle = 0;
  let activeStage = 3;

  const evalCycle = (bypassRatio: number, throttlePct: number, vInMs: number) => {
    const pressureRatio = 12 + (throttlePct / 100) * 28; // OPR up to 40
    const tCombK = 900 + (throttlePct / 100) * 950; // up to 1850 K!
    // Core-power energy-conservation model: fixed fuel burn rate at given throttle, split between core & fan bypass
    const mCore = 42 * (0.38 + 0.62 * (throttlePct / 100));
    const mBypass = mCore * bypassRatio;
    const fuelKgS = mCore * 0.024 * (0.55 + 0.45 * (throttlePct / 100)); // ~1.0 kg/s at full power
    const jetPowerW = fuelKgS * 43e6 * 0.36; // ~36% thermal efficiency of modern high-OPR core
    // Share of kinetic power transferred by LP turbine to bypass fan (rises with BPR)
    const fanShare = (0.85 * bypassRatio) / (1.8 + bypassRatio);
    const pCoreJet = jetPowerW * (1 - fanShare);
    const pBypassJet = jetPowerW * fanShare * 0.88; // 88% fan/LP-turbine transfer efficiency
    // Exact kinetic-energy conservation: 1/2 m_dot (v_exit^2 - v_0^2) = P_jet -> ram drag reduces net thrust as vInMs rises!
    const vCoreExit = Math.sqrt(vInMs * vInMs + (2 * pCoreJet) / Math.max(1, mCore));
    const vBypassExit = Math.sqrt(vInMs * vInMs + (2 * pBypassJet) / Math.max(1, mBypass));
    const thrustN = mCore * Math.max(0, vCoreExit - vInMs) + mBypass * Math.max(0, vBypassExit - vInMs);
    const thrustKn = Math.max(1, thrustN / 1000);
    const vExitEff = (mCore * vCoreExit + mBypass * vBypassExit) / (mCore + mBypass);
    // Exact TSFC [g/(kN·s)] = (fuelKgS * 1000) / thrustKn -> synced 1:1 with plot!
    const tsfc = (fuelKgS * 1000) / thrustKn;
    return { bypassRatio, throttlePct, vInMs, pressureRatio, tCombK, mCore, mBypass, vCoreExit, vBypassExit, thrustKn, vExitEff, tsfc };
  };

  const calc = (params: ParamValues) => {
    const rawType = str(params, 'engineType', 'turbofan');
    const engineType: 'turbofan' | 'turbojet' | 'turboprop' | 'ramjet' | 'scramjet' =
      rawType === 'turbojet' || rawType === 'turboprop' || rawType === 'ramjet' || rawType === 'scramjet' ? rawType : 'turbofan';
    const rawBpr = Math.max(0.5, Math.min(12.0, num(params, 'bypassRatio', 8.5)));
    const bypassRatio = engineType === 'turbojet' || engineType === 'ramjet' || engineType === 'scramjet' ? 0.5 : engineType === 'turboprop' ? Math.max(8, rawBpr) : rawBpr;
    const throttlePct = Math.max(20, Math.min(100, num(params, 'throttlePct', 85)));
    const vInMs = Math.max(0, Math.min(260, num(params, 'vInMs', 80))); // flight speed
    return { ...evalCycle(bypassRatio, throttlePct, vInMs), engineType };
  };

  let explodeAnim = 0;

  return {
    reset(params) {
      t = 0;
      fanAngle = 0;
      explodeAnim = bool(params, 'explodedView', false) ? 1 : 0;
    },
    step(dt, params) {
      const c = calc(params);
      t += dt;
      fanAngle += (2.5 + (c.throttlePct / 100) * 14) * dt;
      const targetExplode = bool(params, 'explodedView', false) ? 1 : 0;
      explodeAnim += (targetExplode - explodeAnim) * Math.min(1, dt * 4.5);
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      const cy = 1.56;
      const outerR = 0.70 + Math.min(0.40, c.bypassRatio * 0.031);
      const pylonY = cy + outerR + 0.16;
      const standH = Math.max(0.45, cy - outerR + 0.06);
      const fadeSpec = { focusPoint: [0, cy, 0] as Vec3, nearDist: 2.3, farDist: 5.8, minOpacity: 0.12 };

      const fanBlades = Math.max(8, Math.min(24, Math.round(num(params, 'fanBlades', 16))));
      const ex = (baseX: number, stageIdx: number) => baseX + (stageIdx - 3) * explodeAnim * 0.62;
      const bodies: SceneBody3D[] = [
        // Test-cell steel gantry & side cradle struts (zero fan blade clipping!)
        { id: 'tf-base', kind: 'box', position: [0, 0.08, 0], scale: [4.6, 0.16, 2.8], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'tf-pylon-1', kind: 'box', position: [-0.35, pylonY, 0], scale: [1.55, 0.30, 0.24], material: 'darkSteel', layer: 'apparatus' },
        { id: 'tf-stand-l', kind: 'cylinder', position: [-0.35, 0.16 + standH * 0.5, -outerR * 0.62], scale: [0.10, standH, 0.10], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'tf-stand-r', kind: 'cylinder', position: [-0.35, 0.16 + standH * 0.5, outerR * 0.62], scale: [0.10, standH, 0.10], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'tf-stand-rear', kind: 'cylinder', position: [1.35, 0.16 + (cy - 0.44) * 0.5, 0], scale: [0.11, cy - 0.48, 0.11], material: 'brushedAlu', layer: 'apparatus' },
        // Outer cylindrical borosilicate Air Test-Chamber (Luftkammer Prüfstand)
        {
          id: 'tf-chamber-shell',
          kind: 'hollowCylinder',
          position: [0.1, cy, 0],
          rotation: [0, 0, Math.PI / 2],
          scale: [outerR + 0.52, 4.9, outerR + 0.52],
          material: 'labGlass',
          geo: { innerRadius: 0.94, cutaway: true },
          layer: 'housing',
          autoFade: fadeSpec,
        },
        { id: 'tf-chamber-inlet', kind: 'torus', position: [-2.35, cy, 0], rotation: [0, Math.PI / 2, 0], scale: [outerR + 0.52, outerR + 0.52, 0.36], material: 'brushedAlu', layer: 'housing', autoFade: fadeSpec },
        { id: 'tf-chamber-outlet', kind: 'torus', position: [2.55, cy, 0], rotation: [0, Math.PI / 2, 0], scale: [outerR + 0.52, outerR + 0.52, 0.36], material: 'darkSteel', layer: 'housing', autoFade: fadeSpec },
        { id: 'tf-rail-top', kind: 'box', position: [0.1, cy + outerR + 0.52, 0], scale: [4.9, 0.06, 0.08], material: 'brushedAlu', layer: 'housing', autoFade: fadeSpec },
        { id: 'tf-rail-bot', kind: 'box', position: [0.1, cy - outerR - 0.52, 0], scale: [4.9, 0.06, 0.08], material: 'brushedAlu', layer: 'housing', autoFade: fadeSpec },
        { id: 'tf-rail-front', kind: 'box', position: [0.1, cy, outerR + 0.52], scale: [4.9, 0.08, 0.06], material: 'brushedAlu', layer: 'housing', autoFade: fadeSpec },
        { id: 'tf-rail-back', kind: 'box', position: [0.1, cy, -(outerR + 0.52)], scale: [4.9, 0.08, 0.06], material: 'brushedAlu', layer: 'housing', autoFade: fadeSpec },
        // Outer bypass nacelle & inlet lip sharing Auto-Fade Cutaway!
        {
          id: 'tf-nacelle',
          kind: 'hollowCylinder',
          position: [-0.35, cy, 0],
          rotation: [0, 0, Math.PI / 2],
          scale: [outerR, 2.35, outerR],
          material: 'enamelSilver',
          geo: { innerRadius: 0.88, cutaway: true },
          layer: 'housing',
          autoFade: fadeSpec,
        },
        { id: 'tf-inlet-lip', kind: 'torus', position: [-1.52, cy, 0], rotation: [0, Math.PI / 2, 0], scale: [outerR * 0.94, outerR * 0.94, 0.55], material: 'brushedAlu', layer: 'housing', autoFade: fadeSpec },
        // Central shaft + nose spinner cone
        { id: 'tf-shaft', kind: 'cylinder', position: [0.1, cy, 0], rotation: [0, 0, Math.PI / 2], scale: [0.12, 3.1 + explodeAnim * 3.8, 0.12], material: 'enamelSilver', layer: 'apparatus' },
        { id: 'tf-spinner', kind: 'cone', position: [ex(-1.55, 0), cy, 0], rotation: [0, 0, Math.PI / 2], scale: [0.24, 0.42, 0.24], material: 'bakeliteDark', layer: 'apparatus' },
        // Cold-air multi-stage compressor (blue-steel)
        { id: 'tf-comp-1', kind: 'cylinder', position: [ex(-0.62, 1), cy, 0], rotation: [fanAngle * 1.4, 0, Math.PI / 2], scale: [0.46, 0.38, 0.46], material: 'enamelBlue', layer: 'apparatus' },
        { id: 'tf-comp-2', kind: 'cylinder', position: [ex(-0.15, 2), cy, 0], rotation: [fanAngle * 1.6, 0, Math.PI / 2], scale: [0.38, 0.42, 0.38], material: 'accent:magnetic', layer: 'apparatus' },
        // Annular Combustor on apparatus layer (visible even without micro layer) + glowing plasma flame ring
        { id: 'tf-combustor', kind: 'hollowCylinder', position: [ex(0.42, 3), cy, 0], rotation: [0, 0, Math.PI / 2], scale: [0.44, 0.56, 0.44], material: 'tungstenHot', geo: { innerRadius: 0.52, cutaway: true }, layer: 'apparatus' },
        { id: 'tf-flame-ring', kind: 'torus', position: [ex(0.42, 3), cy, 0], rotation: [0, Math.PI / 2, 0], scale: [0.32, 0.32, 0.42], material: 'glow:electric', layer: 'fieldVectors' },
        // High & Low pressure Turbine stages rotating in SAME direction as connected shaft!
        { id: 'tf-turb-1', kind: 'cylinder', position: [ex(0.95, 4), cy, 0], rotation: [fanAngle * 1.4, 0, Math.PI / 2], scale: [0.42, 0.3, 0.42], material: 'tungstenWarm', layer: 'apparatus' },
        { id: 'tf-turb-2', kind: 'cylinder', position: [ex(1.32, 5), cy, 0], rotation: [fanAngle, 0, Math.PI / 2], scale: [0.48, 0.28, 0.48], material: 'brushedCopper', layer: 'apparatus' },
        // Exhaust core nozzle & center plug
        { id: 'tf-nozzle', kind: 'hollowCylinder', position: [ex(1.75, 6), cy, 0], rotation: [0, 0, Math.PI / 2], scale: [0.42, 0.55, 0.42], material: 'darkSteel', geo: { innerRadius: 0.78 }, layer: 'apparatus' },
        { id: 'tf-plug', kind: 'cone', position: [ex(2.05, 6), cy, 0], rotation: [0, 0, -Math.PI / 2], scale: [0.22, 0.58, 0.22], material: 'ironCore', layer: 'apparatus' },
      ];

      // 12 Animated Volumetric 3D Combustor Flame Tongues
      const flameScale = 0.7 + (c.throttlePct / 100) * 0.85;
      for (let fl = 0; fl < 12; fl++) {
        const ang = (fl / 12) * Math.PI * 2 + t * 1.8;
        const flicker = 0.8 + 0.35 * Math.sin(t * 24 + fl * 2.1);
        bodies.push({
          id: `tf-flame-tongue-${fl}`,
          kind: 'cone',
          position: [ex(0.42, 3) + 0.1 * flicker, cy + Math.cos(ang) * 0.31, Math.sin(ang) * 0.31],
          rotation: [0, 0, -Math.PI / 2],
          scale: [0.06 * flameScale, 0.24 * flameScale * flicker, 0.06 * flameScale],
          material: fl % 2 === 0 ? 'glow:positive' : 'glow:lorentz',
          layer: 'fieldVectors',
        });
      }

      // 8 Oscillating Heat-Shimmer (Hitzeflimmern) Waves behind combustor & nozzle
      const shimmerAmp = 0.04 + ((c.tCombK - 1000) / 1000) * 0.08;
      for (let sh = 0; sh < 8; sh++) {
        const u = (t * 2.4 + sh / 8) % 1;
        const xShim = ex(1.85, 6) + u * 3.1;
        const rShim = 0.32 + u * 0.38 + shimmerAmp * Math.sin(t * 32 + sh * 1.9);
        bodies.push({
          id: `tf-shimmer-${sh}`,
          kind: 'torus',
          position: [xShim, cy + shimmerAmp * 0.6 * Math.cos(t * 28 + sh), shimmerAmp * 0.6 * Math.sin(t * 25 + sh)],
          rotation: [0, Math.PI / 2, 0],
          scale: [rShim, rShim, 0.025],
          material: 'translucent:lorentz',
          layer: 'fieldVectors',
        });
      }

      // Configurable Titanium Fan Blades at inlet rotating at N1
      for (let b = 0; b < fanBlades; b++) {
        const a = fanAngle + (b * Math.PI * 2) / fanBlades;
        const rMid = outerR * 0.48;
        bodies.push({
          id: `tf-blade-${b}`,
          kind: 'box',
          position: [ex(-1.25, 0), cy + Math.cos(a) * rMid, Math.sin(a) * rMid],
          rotation: [a, 0.32, 0],
          scale: [0.14, outerR * 0.68, 0.04],
          material: 'darkSteel',
          layer: 'apparatus',
        });
      }

      // Cold bypass streamlines (blue) + chamber intake streamlines + hot core exhaust plume (amber)
      const trails: Trail3D[] = [
        { id: 'tf-chamber-flow-top', points: [[-2.75, cy + outerR + 0.25, 0], [-1.8, cy + outerR * 0.85, 0], [0.1, cy + outerR * 0.82, 0], [2.45, cy + outerR * 0.72, 0]], accent: 'magnetic', layer: 'trajectory' },
        { id: 'tf-chamber-flow-bot', points: [[-2.75, cy - outerR - 0.25, 0], [-1.8, cy - outerR * 0.85, 0], [0.1, cy - outerR * 0.82, 0], [2.45, cy - outerR * 0.72, 0]], accent: 'magnetic', layer: 'trajectory' },
        { id: 'tf-bypass-top', points: [[-2.1, cy + outerR * 0.68, 0], [-1.2, cy + outerR * 0.72, 0], [0.8, cy + outerR * 0.72, 0], [2.4, cy + outerR * 0.55, 0]], accent: 'magnetic', layer: 'trajectory' },
        { id: 'tf-bypass-bot', points: [[-2.1, cy - outerR * 0.68, 0], [-1.2, cy - outerR * 0.72, 0], [0.8, cy - outerR * 0.72, 0], [2.4, cy - outerR * 0.55, 0]], accent: 'magnetic', layer: 'trajectory' },
        { id: 'tf-core-jet', points: [[0.4, cy, 0], [1.8, cy, 0], [3.1, cy, 0]], accent: 'electric', layer: 'trajectory' },
      ];

      // 8 azimuthal 3D bypass & core streamlines + 16 luminous airflow tracers
      const tfSpeed = Math.max(0.8, c.vExitEff / 280);
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const isCore = i % 2 === 0;
        const rIn = isCore ? 0.26 : outerR * 0.72;
        const rOut = isCore ? 0.18 : outerR * 0.56;
        const pts: Vec3[] = [];
        for (let s = 0; s <= 16; s++) {
          const u = s / 16;
          const x = -2.4 + u * 5.4;
          const r = u < 0.25 ? rIn * (1.15 - u * 0.6) : u > 0.7 ? rIn + (rOut - rIn) * ((u - 0.7) / 0.3) : rIn;
          pts.push([x, cy + Math.sin(ang) * r, Math.cos(ang) * r]);
        }
        trails.push({ id: `tf-stream-${i}`, points: pts, accent: isCore ? 'lorentz' : 'electron', layer: 'fieldVectors' });
        for (let k = 0; k < 2; k++) {
          const u = (t * tfSpeed * (isCore ? 0.65 : 0.42) + i * 0.19 + k * 0.5) % 1;
          const x = -2.4 + u * 5.4;
          const r = u < 0.25 ? rIn * (1.15 - u * 0.6) : u > 0.7 ? rIn + (rOut - rIn) * ((u - 0.7) / 0.3) : rIn;
          bodies.push({
            id: `tf-flow-${i}-${k}`,
            kind: 'cylinder',
            position: [x, cy + Math.sin(ang) * r, Math.cos(ang) * r],
            rotation: [0, 0, Math.PI / 2],
            scale: [0.022, 0.26, 0.022],
            material: x < -1.0 ? 'glow:magnetic' : isCore && x > 0.2 ? 'glow:lorentz' : 'glow:electron',
            layer: 'fieldVectors',
          });
        }
      }

      // Fan blade-tip helical swirl vortices inside bypass duct
      for (let v = 0; v < 4; v++) {
        const pts: Vec3[] = [];
        const basePhi = (v / 4) * Math.PI * 2 + fanAngle;
        for (let s = 0; s <= 24; s++) {
          const u = s / 24;
          const x = -1.25 + u * 3.1;
          const r = outerR * (0.82 - u * 0.14);
          const phi = basePhi + u * (3.2 + (c.throttlePct / 100) * 2.4);
          pts.push([x, cy + Math.cos(phi) * r, Math.sin(phi) * r]);
        }
        trails.push({ id: `tf-tip-vortex-${v}`, points: pts, accent: 'magnetic', layer: 'fieldVectors' });
      }

      // Annular combustor recirculation eddies
      for (let e = 0; e < 6; e++) {
        const ang = (e / 6) * Math.PI * 2 + t * 7.5;
        const rEddy = 0.28 + 0.06 * Math.sin(t * 11 + e);
        bodies.push({
          id: `tf-comb-eddy-${e}`,
          kind: 'sphere',
          position: [0.42 + 0.14 * Math.cos(t * 9 + e), cy + Math.cos(ang) * rEddy, Math.sin(ang) * rEddy],
          scale: [0.055, 0.055, 0.055],
          material: 'glow:lorentz',
          layer: 'fieldVectors',
        });
      }

      // Kelvin-Helmholtz exhaust shear-layer vortex rings + helical shear trails
      for (let k = 0; k < 6; k++) {
        const u = (t * tfSpeed * 0.72 + k / 6) % 1;
        const xRing = 1.9 + u * 2.9;
        const rRing = 0.36 + u * 0.34;
        bodies.push({
          id: `tf-kh-ring-${k}`,
          kind: 'torus',
          position: [xRing, cy, 0],
          rotation: [0, Math.PI / 2, 0],
          scale: [rRing, rRing, 0.045],
          material: u < 0.45 ? 'glow:lorentz' : 'translucent:electric',
          layer: 'fieldVectors',
        });
      }
      for (let sh = 0; sh < 4; sh++) {
        const pts: Vec3[] = [];
        const basePhi = (sh / 4) * Math.PI * 2;
        for (let s = 0; s <= 20; s++) {
          const u = s / 20;
          const x = 1.85 + u * 3.0;
          const r = 0.34 + u * 0.36 + 0.07 * Math.sin(u * 14 - t * 10 + sh);
          const phi = basePhi + u * 5.0 - t * 4.5;
          pts.push([x, cy + Math.cos(phi) * r, Math.sin(phi) * r]);
        }
        trails.push({ id: `tf-shear-${sh}`, points: pts, accent: sh % 2 === 0 ? 'lorentz' : 'electron', layer: 'fieldVectors' });
      }

      const bprCurve: Array<[number, number]> = [];
      let maxTsfc = 24;
      for (let b = 0.5; b <= 12; b += 0.5) {
        const val = evalCycle(b, c.throttlePct, c.vInMs).tsfc;
        if (val > maxTsfc) maxTsfc = val;
        bprCurve.push([b, val]);
      }

      return {
        experimentId: 'aero-turbofan',
        time: t,
        bodies,
        vectors: [
          { id: 'vec-tf-thrust', origin: [-1.7, cy, 0], dir: [-1, 0, 0], length: Math.min(1.6, 0.35 + c.thrustKn / 140), accent: 'motion', label: '\\vec{F}_{\\text{Schub}}', layer: 'forceVectors', formula: 'F = \\dot{m}\\,(v_{\\text{a}} - v_{\\text{e}})', magnitudeText: `${c.thrustKn.toFixed(0)} kN` },
          { id: 'vec-tf-jet', origin: [2.2, cy, 0], dir: [1, 0, 0], length: Math.max(0.45, Math.min(1.65, c.vExitEff / 360)), accent: 'electric', label: '\\vec{v}_{\\text{Abgas}}', layer: 'kinematicVectors', magnitudeText: `${c.vExitEff.toFixed(0)} m/s` },
        ],
        trails,
        cameraPresets: [
          { id: 'chamber', label: 'Luftkammer Prüfstand', position: [3.6, 2.4, 5.1], target: [0.1, cy, 0] },
          { id: 'overview', label: 'Turbofan Schnitt 3D', position: [2.8, 2.2, 4.4], target: [0.1, cy, 0] },
          { id: 'core', label: 'Brennkammer & Turbine', position: [1.4, cy + 0.5, 2.1], target: [0.5, cy, 0] },
          { id: 'fan', label: 'Bläser (Fan) Frontal', position: [-3.9, cy + 0.3, 1.1], target: [-1.1, cy, 0] },
        ],
        annotations: [
          { id: 'ann-tf-bpr', position: [-0.8, cy + outerR + 0.15, 0], title: `Nebenstromverhältnis ${c.bypassRatio.toFixed(1).replace('.', ',')}:1`, detail: 'Über 80 % des Schubs moderner Airliner stammt aus dem kalten Bypass-Mantelstrom!' },
          { id: 'ann-tf-comb', position: [0.42, cy + 0.55, 0], title: `Brennkammer (${c.tCombK.toFixed(0)} K)`, detail: 'Isobare Wärmezufuhr im offenen Joule-Kreisprozess.' },
        ],
        coordinateLegend: { xAxis: '+x: Strömungsachse', yAxis: '+y: Radius', zAxis: '+z: Schnitt' },
        view2D: {
          kind: 'expansion2D',
          title: 'Turbofan-Triebwerk: Offener Joule-Kreisprozess (T-s-Diagramm) & Schubbilanz',
          variant: 'turbofanTs',
          turbofanTs: {
            engineType: c.engineType,
            bypassRatio: c.bypassRatio,
            throttlePct: c.throttlePct,
            pressureRatio: c.pressureRatio,
            thrustKn: c.thrustKn,
            tsfc: c.tsfc,
            tCombK: c.tCombK,
            vExitMs: c.vExitEff,
            vInMs: c.vInMs,
            fanAngle,
            activeStage,
            vCoreExit: c.vCoreExit,
            vBypassExit: c.vBypassExit,
            mCore: c.mCore,
            mBypass: c.mBypass,
          },
        },
        statusBadge: {
          label: `Schub F = ${c.thrustKn.toFixed(0)} kN · BPR = ${c.bypassRatio.toFixed(1).replace('.', ',')}:1`,
          detail: `Spezif. Verbrauch TSFC = ${c.tsfc.toFixed(1).replace('.', ',')} g/(kN·s) · T_Brennkammer = ${c.tCombK.toFixed(0)} K`,
          tone: c.bypassRatio >= 6 ? 'ok' : 'neutral',
        },
        plot: {
          title: 'Spezifischer Treibstoffverbrauch TSFC vs. Nebenstromverhältnis',
          xLabel: 'Nebenstromverhältnis (BPR)',
          yLabel: 'TSFC [g / (kN·s)]',
          xMin: 0,
          xMax: 12,
          yMin: 0,
          yMax: Math.ceil(maxTsfc * 1.12),
          cursorX: c.bypassRatio,
          series: [{ id: 'tsfc', label: 'TSFC(BPR)', accent: 'motion', points: bprCurve }],
        },
        readouts: [
          { label: 'Schub F', value: c.thrustKn.toFixed(0), unit: 'kN', accent: 'motion' },
          { label: 'BPR', value: `${c.bypassRatio.toFixed(1).replace('.', ',')}:1`, unit: '', accent: 'magnetic' },
          { label: 'T_Brenn', value: c.tCombK.toFixed(0), unit: 'K', accent: 'lorentz' },
          { label: 'TSFC', value: c.tsfc.toFixed(1).replace('.', ','), unit: 'g/kNs', accent: 'electric' },
        ],
        causalStepIndex: c.bypassRatio >= 6 ? 2 : 1,
        statusText: `BPR ${c.bypassRatio.toFixed(1).replace('.', ',')}:1 · Schub ${c.thrustKn.toFixed(0)} kN · v_eff = ${c.vExitEff.toFixed(0)} m/s`,
        metrics: { thrustKn: c.thrustKn, tsfc: c.tsfc, tCombK: c.tCombK },
      };
    },
    onPointer2D(ev): ParamValues | undefined {
      if (ev.normX >= 0.66) return undefined;
      const stageNorm = Math.max(0, Math.min(0.999, (ev.normX - 0.06) / 0.54));
      activeStage = Math.min(5, Math.max(0, Math.floor(stageNorm * 6)));
      if (!ev.dragging) return undefined;
      if (Math.abs(ev.normY - 0.46) > 0.16 && ev.normY < 0.78) {
        const dist = Math.min(0.32, Math.abs(ev.normY - 0.46));
        const bpr = Math.round((1.0 + ((dist - 0.16) / 0.16) * 11.0) * 10) / 10;
        return { bypassRatio: Math.max(0.5, Math.min(12.0, bpr)) };
      }
      const thr = Math.round(20 + Math.max(0, Math.min(1, (ev.normX - 0.08) / 0.5)) * 80);
      return { throttlePct: Math.max(20, Math.min(100, thr)) };
    },
  };
}
