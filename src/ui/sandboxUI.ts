import {
  defaultValueForPart,
  parseSandboxJson,
  SANDBOX_PRESETS,
  type BreadboardPartKind,
  type BreadboardSlotSpec,
  type CircuitTopology,
  type OpticElementKind,
  type SandboxBenchMode,
  type SourceWaveform,
} from '../physics/sandbox/sandboxTypes';
import type { ExperimentSnapshot } from '../physics/simulations/types';
import { store } from '../state/store';
import { setSafeHtml } from './domSafe';
import { renderRichMath } from './katexHelper';

const PART_OPTIONS: Array<{ value: BreadboardPartKind; label: string }> = [
  { value: 'resistor', label: 'Widerstand R (Ω)' },
  { value: 'capacitor', label: 'Kondensator C (mF)' },
  { value: 'inductor', label: 'Spule L (H)' },
  { value: 'lamp', label: 'Glühlampe (Ω)' },
  { value: 'diode', label: 'Si-Diode (U_F)' },
  { value: 'led', label: 'Leuchtdiode LED (U_F)' },
  { value: 'wire', label: 'Drahtbrücke' },
  { value: 'open', label: 'Leer / Offen' },
];

const NODE_OPTIONS: Array<{ val: number; label: string }> = [
  { val: 0, label: 'K0 (GND −)' },
  { val: 1, label: 'K1 (Quelle +)' },
  { val: 2, label: 'K2 (nach Schalter)' },
  { val: 3, label: 'K3 (nach A / R₁)' },
  { val: 4, label: 'K4 (Last / C)' },
];

export function renderSandboxControls(container: HTMLElement, onReset: () => void): void {
  const s = store.get();
  const sb = s.sandbox;

  let paramHtml = '';
  if (sb.benchMode === 'circuit') {
    const isCustom = sb.circuitTopology === 'custom';
    const isTwoR = sb.circuitTopology === 'seriesR' || sb.circuitTopology === 'parallelR';
    paramHtml = `
      <div class="param-control">
        <div class="param-head"><span>${renderRichMath('Quellenspannung $U_0$')}</span><span class="param-value" data-sb-val="voltageV">${sb.voltageV} V</span></div>
        <input type="range" data-sb-range="voltageV" min="2" max="24" step="1" value="${sb.voltageV}" />
      </div>
      <div class="param-control">
        <div class="param-head"><span>${renderRichMath('Frequenz $f$ (0 = DC)')}</span><span class="param-value" data-sb-val="sourceFreqHz">${sb.sourceFreqHz > 0 ? `${sb.sourceFreqHz.toFixed(1).replace('.', ',')} Hz` : 'DC'}</span></div>
        <input type="range" data-sb-range="sourceFreqHz" min="0" max="3" step="0.2" value="${sb.sourceFreqHz}" />
      </div>
      ${
        sb.sourceFreqHz > 0
          ? `<div class="param-control">
              <div class="param-head"><span>AC-Kurvenform</span></div>
              <select class="lab-select" id="sb-waveform-sel">
                <option value="sine" ${sb.sourceWaveform === 'sine' ? 'selected' : ''}>Sinus (AC)</option>
                <option value="square" ${sb.sourceWaveform === 'square' ? 'selected' : ''}>Rechteck (Takt)</option>
                <option value="triangle" ${sb.sourceWaveform === 'triangle' ? 'selected' : ''}>Dreieck (Rampe)</option>
              </select>
            </div>`
          : ''
      }
      ${
        isCustom
          ? `<div class="param-control">
              <div class="param-head"><span>${renderRichMath('Spulenfeld-Skala $B_0$')}</span><span class="param-value" data-sb-val="bFieldMt">${sb.bFieldMt} mT</span></div>
              <input type="range" data-sb-range="bFieldMt" min="80" max="450" step="10" value="${sb.bFieldMt}" />
            </div>`
          : isTwoR
            ? `<div class="param-control">
                <div class="param-head"><span>${renderRichMath('Widerstand $R_1$')}</span><span class="param-value" data-sb-val="resistanceOhm">${sb.resistanceOhm} Ω</span></div>
                <input type="range" data-sb-range="resistanceOhm" min="10" max="250" step="5" value="${sb.resistanceOhm}" />
              </div>
              <div class="param-control">
                <div class="param-head"><span>${renderRichMath('Widerstand $R_2$')}</span><span class="param-value" data-sb-val="resistance2Ohm">${sb.resistance2Ohm} Ω</span></div>
                <input type="range" data-sb-range="resistance2Ohm" min="10" max="250" step="5" value="${sb.resistance2Ohm}" />
              </div>`
            : `<div class="param-control">
                <div class="param-head"><span>${renderRichMath('Widerstand $R$')}</span><span class="param-value" data-sb-val="resistanceOhm">${sb.resistanceOhm} Ω</span></div>
                <input type="range" data-sb-range="resistanceOhm" min="10" max="250" step="5" value="${sb.resistanceOhm}" />
              </div>
              <div class="param-control">
                <div class="param-head"><span>${renderRichMath('Kondensator $C$')}</span><span class="param-value" data-sb-val="capacitanceMf">${sb.capacitanceMf} mF</span></div>
                <input type="range" data-sb-range="capacitanceMf" min="2" max="30" step="1" value="${sb.capacitanceMf}" />
              </div>
              <div class="param-control">
                <div class="param-head"><span>${renderRichMath('Spule $L$')}</span><span class="param-value" data-sb-val="inductanceH">${sb.inductanceH.toFixed(1)} H</span></div>
                <input type="range" data-sb-range="inductanceH" min="0.2" max="5.0" step="0.2" value="${sb.inductanceH}" />
              </div>`
      }
    `;
  } else if (sb.benchMode === 'optics') {
    paramHtml = `
      <div class="param-control">
        <div class="param-head"><span>${renderRichMath('Laser-Wellenlänge $\\lambda$')}</span><span class="param-value" data-sb-val="laserNm">${sb.laserNm} nm</span></div>
        <input type="range" data-sb-range="laserNm" min="390" max="700" step="5" value="${sb.laserNm}" />
      </div>
      <div class="param-control">
        <div class="param-head"><span>${renderRichMath('Spalt-/Gittermaß $d$')}</span><span class="param-value" data-sb-val="opticSlitUm">${sb.opticSlitUm} µm</span></div>
        <input type="range" data-sb-range="opticSlitUm" min="4" max="30" step="1" value="${sb.opticSlitUm}" />
      </div>
      <div class="param-control">
        <div class="param-head"><span>${renderRichMath('Schirmabstand $L$')}</span><span class="param-value" data-sb-val="screenDistM">${sb.screenDistM.toFixed(1).replace('.', ',')} m</span></div>
        <input type="range" data-sb-range="screenDistM" min="0.6" max="2.4" step="0.1" value="${sb.screenDistM}" />
      </div>
      <div class="param-control">
        <div class="param-head"><span>${renderRichMath('Polfilter-Winkel $\\alpha$')}</span><span class="param-value" data-sb-val="polAngleDeg">${sb.polAngleDeg}°</span></div>
        <input type="range" data-sb-range="polAngleDeg" min="0" max="90" step="5" value="${sb.polAngleDeg}" />
      </div>
    `;
  } else {
    paramHtml = `
      <div class="param-control">
        <div class="param-head"><span>${renderRichMath('Rampenwinkel $\\alpha$')}</span><span class="param-value" data-sb-val="rampDeg">${sb.rampDeg}°</span></div>
        <input type="range" data-sb-range="rampDeg" min="5" max="40" step="1" value="${sb.rampDeg}" />
      </div>
      <div class="param-control">
        <div class="param-head"><span>${renderRichMath('Federkonstante $D$')}</span><span class="param-value" data-sb-val="springD">${sb.springD} N/m</span></div>
        <input type="range" data-sb-range="springD" min="4" max="32" step="2" value="${sb.springD}" />
      </div>
      <div class="param-control">
        <div class="param-head"><span>${renderRichMath('Reibung $\\mu$')}</span><span class="param-value" data-sb-val="frictionMu">${sb.frictionMu.toFixed(2).replace('.', ',')}</span></div>
        <input type="range" data-sb-range="frictionMu" min="0" max="0.25" step="0.01" value="${sb.frictionMu}" />
      </div>
      <div class="param-control">
        <div class="param-head"><span>${renderRichMath('Lichtschranke $x_1$ / $x_2$')}</span><span class="param-value" data-sb-val="gate2X">${sb.gate1X.toFixed(1).replace('.', ',')} / ${sb.gate2X.toFixed(1).replace('.', ',')} m</span></div>
        <input type="range" data-sb-range="gate2X" min="0.6" max="2.6" step="0.1" value="${sb.gate2X}" />
      </div>
    `;
  }

  setSafeHtml(
    container,
    `
    <div class="transport-row">
      <div class="transport-group">
        <button class="icon-btn primary" id="sb-play">${s.playing ? 'Pause' : 'Start'}</button>
        <button class="icon-btn" id="sb-reset">Reset</button>
        ${sb.benchMode === 'circuit' ? `<button class="icon-btn ${sb.switchClosed ? 'primary' : ''}" id="sb-switch">Schalter: ${sb.switchClosed ? 'ZU' : 'AUF'}</button>` : ''}
        ${sb.benchMode === 'circuit' ? `<button class="icon-btn ${s.stageView === '2d' ? 'active-subtle' : ''}" id="sb-toggle-schematic">${s.stageView === '2d' ? '3D-Steckbrett' : '2D-Schaltplan (DIN)'}</button>` : ''}
      </div>
      <div class="transport-group">
        <button class="chip ${sb.benchMode === 'circuit' ? 'active' : ''}" data-sb-bench="circuit">Steckbrett</button>
        <button class="chip ${sb.benchMode === 'optics' ? 'active' : ''}" data-sb-bench="optics">Optische Bank</button>
        <button class="chip ${sb.benchMode === 'mechanics' ? 'active' : ''}" data-sb-bench="mechanics">Mechanik</button>
      </div>
    </div>
    <div class="param-grid">${paramHtml}</div>
  `
  );

  container.querySelector('#sb-play')?.addEventListener('click', () => {
    store.update({ playing: !store.get().playing });
  });
  container.querySelector('#sb-reset')?.addEventListener('click', onReset);
  container.querySelector('#sb-switch')?.addEventListener('click', () => {
    store.updateSandbox({ switchClosed: !store.get().sandbox.switchClosed });
  });
  container.querySelector('#sb-toggle-schematic')?.addEventListener('click', () => {
    store.update({ stageView: store.get().stageView === '2d' ? '3d' : '2d' });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-sb-bench]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextBench = btn.dataset.sbBench as SandboxBenchMode;
      store.updateSandbox({ benchMode: nextBench });
      if (nextBench !== 'circuit' && store.get().stageView === '2d') {
        store.update({ stageView: '3d' });
      }
      onReset();
    });
  });
  container.querySelectorAll<HTMLInputElement>('[data-sb-range]').forEach((inp) => {
    const key = inp.dataset.sbRange as keyof typeof sb;
    inp.addEventListener('input', () => {
      const val = Number(inp.value);
      store.updateSandbox({ [key]: val });
      const el = container.querySelector(`[data-sb-val="${key}"]`);
      if (el) {
        el.textContent =
          key === 'sourceFreqHz'
            ? val > 0
              ? `${val.toFixed(1).replace('.', ',')} Hz`
              : 'DC'
            : `${val}`;
      }
    });
  });

  container.querySelector<HTMLSelectElement>('#sb-waveform-sel')?.addEventListener('change', (e) => {
    store.updateSandbox({ sourceWaveform: (e.target as HTMLSelectElement).value as SourceWaveform });
  });
}

function renderSlotRow(slot: BreadboardSlotSpec, title: string, key: string): string {
  const needsValue = slot.kind !== 'wire' && slot.kind !== 'open';
  const isSemi = slot.kind === 'diode' || slot.kind === 'led';
  const unit = slot.kind === 'capacitor' ? 'mF' : slot.kind === 'inductor' ? 'H' : isSemi ? 'V' : 'Ω';
  const min = slot.kind === 'inductor' ? 0.2 : slot.kind === 'capacitor' ? 2 : slot.kind === 'diode' ? 0.4 : slot.kind === 'led' ? 1.6 : 10;
  const max = slot.kind === 'inductor' ? 5 : slot.kind === 'capacitor' ? 40 : slot.kind === 'diode' ? 1.0 : slot.kind === 'led' ? 3.4 : 300;
  const step = slot.kind === 'inductor' ? 0.2 : slot.kind === 'capacitor' ? 1 : isSemi ? 0.1 : 5;
  const fmtVal = slot.kind === 'inductor' || isSemi ? slot.value.toFixed(1).replace('.', ',') : String(Math.round(slot.value));

  return `
    <div class="slot-editor-row">
      <div class="slot-editor-top">
        <span class="mono" style="font-size:11px;font-weight:600;color:var(--text-primary);">${title}</span>
        <select class="lab-select" data-slot-kind="${key}" style="padding:2px 6px;font-size:11px;">
          ${PART_OPTIONS.map(
            (o) => `<option value="${o.value}" ${slot.kind === o.value ? 'selected' : ''}>${o.label}</option>`
          ).join('')}
        </select>
      </div>
      ${
        needsValue
          ? `<div style="display:flex;align-items:center;gap:8px;margin-top:4px;">
              <input type="range" data-slot-val="${key}" min="${min}" max="${max}" step="${step}" value="${slot.value}" />
              <span class="mono" style="font-size:11px;min-width:48px;text-align:right;" data-slot-disp="${key}">${fmtVal} ${unit}</span>
            </div>`
          : ''
      }
    </div>
  `;
}

export function renderSandboxRightPanel(
  tabBar: HTMLElement,
  body: HTMLElement,
  onReset: () => void,
  snap?: ExperimentSnapshot
): void {
  const s = store.get();
  const sb = s.sandbox;
  const m = snap?.metrics ?? {};

  setSafeHtml(
    tabBar,
    `
    <button class="tab-btn ${s.rightTab !== 'controls' ? 'active' : ''}" data-sb-rtab="understand">Baukasten</button>
    <button class="tab-btn ${s.rightTab === 'controls' ? 'active' : ''}" data-sb-rtab="controls">Steuerung &amp; Graph</button>
  `
  );

  tabBar.querySelectorAll<HTMLButtonElement>('[data-sb-rtab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.update({ rightTab: btn.dataset.sbRtab as 'understand' | 'controls' });
    });
  });

  if (s.rightTab === 'controls') {
    return;
  }

  const quickBenchBar = `
    <div class="sb-quick-strip">
      <div class="transport-group">
        <button class="chip ${sb.benchMode === 'circuit' ? 'active' : ''}" data-sb-bench-quick="circuit">Steckbrett</button>
        <button class="chip ${sb.benchMode === 'optics' ? 'active' : ''}" data-sb-bench-quick="optics">Optik</button>
        <button class="chip ${sb.benchMode === 'mechanics' ? 'active' : ''}" data-sb-bench-quick="mechanics">Mechanik</button>
      </div>
      ${
        sb.benchMode === 'circuit'
          ? `<div class="transport-group">
              <button class="icon-btn ${sb.switchClosed ? 'primary' : ''}" id="sb-quick-switch">Schalter: ${sb.switchClosed ? 'ZU' : 'AUF'}</button>
              <button class="icon-btn ${s.stageView === '2d' ? 'active-subtle' : ''}" id="sb-quick-2d">${s.stageView === '2d' ? '3D' : '2D-DIN'}</button>
            </div>`
          : ''
      }
    </div>
  `;

  const meterRackHtml =
    sb.benchMode === 'circuit'
      ? `<div class="card">
          <div class="card-label">Messgeräte</div>
          <div class="meter-rack" id="sb-meter-rack">
            <div class="meter-unit">
              <div class="meter-unit-head"><span>Freies Voltmeter (2-Knoten)</span><span style="color:var(--accent-electric);">V</span></div>
              <div class="meter-unit-readout" data-meter="volt"><span>${(m.uProbeNow ?? m.uCapNow ?? 0).toFixed(2).replace('.', ',')}</span><span class="telemetry-unit">V</span></div>
              <div style="display:flex;gap:4px;margin-top:4px;">
                <select class="lab-select" id="sb-vnode-a" aria-label="Messspitze Plus" style="padding:1px 4px;font-size:10px;flex:1;">
                  ${NODE_OPTIONS.map((n) => `<option value="${n.val}" ${sb.voltNodeA === n.val ? 'selected' : ''}>+ ${n.label}</option>`).join('')}
                </select>
                <select class="lab-select" id="sb-vnode-b" aria-label="Messspitze Minus" style="padding:1px 4px;font-size:10px;flex:1;">
                  ${NODE_OPTIONS.map((n) => `<option value="${n.val}" ${sb.voltNodeB === n.val ? 'selected' : ''}>− ${n.label}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="meter-unit">
              <div class="meter-unit-head"><span>Amperemeter (Reihe)</span><span style="color:var(--accent-motion);">A</span></div>
              <div class="meter-unit-readout" data-meter="amp"><span>${((m.iLoopNow ?? 0) * 1000).toFixed(1).replace('.', ',')}</span><span class="telemetry-unit">mA</span></div>
              <div class="meter-unit-sub">${renderRichMath('Gesamtstrom $I_{\\text{ges}}$')}</div>
            </div>
            <div class="meter-unit">
              <div class="meter-unit-head"><span>${renderRichMath(sb.circuitTopology === 'parallelR' || sb.circuitTopology === 'custom' ? 'Zweigstrom $I_1 / I_2$' : 'Voltmeter $R_1$')}</span><span style="color:var(--accent-forceEl);">M2</span></div>
              <div class="meter-unit-readout" data-meter="aux1"><span>${
                sb.circuitTopology === 'parallelR' || sb.circuitTopology === 'custom'
                  ? `${((m.iBranch1Now ?? 0) * 1000).toFixed(0)}/${((m.iBranch2Now ?? 0) * 1000).toFixed(0)}`
                  : (m.uR1Now ?? 0).toFixed(2).replace('.', ',')
              }</span><span class="telemetry-unit">${sb.circuitTopology === 'parallelR' || sb.circuitTopology === 'custom' ? 'mA' : 'V'}</span></div>
              <div class="meter-unit-sub">${renderRichMath(sb.circuitTopology === 'parallelR' || sb.circuitTopology === 'custom' ? 'Knotenregel: $I_1 + I_2 = I_{\\text{ges}}$' : 'Maschenregel: $U_1 + U_2 = U_0$')}</div>
            </div>
            <div class="meter-unit">
              <div class="meter-unit-head"><span>Hall-Teslameter</span><span style="color:var(--accent-magnetic);">B</span></div>
              <div class="meter-unit-readout" data-meter="hall"><span>${(m.bCoilMt ?? 0).toFixed(0)}</span><span class="telemetry-unit">mT</span></div>
              <div class="meter-unit-sub">${renderRichMath(sb.includeHallProbe ? `$U_{\\text{H}} = ${(m.hallUv ?? 0).toFixed(2).replace('.', ',')}\\,\\text{mV}$` : 'Sonde inaktiv')}</div>
            </div>
          </div>
        </div>`
      : '';

  setSafeHtml(
    body,
    `
    ${quickBenchBar}
    ${meterRackHtml}

    ${
      sb.benchMode === 'circuit'
        ? `<div class="card">
            <div class="card-label">Topologie &amp; Steckbrett-Baukasten</div>
            <div class="domain-chips" style="margin-bottom:8px;">
              <button class="chip ${sb.circuitTopology === 'custom' ? 'active' : ''}" data-sb-topo="custom">Freier Baukasten</button>
              <button class="chip ${sb.circuitTopology === 'rlc' ? 'active' : ''}" data-sb-topo="rlc">RLC / Kombi</button>
              <button class="chip ${sb.circuitTopology === 'seriesR' ? 'active' : ''}" data-sb-topo="seriesR">Reihe</button>
              <button class="chip ${sb.circuitTopology === 'parallelR' ? 'active' : ''}" data-sb-topo="parallelR">Parallel</button>
            </div>
            ${
              sb.circuitTopology === 'custom'
                ? `<div class="slot-editor-list">
                    ${renderSlotRow(sb.slots[0], 'Steckplatz A (Vorne)', 'slot0')}
                    ${renderSlotRow(sb.slots[1], 'Steckplatz B (Rechts)', 'slot1')}
                    ${renderSlotRow(sb.slots[2], 'Steckplatz C (Last)', 'slot2')}
                    ${renderSlotRow(sb.parallelSlot, 'Parallelzweig D ∥ C', 'parallel')}
                  </div>
                  <div style="margin-top:8px;display:flex;flex-direction:column;gap:4px;">
                    <label class="toggle-label">
                      <input type="checkbox" data-sb-chk="includeMillikan" ${sb.includeMillikan ? 'checked' : ''} />
                      <span>${renderRichMath('Millikan-Öltröpfchen im Kondensator $C$')}</span>
                    </label>
                    <label class="toggle-label">
                      <input type="checkbox" data-sb-chk="includeHallProbe" ${sb.includeHallProbe ? 'checked' : ''} />
                      <span>${renderRichMath('Hall-Sonde an der Spule $L$')}</span>
                    </label>
                  </div>`
                : sb.circuitTopology === 'rlc'
                  ? `<label class="toggle-label">
                      <input type="checkbox" data-sb-chk="includeCapacitor" ${sb.includeCapacitor ? 'checked' : ''} />
                      <span>${renderRichMath('Plattenkondensator $C$')}</span>
                    </label>
                    <label class="toggle-label">
                      <input type="checkbox" data-sb-chk="includeInductor" ${sb.includeInductor ? 'checked' : ''} />
                      <span>${renderRichMath('Induktionsspule $L$ (Selbstinduktion & $B$-Feld)')}</span>
                    </label>
                    <label class="toggle-label">
                      <input type="checkbox" data-sb-chk="includeMillikan" ${sb.includeMillikan ? 'checked' : ''} />
                      <span>${renderRichMath('Millikan-Öltröpfchen im Kondensator')}</span>
                    </label>
                    <label class="toggle-label">
                      <input type="checkbox" data-sb-chk="includeHallProbe" ${sb.includeHallProbe ? 'checked' : ''} />
                      <span>${renderRichMath('Hall-Sonde vor der Spule')}</span>
                    </label>`
                  : `<div class="insight-box" style="font-size:11.5px;">
                      ${renderRichMath(
                        sb.circuitTopology === 'seriesR'
                          ? 'Reihenschaltung: $I_{\\text{ges}} = I_1 = I_2$, $U_{\\text{ges}} = U_1 + U_2$, $R_{\\text{ges}} = R_1 + R_2$.'
                          : 'Parallelschaltung: $U_{\\text{ges}} = U_1 = U_2$, $I_{\\text{ges}} = I_1 + I_2$, $\\frac{1}{R_{\\text{ges}}} = \\frac{1}{R_1} + \\frac{1}{R_2}$.'
                      )}
                    </div>`
            }
          </div>`
        : sb.benchMode === 'optics'
          ? `<div class="card">
              <div class="card-label">Optische Bank bestücken</div>
              <div class="domain-chips" style="margin-bottom:6px;">
                <button class="chip ${sb.opticElement === 'single' ? 'active' : ''}" data-sb-opt="single">Einzelspalt</button>
                <button class="chip ${sb.opticElement === 'double' ? 'active' : ''}" data-sb-opt="double">Doppelspalt</button>
                <button class="chip ${sb.opticElement === 'grating' ? 'active' : ''}" data-sb-opt="grating">Gitter</button>
                <button class="chip ${sb.opticElement === 'none' ? 'active' : ''}" data-sb-opt="none">Kein Spalt</button>
              </div>
              <label class="toggle-label">
                <input type="checkbox" data-sb-chk="hasAperture" ${sb.hasAperture ? 'checked' : ''} />
                <span>Irisblende im Strahlengang</span>
              </label>
              <label class="toggle-label">
                <input type="checkbox" data-sb-chk="hasPolFilter" ${sb.hasPolFilter ? 'checked' : ''} />
                <span>Polarisationsfilter (Gesetz von Malus)</span>
              </label>
            </div>`
          : `<div class="card">
              <div class="card-label">Mechanik-Schiene aufbauen</div>
              <label class="toggle-label">
                <input type="checkbox" data-sb-chk="hasRamp" ${sb.hasRamp ? 'checked' : ''} />
                <span>Startrampe aktiv</span>
              </label>
              <label class="toggle-label">
                <input type="checkbox" data-sb-chk="hasSpring" ${sb.hasSpring ? 'checked' : ''} />
                <span>Pufferfeder am Bahnende</span>
              </label>
              <p style="color:var(--text-secondary);font-size:12px;margin-top:4px;">
                ${renderRichMath('Energiebilanz: $E_{\\text{pot}} + E_{\\text{kin}} + E_{\\text{Spann}}$ und Lichtschranken-Messung $\\bar{v} = \\frac{x_2 - x_1}{\\Delta t}$.')}
              </p>
            </div>`
    }

    <div class="card">
      <div class="card-label">Schaltung speichern &amp; laden (JSON)</div>
      <div class="measure-actions-row">
        <button class="icon-btn" id="sb-json-export">JSON Export</button>
        <label class="icon-btn measure-import-lbl">
          JSON Import
          <input type="file" id="sb-json-import" accept=".json" style="display:none;" />
        </label>
      </div>
    </div>

    <div class="card">
      <div class="card-label">Vorlagen</div>
      <div style="display:flex;flex-direction:column;gap:4px;">
        ${SANDBOX_PRESETS.map(
          (p) => `<button class="exp-item ${sb.circuitPreset === p.id ? 'active' : ''}" data-sb-preset="${p.id}">
            <div class="exp-item-top"><span>${renderRichMath(p.label)}</span><span class="domain-exp-meta">${p.category}</span></div>
          </button>`
        ).join('')}
      </div>
    </div>
  `
  );

  body.querySelectorAll<HTMLSelectElement>('[data-slot-kind]').forEach((sel) => {
    sel.addEventListener('change', () => {
      const key = sel.dataset.slotKind!;
      const kind = sel.value as BreadboardPartKind;
      const cur = store.get().sandbox;
      if (key === 'parallel') {
        store.updateSandbox({
          circuitTopology: 'custom',
          parallelSlot: { id: 'D', kind, value: defaultValueForPart(kind) },
        });
      } else {
        const idx = Number(key.replace('slot', ''));
        const nextSlots = cur.slots.map((sl, i) =>
          i === idx ? { ...sl, kind, value: defaultValueForPart(kind) } : sl
        ) as [BreadboardSlotSpec, BreadboardSlotSpec, BreadboardSlotSpec];
        store.updateSandbox({ circuitTopology: 'custom', slots: nextSlots });
      }
      onReset();
    });
  });

  body.querySelectorAll<HTMLInputElement>('[data-slot-val]').forEach((inp) => {
    inp.addEventListener('input', () => {
      const key = inp.dataset.slotVal!;
      const val = Number(inp.value);
      const cur = store.get().sandbox;
      const disp = body.querySelector(`[data-slot-disp="${key}"]`);
      if (key === 'parallel') {
        const sl = { ...cur.parallelSlot, value: val };
        if (disp) {
          const isSemi = sl.kind === 'diode' || sl.kind === 'led';
          const u = sl.kind === 'capacitor' ? 'mF' : sl.kind === 'inductor' ? 'H' : isSemi ? 'V' : 'Ω';
          disp.textContent = `${sl.kind === 'inductor' || isSemi ? val.toFixed(1).replace('.', ',') : Math.round(val)} ${u}`;
        }
        store.updateSandbox({ parallelSlot: sl });
      } else {
        const idx = Number(key.replace('slot', ''));
        const nextSlots = cur.slots.map((sl, i) => (i === idx ? { ...sl, value: val } : sl)) as [
          BreadboardSlotSpec,
          BreadboardSlotSpec,
          BreadboardSlotSpec,
        ];
        const target = nextSlots[idx];
        if (disp && target) {
          const isSemi = target.kind === 'diode' || target.kind === 'led';
          const u = target.kind === 'capacitor' ? 'mF' : target.kind === 'inductor' ? 'H' : isSemi ? 'V' : 'Ω';
          disp.textContent = `${target.kind === 'inductor' || isSemi ? val.toFixed(1).replace('.', ',') : Math.round(val)} ${u}`;
        }
        store.updateSandbox({ slots: nextSlots });
      }
    });
  });

  body.querySelectorAll<HTMLButtonElement>('[data-sb-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.updateSandbox({ opticElement: btn.dataset.sbOpt as OpticElementKind });
    });
  });

  body.querySelectorAll<HTMLButtonElement>('[data-sb-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = SANDBOX_PRESETS.find((x) => x.id === btn.dataset.sbPreset);
      if (preset) {
        store.updateSandbox({ ...preset.patch, circuitPreset: preset.id });
        onReset();
      }
    });
  });

  body.querySelectorAll<HTMLButtonElement>('[data-sb-topo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.updateSandbox({ circuitTopology: btn.dataset.sbTopo as CircuitTopology });
      onReset();
    });
  });

  body.querySelectorAll<HTMLButtonElement>('[data-sb-bench-quick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.updateSandbox({ benchMode: btn.dataset.sbBenchQuick as SandboxBenchMode });
      onReset();
    });
  });

  body.querySelector('#sb-quick-switch')?.addEventListener('click', () => {
    store.updateSandbox({ switchClosed: !store.get().sandbox.switchClosed });
  });

  body.querySelector('#sb-quick-2d')?.addEventListener('click', () => {
    store.update({ stageView: store.get().stageView === '2d' ? '3d' : '2d' });
  });

  body.querySelector<HTMLSelectElement>('#sb-vnode-a')?.addEventListener('change', (e) => {
    store.updateSandbox({ voltNodeA: Number((e.target as HTMLSelectElement).value) || 0 });
  });
  body.querySelector<HTMLSelectElement>('#sb-vnode-b')?.addEventListener('change', (e) => {
    store.updateSandbox({ voltNodeB: Number((e.target as HTMLSelectElement).value) || 0 });
  });

  body.querySelector('#sb-json-export')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(store.get().sandbox, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `physik-lab-werkbank-${store.get().sandbox.circuitTopology}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  body.querySelector<HTMLInputElement>('#sb-json-import')?.addEventListener('change', (ev) => {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseSandboxJson(String(reader.result ?? ''));
      if (parsed) {
        store.updateSandbox(parsed);
        onReset();
      }
    };
    reader.readAsText(file);
  });

  body.querySelectorAll<HTMLInputElement>('[data-sb-chk]').forEach((chk) => {
    const key = chk.dataset.sbChk as keyof typeof sb;
    chk.addEventListener('change', () => {
      store.updateSandbox({ [key]: chk.checked });
    });
  });
}

export function updateLiveSandboxMeters(body: HTMLElement, snap: ExperimentSnapshot): void {
  const rack = body.querySelector('#sb-meter-rack');
  if (!rack) return;
  const sb = store.get().sandbox;
  const m = snap.metrics;
  const vEl = rack.querySelector('[data-meter="volt"] span:first-child');
  const aEl = rack.querySelector('[data-meter="amp"] span:first-child');
  const aux1El = rack.querySelector('[data-meter="aux1"] span:first-child');
  const hEl = rack.querySelector('[data-meter="hall"] span:first-child');

  if (vEl) vEl.textContent = (m.uProbeNow ?? m.uCapNow ?? 0).toFixed(2).replace('.', ',');
  if (aEl) aEl.textContent = ((m.iLoopNow ?? 0) * 1000).toFixed(1).replace('.', ',');
  if (aux1El) {
    aux1El.textContent =
      sb.circuitTopology === 'parallelR' || sb.circuitTopology === 'custom'
        ? `${((m.iBranch1Now ?? 0) * 1000).toFixed(0)}/${((m.iBranch2Now ?? 0) * 1000).toFixed(0)}`
        : (m.uR1Now ?? 0).toFixed(2).replace('.', ',');
  }
  if (hEl) hEl.textContent = (m.bCoilMt ?? 0).toFixed(0);
}
