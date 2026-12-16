import { ACCENTS, getAccentHex } from '../design/tokens';
import { NATURAL_CONSTANTS } from '../physics/constants';
import { DOMAINS, EXPERIMENT_BY_ID, EXPERIMENTS } from '../physics/curriculum/catalog';
import { cleanTopicGroupLabel, isAbiturRelevant, isApplication, isCapstone, type DomainId } from '../physics/curriculum/catalogTypes';
import { getConnectorsForExperiment } from '../physics/curriculum/connectors';
import { getDidacticJourney } from '../physics/curriculum/teachCurriculum';
import { hasMysteryChallenge, MYSTERY_CHALLENGES } from '../physics/mysteryChallenges';
import {
  collectDerivedUnitsForExperiment,
  convertReadoutUnitSystem,
  formatUnitLatex,
  getDerivedUnitBreakdown,
  parseSiNumberInput,
} from '../physics/siUnits';
import type { ExperimentSnapshot } from '../physics/simulations/types';
import { store, type CutawayMode, type DetailLevel, type RightTab } from '../state/store';
import { escapeAttr, setSafeHtml } from './domSafe';
import { katexToHtml, renderRichMath } from './katexHelper';
import { renderMeasurementLabPanel } from './measurementLabUI';
import { ligoChirpAudio } from './webAudioSynth';
import type { ParamDef, ParamValues } from '../physics/simulations/types';

export function isParamVisible(p: ParamDef, params: ParamValues): boolean {
  if (!p.visibleWhen) return true;
  for (const [k, allowed] of Object.entries(p.visibleWhen)) {
    const cur = params[k];
    if (Array.isArray(allowed)) {
      if (!allowed.includes(cur as string | boolean)) return false;
    } else if (cur !== allowed) {
      return false;
    }
  }
  return true;
}

const PROMINENT_MODE_KEYS = new Set([
  'viewMode',
  'setupMode',
  'transitionMode',
  'pendulumKind',
  'waveMode',
  'opticMode',
  'spinModel',
  'circuitType',
  'frame',
  'refFrame',
  'polMode',
  'setup',
  'topology',
  'preset',
  'flightMode',
  'driveMode',
  'process',
  'lensKind',
  'target',
  'aircraft',
  'surface',
  'mode',
  'reaction',
  'eventKind',
  'wingType',
  'plant',
  'substance',
  'filterMode',
  'particle',
  'shape',
  'body',
  'element',
  'appMode',
  'evModel',
  'driveAction',
  'scenario',
  'modality',
  'waveType',
  'planet',
  'material',
  'motorType',
]);

/**
 * Renders a prominent top-of-stage segmented mode switcher for experiments with multiple apparatus/view variants
 * so students and teachers never miss modes buried inside the right sidebar.
 */
/** Formats badges, stage pills & readouts with full KaTeX physics notation & compound SI fractions! */
function formatBadgeHtml(raw: string): string {
  return renderRichMath(raw);
}

export function renderStageModeBar(
  container: HTMLElement,
  onAfterChange: () => void
): void {
  const s = store.get();
  if (s.mode === 'sandbox') {
    container.classList.add('hidden');
    return;
  }
  const spec = EXPERIMENT_BY_ID[s.experimentId];
  const modeParam = spec?.params.find(
    (p) => p.kind === 'select' && PROMINENT_MODE_KEYS.has(p.key) && (p.options?.length ?? 0) >= 2 && (p.options?.length ?? 0) <= 5
  );
  const capstone = spec ? isCapstone(spec) : false;
  if (!modeParam?.options && !capstone) {
    container.classList.add('hidden');
    return;
  }
  container.classList.remove('hidden');
  const params = store.getCurrentParams();
  const curVal = modeParam ? String(params[modeParam.key] ?? modeParam.defaultValue) : '';
  const linkedPills =
    capstone && spec?.linkedDomains?.length
      ? `<span class="capstone-domain-pills">${spec.linkedDomains
          .map((did) => `<span class="capstone-domain-chip">${escapeAttr(DOMAINS.find((d) => d.id === did)?.code ?? did)}</span>`)
          .join('')}</span>`
      : '';
  const capstoneJump = capstone
    ? `<button class="stage-mode-btn" data-capstone-mindmap="${escapeAttr(spec!.id)}" title="Verknüpfte Fachbereiche in der Mindmap zeigen">Knoten-Pfad</button>`
    : '';

  setSafeHtml(
    container,
    `
    ${
      modeParam?.options
        ? `<span class="stage-mode-label">${renderRichMath(modeParam.label)}</span>
    <div class="stage-mode-pills">
      ${modeParam.options
        .map(
          (o) =>
            `<button class="stage-mode-btn ${curVal === o.value ? 'active' : ''}" data-stage-mode-val="${escapeAttr(o.value)}">${formatBadgeHtml(o.label)}</button>`
        )
        .join('')}
    </div>`
        : `<span class="stage-mode-label">Komplettsimulation</span>`
    }
    ${linkedPills}
    ${capstoneJump}
  `
  );

  container.querySelectorAll<HTMLButtonElement>('[data-stage-mode-val]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!modeParam) return;
      const nextVal = btn.dataset.stageModeVal ?? '';
      if (nextVal && nextVal !== curVal) {
        store.setParam(modeParam.key, nextVal);
        onAfterChange();
      }
    });
  });

  container.querySelector<HTMLButtonElement>('[data-capstone-mindmap]')?.addEventListener('click', () => {
    if (!spec) return;
    store.update({ mode: 'mindmap', mindmapSelectedId: spec.id, mindmapPathway: 'all' });
  });
}

let lastBadgeSig = '';
let lastValidationMsg = '';

/** Renders the live proof/state status pill (top-left of stage) & physical input validation alert banner. */
export function renderStageStatusHud(
  badgeEl: HTMLElement,
  validationEl: HTMLElement,
  snap: ExperimentSnapshot
): void {
  const b = snap.statusBadge;
  const sig = b ? `${b.tone}|${b.label}|${b.detail ?? ''}` : '';
  if (sig !== lastBadgeSig) {
    lastBadgeSig = sig;
    if (!b) {
      badgeEl.classList.add('hidden');
    } else {
      badgeEl.className = `stage-status-badge tone-${b.tone}`;
      setSafeHtml(
        badgeEl,
        `<span class="status-badge-dot"></span><span class="status-badge-main">${formatBadgeHtml(b.label)}</span>${b.detail ? `<span class="status-badge-detail">${formatBadgeHtml(b.detail)}</span>` : ''}`
      );
    }
  }

  const vMsg = snap.validationError ?? '';
  if (vMsg !== lastValidationMsg) {
    lastValidationMsg = vMsg;
    validationEl.classList.toggle('hidden', !vMsg);
    if (vMsg) {
      setSafeHtml(validationEl, `<strong>Hinweis:</strong> ${renderRichMath(vMsg)}`);
    }
  }
}

export function renderSidebar(container: HTMLElement, searchTerm: string, onSearch: (q: string) => void): void {
  const s = store.get();
  const q = searchTerm.trim().toLowerCase();

  let html = `<div class="sidebar-head">
    <input id="sidebar-search" class="search-input" type="search" placeholder="Suchen" value="${escapeAttr(searchTerm)}" />
    <div class="domain-chips">
      <button class="chip ${s.domainFilter === 'all' ? 'active' : ''}" data-domain="all">Alle</button>
      ${DOMAINS.map(
        (d) =>
          `<button class="chip ${s.domainFilter === d.id ? 'active' : ''}" data-domain="${d.id}">${d.code}</button>`
      ).join('')}
    </div>
  </div>
  <div class="sidebar-list">`;

  for (const dom of DOMAINS) {
    if (s.domainFilter !== 'all' && s.domainFilter !== dom.id) continue;
    const list = EXPERIMENTS.filter(
      (e) =>
        e.domain === dom.id &&
        (!q ||
          e.title.toLowerCase().includes(q) ||
          e.shortTitle.toLowerCase().includes(q) ||
          e.topicGroup.toLowerCase().includes(q) ||
          (e.id === 'em-braun' && q.includes('braun')) ||
          e.experimentsList.some((x) => x.toLowerCase().includes(q)))
    );
    if (list.length === 0) continue;

    html += `<div>
      <div class="domain-group-header">${dom.title}</div>
      ${list
        .map((e) => {
          const active = e.id === s.experimentId ? 'active' : '';
          const done = s.completedTeachIds.includes(e.id);
          return `<button class="exp-item ${active}" data-exp-id="${e.id}">
            <div class="exp-item-top">
              <span>${e.shortTitle}</span>
              ${done ? '<span class="done-dot" title="Im Lehrmodus abgeschlossen"></span>' : ''}
            </div>
            <div class="exp-item-sub">${e.topicGroup}</div>
          </button>`;
        })
        .join('')}
    </div>`;
  }

  html += '</div>';
  setSafeHtml(container, html);

  const input = container.querySelector('#sidebar-search') as HTMLInputElement | null;
  if (input) {
    input.addEventListener('input', () => onSearch(input.value));
  }

  container.querySelectorAll<HTMLButtonElement>('[data-domain]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.update({ domainFilter: btn.dataset.domain as DomainId | 'all' });
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-exp-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.expId;
      if (id) store.selectExperiment(id);
    });
  });
}

export function renderLayerDrawer(container: HTMLElement, snap?: ExperimentSnapshot): void {
  const s = store.get();
  const ly = s.layers;

  const detailOpts: Array<{ id: DetailLevel; label: string }> = [
    { id: 'compact', label: 'Kompakt' },
    { id: 'standard', label: 'Unterricht' },
    { id: 'maximal', label: 'Maximal' },
  ];

  // Inspect actual snapshot layers so every experiment displays ONLY relevant controls!
  const bodies = snap?.bodies ?? [];
  const vectors = snap?.vectors ?? [];
  const trails = snap?.trails ?? [];
  const annotations = snap?.annotations ?? [];

  const isGlassMat = (m: string) =>
    m === 'labGlass' || m === 'labGlassRim' || m === 'dielectricGlass' || m.startsWith('translucent:');
  const housingBodies = bodies.filter(
    (b) => b.layer === 'housing' || isGlassMat(b.material) || Boolean(b.autoFade)
  );
  const hasHousing = !snap || housingBodies.length > 0;
  const hasGlassShell = housingBodies.some((b) => b.material === 'labGlass' || b.material === 'labGlassRim');
  const hasOpaqueHousing = !hasGlassShell && housingBodies.some((b) => !isGlassMat(b.material));

  // Glass vacuum tubes (Elektronenablenkröhre, Fadenstrahlrohr, Millikan, Photozelle, etc.)
  // NEVER show nonsensical "Voll" — they show "Auto | Glas | Sehr klar | Aus"!
  const cutawayOpts: Array<{ id: CutawayMode; label: string }> = hasOpaqueHousing
    ? [
        { id: 'auto', label: 'Auto' },
        { id: 'solid', label: 'Voll' },
        { id: 'transparent', label: 'Schnitt' },
        { id: 'hidden', label: 'Aus' },
      ]
    : [
        { id: 'auto', label: 'Auto' },
        { id: 'solid', label: 'Glas' },
        { id: 'transparent', label: 'Sehr klar' },
        { id: 'hidden', label: 'Aus' },
      ];

  const inferVecLayer = (v: ExperimentSnapshot['vectors'][number]) => {
    if (v.layer) return v.layer;
    if (v.accent === 'electric' || v.accent === 'magnetic') return 'fieldVectors';
    if (v.accent === 'motion') return 'kinematicVectors';
    return 'forceVectors';
  };

  const uniqueTex = (list: Array<string | undefined>, max = 3): string => {
    const out: string[] = [];
    for (const raw of list) {
      if (!raw) continue;
      if (!out.includes(raw)) out.push(raw);
      if (out.length >= max) break;
    }
    return out.length > 0 ? ` ($${out.join(',\\, ')}$)` : '';
  };

  const forceVecs = vectors.filter((v) => inferVecLayer(v) === 'forceVectors');
  const fieldVecs = vectors.filter((v) => inferVecLayer(v) === 'fieldVectors');
  const kinVecs = vectors.filter((v) => inferVecLayer(v) === 'kinematicVectors');
  const hasTrails = !snap || trails.length > 0;
  const hasMicro = !snap || bodies.some((b) => b.layer === 'micro');
  const hasMeasuring =
    !snap ||
    bodies.some((b) => b.layer === 'measuring') ||
    trails.some((tr) => tr.layer === 'measuring');
  const hasVectorLabels = !snap || vectors.some((v) => Boolean(v.label));
  const hasAnnotations = !snap || annotations.length > 0;

  const toggles: Array<{
    key: keyof typeof ly;
    label: string;
    swatch?: string;
    present: boolean;
  }> = [
    {
      key: 'showForces',
      label: `Kraftvektoren${uniqueTex(forceVecs.map((v) => v.label))}`,
      swatch: ACCENTS.forceEl.hex,
      present: !snap || forceVecs.length > 0,
    },
    {
      key: 'showFields',
      label: `Feldvektoren${uniqueTex(fieldVecs.map((v) => v.label))}`,
      swatch: ACCENTS.electric.hex,
      present: !snap || fieldVecs.length > 0,
    },
    {
      key: 'showKinematics',
      label: `Bewegungsvektoren${uniqueTex(kinVecs.map((v) => v.label))}`,
      swatch: ACCENTS.motion.hex,
      present: !snap || kinVecs.length > 0,
    },
    {
      key: 'showTrajectories',
      label: 'Bahn- & Strahlkurven',
      swatch: ACCENTS.electron.hex,
      present: hasTrails,
    },
    {
      key: 'showMicro',
      label: 'Mikro-Ebene (Teilchen / Atome)',
      swatch: ACCENTS.magnetic.hex,
      present: hasMicro,
    },
    {
      key: 'showMeasuring',
      label: 'Messskalen, Hilfslinien & Raster',
      swatch: ACCENTS.neutral.hex,
      present: hasMeasuring,
    },
    {
      key: 'showVectorLabels',
      label: 'Vektor-Beschriftungen (KaTeX)',
      present: hasVectorLabels,
    },
    {
      key: 'showAnnotations',
      label: 'Bauteil-Labels (Anklickbar)',
      present: hasAnnotations,
    },
    {
      key: 'showLegend',
      label: 'Koordinaten- & Vektorlegende',
      present: true,
    },
  ];
  const visibleToggles = toggles.filter((t) => t.present);

  setSafeHtml(
    container,
    `
    <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--border-hairline);padding-bottom:6px;">
      <span style="font-size:12px;font-weight:600;">Ebenen</span>
      <button class="icon-btn" id="btn-close-layers" style="padding:2px 6px;font-size:10.5px;">Schließen</button>
    </div>

    <div>
      <div class="layer-section-title">Detailgrad</div>
      <div class="layer-preset-row">
        ${detailOpts
          .map(
            (o) =>
              `<button class="layer-preset-btn ${ly.detailLevel === o.id ? 'active' : ''}" data-detail-lvl="${o.id}">${o.label}</button>`
          )
          .join('')}
      </div>
    </div>

    ${
      hasHousing
        ? `<div>
            <div class="layer-section-title">${hasOpaqueHousing ? 'Gehäuse & Schnitt' : 'Glaskolben / Hülle'}</div>
            <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px;">
              ${cutawayOpts
                .map(
                  (o) =>
                    `<button class="layer-preset-btn ${ly.cutawayMode === o.id ? 'active' : ''}" data-cutaway="${o.id}">${o.label}</button>`
                )
                .join('')}
            </div>
          </div>`
        : ''
    }

    <div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">
        <span class="layer-section-title" style="margin:0;">Schnitt-Ebene (3D)</span>
        <span class="mono" id="cutaway-slice-val" style="font-size:10.5px;color:var(--text-secondary);">${Math.round(ly.cutawaySlice * 100)} %</span>
      </div>
      <input id="cutaway-slice-slider" class="param-slider" type="range" min="0" max="100" step="1" value="${Math.round(ly.cutawaySlice * 100)}" aria-label="Schnitt-Ebene (3D)" />
    </div>

    <div>
      <div class="layer-section-title">Studio-Licht (HDRI)</div>
      <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px;">
        ${(
          [
            ['auto', 'Auto'],
            ['oppenheimer', 'Oppenheimer'],
            ['daylight', 'Hörsaal'],
            ['darkroom', 'Dunkelkammer'],
          ] as const
        )
          .map(
            ([id, label]) =>
              `<button class="layer-preset-btn ${s.lightingPreset === id ? 'active' : ''}" data-lighting-preset="${id}">${label}</button>`
          )
          .join('')}
      </div>
    </div>

    <div>
      <div class="layer-section-title">Aktive Ebenen</div>
      <div class="layer-check-list">
        ${visibleToggles
          .map(
            (t) => `<label class="layer-check-item">
              <span class="layer-check-left">
                <input type="checkbox" data-layer-key="${t.key}" ${ly[t.key] ? 'checked' : ''} />
                <span>${renderRichMath(t.label)}</span>
              </span>
              ${t.swatch ? `<span class="layer-swatch" style="background:${t.swatch};"></span>` : ''}
            </label>`
          )
          .join('')}
      </div>
    </div>

    ${
      ly.hiddenVectorIds.length > 0
        ? `<div style="border-top:1px solid var(--border-hairline);padding-top:7px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span style="font-size:10.5px;color:var(--text-secondary);">${ly.hiddenVectorIds.length} ausgeblendet</span>
            <button class="icon-btn" id="btn-show-all-vectors" style="padding:2px 7px;font-size:10.5px;">Alle zeigen</button>
          </div>`
        : ''
    }
  `
  );

  container.querySelector('#btn-close-layers')?.addEventListener('click', () => {
    store.update({ layerDrawerOpen: false });
  });

  container.querySelector('#btn-show-all-vectors')?.addEventListener('click', () => {
    store.showAllVectors();
  });

  container.querySelectorAll<HTMLButtonElement>('[data-detail-lvl]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.applyDetailLevel(btn.dataset.detailLvl as DetailLevel);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-cutaway]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.updateLayers({ cutawayMode: btn.dataset.cutaway as CutawayMode });
    });
  });

  const sliceInp = container.querySelector('#cutaway-slice-slider') as HTMLInputElement | null;
  const sliceVal = container.querySelector('#cutaway-slice-val');
  sliceInp?.addEventListener('input', () => {
    const pct = Number(sliceInp.value);
    if (sliceVal) sliceVal.textContent = `${pct} %`;
    store.updateLayers({ cutawaySlice: pct / 100 });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-lighting-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.update({
        lightingPreset: btn.dataset.lightingPreset as 'auto' | 'oppenheimer' | 'daylight' | 'darkroom',
      });
    });
  });

  container.querySelectorAll<HTMLInputElement>('[data-layer-key]').forEach((chk) => {
    const key = chk.dataset.layerKey as keyof typeof ly;
    chk.addEventListener('change', () => {
      store.updateLayers({ [key]: chk.checked });
    });
  });
}

export function renderCoordLegend(container: HTMLElement, snap: ExperimentSnapshot): void {
  const s = store.get();
  const show = s.stageView === '3d' && s.layers.showLegend;
  container.classList.toggle('hidden', !show);
  if (!show) return;

  const axes = snap.coordinateLegend ?? {
    xAxis: '+x: horizontal',
    yAxis: '+y: vertikal',
    zAxis: '+z: Tiefe',
  };

  // Build legend strictly from the actual labeled vectors present in this snapshot!
  const seenKeys = new Set<string>();
  const legendEntries: Array<{ hex: string; tex: string }> = [];
  for (const v of snap.vectors) {
    if (s.layers.hiddenVectorIds.includes(v.id)) continue;
    const tex =
      v.label ??
      (v.accent === 'electric'
        ? '\\vec{E}'
        : v.accent === 'magnetic'
          ? '\\vec{B}'
          : v.accent === 'forceEl'
            ? '\\vec{F}_{\\text{el}}'
            : v.accent === 'lorentz'
              ? '\\vec{F}_{\\text{L}}'
              : v.accent === 'motion'
                ? '\\vec{v}'
                : '\\vec{F}');
    const key = `${v.accent}:${tex}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    legendEntries.push({ hex: ACCENTS[v.accent].hex, tex });
  }

  setSafeHtml(
    container,
    `
    <div class="coord-axes-row">
      <span>${formatBadgeHtml(axes.xAxis)}</span>
      <span>${formatBadgeHtml(axes.yAxis)}</span>
      ${axes.zAxis ? `<span>${formatBadgeHtml(axes.zAxis)}</span>` : ''}
    </div>
    ${
      legendEntries.length > 0
        ? `<div class="coord-legend-items">
            ${legendEntries
              .map(
                (it) =>
                  `<span class="coord-legend-item"><span class="layer-swatch" style="background:${it.hex};"></span>${katexToHtml(it.tex)}</span>`
              )
              .join('')}
          </div>`
        : ''
    }
  `
  );
}

/** Interactive scientific inspector popover when clicking any 3D arrow or its KaTeX label. */
export function renderVectorInspectorPopover(container: HTMLElement, snap: ExperimentSnapshot): void {
  const s = store.get();
  const selId = s.selectedVectorId;
  const vec = selId ? snap.vectors.find((v) => v.id === selId) : undefined;
  const show = Boolean(vec) && s.stageView === '3d';
  container.classList.toggle('hidden', !show);
  if (!show || !vec) return;

  const acc = ACCENTS[vec.accent];
  const layerLabel =
    vec.layer === 'fieldVectors'
      ? 'Feldvektor'
      : vec.layer === 'kinematicVectors'
        ? 'Kinematik-Vektor'
        : 'Kraftvektor';

  setSafeHtml(
    container,
    `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid var(--border-hairline);padding-bottom:6px;">
      <div style="display:flex;align-items:center;gap:7px;">
        <span class="layer-swatch" style="background:${acc.hex};width:9px;height:9px;"></span>
        <strong style="font-size:13px;">${vec.label ? katexToHtml(vec.label) : acc.label}</strong>
        <span class="badge">${layerLabel}</span>
      </div>
      <button class="icon-btn" id="btn-vec-pop-close" style="padding:2px 6px;font-size:10.5px;">×</button>
    </div>

    ${
      vec.magnitudeText
        ? `<div style="display:flex;justify-content:space-between;align-items:baseline;font-size:11.5px;">
            <span style="color:var(--text-secondary);">Aktueller Betrag</span>
            <span class="mono" style="color:${acc.hex};font-weight:600;">${formatBadgeHtml(vec.magnitudeText)}</span>
          </div>`
        : ''
    }

    ${vec.formula ? `<div class="formula-box" style="padding:6px 8px;">${katexToHtml(vec.formula, true)}</div>` : ''}

    <p style="font-size:11.5px;color:var(--text-secondary);line-height:1.45;">
      ${renderRichMath(vec.description ?? `${acc.label}: zeigt die momentane Wirkungsrichtung und relative Stärke dieser physikalischen Größe.`)}
    </p>

    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding-top:4px;border-top:1px solid var(--border-hairline);">
      <button class="icon-btn" id="btn-vec-hide" style="font-size:11px;">Diesen Pfeil ausblenden</button>
      ${
        s.layers.hiddenVectorIds.length > 0
          ? `<button class="icon-btn" id="btn-vec-show-all" style="font-size:11px;">Alle (${s.layers.hiddenVectorIds.length}) zeigen</button>`
          : ''
      }
    </div>
  `
  );

  container.querySelector('#btn-vec-pop-close')?.addEventListener('click', () => {
    store.update({ selectedVectorId: null });
  });
  container.querySelector('#btn-vec-hide')?.addEventListener('click', () => {
    store.toggleVectorHidden(vec.id);
  });
  container.querySelector('#btn-vec-show-all')?.addEventListener('click', () => {
    store.showAllVectors();
  });
}

function parseReadoutNum(raw?: string): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/\$/g, '').replace(/,/g, '.');
  const m = cleaned.match(/[+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
}

export function renderLabControls(
  container: HTMLElement,
  onReset: () => void,
  onExportCsv: () => void,
  onOpenExport?: () => void,
  onCaptureGhost?: () => void,
  liveSnap?: ExperimentSnapshot
): void {
  const s = store.get();
  const spec = EXPERIMENT_BY_ID[s.experimentId];
  const params = store.getCurrentParams();
  const hasMystery = hasMysteryChallenge(spec.id);
  const activeMystery = s.mystery && s.mystery.expId === spec.id ? s.mystery : null;
  const mysteryDef = activeMystery ? MYSTERY_CHALLENGES[spec.id] : null;
  const activeGhost = s.ghost && s.ghost.expId === spec.id ? s.ghost : null;

  let ghostDeltaHtml = '';
  if (activeGhost && liveSnap) {
    const liveR = liveSnap.readouts[0];
    const ghostR = activeGhost.readouts[0];
    const liveN = parseReadoutNum(liveR?.value);
    const ghostN = parseReadoutNum(ghostR?.value);
    if (liveN !== null && ghostN !== null && liveR) {
      const diff = liveN - ghostN;
      const sign = diff >= 0 ? '+' : '';
      ghostDeltaHtml = ` · Δ = ${sign}${diff.toFixed(2).replace('.', ',')} ${liveR.unit}`;
    }
  }

  const speeds = [0.1, 0.25, 0.5, 1.0, 2.0, 5.0, 10.0];
  const presets = spec.presets ?? [];

  setSafeHtml(
    container,
    `
    <div class="transport-row">
      <div class="transport-group">
        <button class="icon-btn primary" id="btn-play-toggle">${s.playing ? 'Pause' : 'Start'}</button>
        <button class="icon-btn" id="btn-reset-sim">Reset</button>
        ${speeds
          .map(
            (sp) =>
              `<button class="icon-btn ${Math.abs(s.timeScale - sp) < 0.01 ? 'active-subtle' : ''}" data-speed="${sp}">${sp}×</button>`
          )
          .join('')}
      </div>
      <div class="transport-group">
        ${onCaptureGhost ? `<button class="icon-btn ${activeGhost ? 'active-subtle' : ''}" id="btn-ghost-capture" title="Aktuellen Zustand als Referenzkurve (A vs. B) einfrieren">${activeGhost ? 'Referenz neu' : 'Referenz (A/B)'}</button>` : ''}
        ${hasMystery ? `<button class="icon-btn ${activeMystery ? 'active-subtle' : ''}" id="btn-mystery-toggle" title="Unbekannten Parameter durch Messung bestimmen">${activeMystery ? 'Prüfung aktiv' : 'Laborprüfung'}</button>` : ''}
        <button class="icon-btn" id="btn-export-csv">CSV</button>
        ${onOpenExport ? '<button class="icon-btn" id="btn-open-protocol">Protokoll</button>' : ''}
      </div>
    </div>
    ${
      activeGhost
        ? `<div class="ghost-banner">
            <span><strong>Referenz (Ghost):</strong> ${escapeAttr(activeGhost.label)}${escapeAttr(ghostDeltaHtml)}</span>
            <button class="icon-btn" id="btn-ghost-clear" style="padding:2px 7px;font-size:10.5px;">Löschen</button>
          </div>`
        : ''
    }
    ${
      activeMystery && mysteryDef
        ? `<div class="mystery-banner" style="flex-direction:column;align-items:stretch;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <strong>Laborprüfung: ${escapeAttr(mysteryDef.targetLabel)} (${katexToHtml(mysteryDef.targetSymbolLatex, false)})</strong>
              <div style="display:flex;gap:4px;">
                <button class="icon-btn" id="btn-mystery-reroll" style="padding:2px 6px;font-size:10.5px;">Neu</button>
                <button class="icon-btn" id="btn-mystery-stop" style="padding:2px 6px;font-size:10.5px;">Beenden</button>
              </div>
            </div>
            <div style="font-size:11px;color:var(--text-secondary);line-height:1.45;">${renderRichMath(mysteryDef.instruction)}</div>
            <form class="mystery-check-row" id="mystery-check-form">
              <input type="text" class="mystery-input" id="inp-mystery-est" placeholder="Messwert (${escapeAttr(mysteryDef.unit)})" autocomplete="off" />
              <input type="text" class="mystery-input" id="inp-mystery-unc" placeholder="± Δ (opt.)" autocomplete="off" />
              <button type="submit" class="icon-btn primary">Prüfen</button>
            </form>
            ${
              activeMystery.lastFeedback
                ? `<div style="font-size:11px;margin-top:4px;color:${activeMystery.lastOk ? 'var(--accent-forceEl)' : 'var(--accent-electric)'};">${renderRichMath(activeMystery.lastFeedback)}</div>`
                : ''
            }
          </div>`
        : ''
    }
    ${
      presets.length > 0
        ? `<div class="preset-strip">
            <span class="preset-strip-label">Szenarien:</span>
            ${presets
              .map(
                (pr) =>
                  `<button class="chip" data-exp-preset="${pr.id}" title="${pr.description.replace(/"/g, '&quot;')}">${renderRichMath(pr.label)}</button>`
              )
              .join('')}
          </div>`
        : ''
    }
    <div class="param-grid">
      ${spec.params
        .filter((p) => isParamVisible(p, params) && (!activeMystery || p.key !== activeMystery.hiddenParamKey))
        .map((p) => {
          const val = params[p.key] ?? p.defaultValue;
          if (p.kind === 'range') {
            const dec = p.step && p.step < 1 ? (p.step < 0.1 ? 2 : 1) : 0;
            const unitTex = formatUnitLatex(p.unit);
            const siTip = getDerivedUnitBreakdown(p.unit)?.plainTooltip;
            return `<div class="param-control">
              <div class="param-head">
                <span>${renderRichMath(p.label)}</span>
                <span class="param-value" ${siTip ? `title="${escapeAttr(siTip)}"` : ''}><button type="button" class="param-val-btn" data-val-for="${p.key}" title="Klicken für direkte Zahleneingabe (z. B. 2,5k, 150m, 12u)">${Number(val).toFixed(dec).replace('.', ',')}</button>${unitTex ? ` <span class="unit-katex">${katexToHtml(unitTex, false)}</span>` : ''}</span>
              </div>
              <input type="range" data-param="${p.key}" min="${p.min}" max="${p.max}" step="${p.step}" value="${val}" />
            </div>`;
          }
          if (p.kind === 'select') {
            return `<div class="param-control">
              <div class="param-head"><span>${renderRichMath(p.label)}</span></div>
              <select class="lab-select" data-param-select="${p.key}">
                ${(p.options ?? [])
                  .map(
                    (o) =>
                      `<option value="${o.value}" ${String(val) === o.value ? 'selected' : ''}>${o.label}</option>`
                  )
                  .join('')}
              </select>
            </div>`;
          }
          return `<div class="param-control">
            <label class="toggle-label">
              <input type="checkbox" data-param-toggle="${p.key}" ${val ? 'checked' : ''} />
              <span>${renderRichMath(p.label)}</span>
            </label>
          </div>`;
        })
        .join('')}
      ${
        spec.id === 'nuc-decay'
          ? '<div class="param-group"><button class="icon-btn" id="btn-decay-reroll" style="width:100%;">Neuer Zufallslauf (Monte-Carlo)</button></div>'
          : ''
      }
      ${
        spec.id === 'cap-ligo'
          ? `<div class="param-group"><button class="icon-btn ${ligoChirpAudio.enabled ? 'active-subtle' : ''}" id="btn-ligo-audio" style="width:100%;">GW150914 Chirp-Ton: ${ligoChirpAudio.enabled ? 'EIN' : 'AUS'}</button></div>`
          : ''
      }
    </div>
  `
  );

  container.querySelector('#btn-decay-reroll')?.addEventListener('click', () => {
    const curSeed = Number(store.getCurrentParams().runSeed ?? 1);
    const nextSeed = (curSeed % 30) + 1;
    store.setParam('runSeed', nextSeed);
    onReset();
    renderLabControls(container, onReset, onExportCsv, onOpenExport, onCaptureGhost, liveSnap);
  });

  container.querySelector('#btn-ligo-audio')?.addEventListener('click', () => {
    ligoChirpAudio.setEnabled(!ligoChirpAudio.enabled);
    renderLabControls(container, onReset, onExportCsv, onOpenExport, onCaptureGhost, liveSnap);
  });

  container.querySelector('#btn-play-toggle')?.addEventListener('click', () => {
    store.update({ playing: !store.get().playing });
  });
  container.querySelector('#btn-reset-sim')?.addEventListener('click', onReset);
  container.querySelector('#btn-export-csv')?.addEventListener('click', onExportCsv);
  container.querySelector('#btn-open-protocol')?.addEventListener('click', () => onOpenExport?.());
  container.querySelector('#btn-ghost-capture')?.addEventListener('click', () => onCaptureGhost?.());
  container.querySelector('#btn-ghost-clear')?.addEventListener('click', () => store.update({ ghost: null }));
  container.querySelector('#btn-mystery-toggle')?.addEventListener('click', () => {
    if (activeMystery) {
      store.stopMystery();
    } else {
      store.startMystery(spec.id);
    }
    onReset();
  });
  container.querySelector('#btn-mystery-reroll')?.addEventListener('click', () => {
    store.startMystery(spec.id, Date.now() + 31);
    onReset();
  });
  container.querySelector('#btn-mystery-stop')?.addEventListener('click', () => {
    store.stopMystery();
    onReset();
  });
  container.querySelector('#mystery-check-form')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const estEl = container.querySelector<HTMLInputElement>('#inp-mystery-est');
    const uncEl = container.querySelector<HTMLInputElement>('#inp-mystery-unc');
    store.submitMysteryEstimate(estEl?.value ?? '', uncEl?.value ?? '');
  });

  container.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.update({ timeScale: Number(btn.dataset.speed) });
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-exp-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pr = presets.find((x) => x.id === btn.dataset.expPreset);
      if (pr) {
        store.applyParams(pr.params);
        onReset();
        renderLabControls(container, onReset, onExportCsv, onOpenExport, onCaptureGhost, liveSnap);
      }
    });
  });

  container.querySelectorAll<HTMLInputElement>('[data-param]').forEach((inp) => {
    const key = inp.dataset.param!;
    const pDef = spec.params.find((x) => x.key === key);
    inp.addEventListener('input', () => {
      const v = Number(inp.value);
      store.setParam(key, v);
      const disp = container.querySelector(`[data-val-for="${key}"]`);
      if (disp && pDef) {
        const dec = pDef.step && pDef.step < 1 ? (pDef.step < 0.1 ? 2 : 1) : 0;
        disp.textContent = v.toFixed(dec).replace('.', ',');
      }
    });
  });

  // Inline numeric entry on EVERY parameter slider (German commas & SI prefixes like 2,5k, 150m, 12u)
  container.querySelectorAll<HTMLButtonElement>('[data-val-for]').forEach((valBtn) => {
    const key = valBtn.dataset.valFor!;
    const pDef = spec.params.find((x) => x.key === key);
    if (pDef?.kind !== 'range') return;
    valBtn.addEventListener('click', () => {
      const parent = valBtn.parentElement;
      if (!parent || parent.querySelector('.param-inline-input')) return;
      const curVal = Number(store.getCurrentParams()[key] ?? pDef.defaultValue);
      const dec = pDef.step && pDef.step < 1 ? (pDef.step < 0.1 ? 2 : 1) : 0;
      const edit = document.createElement('input');
      edit.type = 'text';
      edit.className = 'param-inline-input';
      edit.value = curVal.toFixed(dec).replace('.', ',');
      edit.setAttribute('aria-label', `${pDef.label} direkt eingeben`);
      valBtn.replaceWith(edit);
      edit.focus();
      edit.select();

      let closed = false;
      const finish = (commit: boolean) => {
        if (closed) return;
        closed = true;
        let finalVal = curVal;
        if (commit) {
          const parsed = parseSiNumberInput(edit.value);
          if (parsed !== null) {
            const lo = typeof pDef.min === 'number' ? pDef.min : -Infinity;
            const hi = typeof pDef.max === 'number' ? pDef.max : Infinity;
            finalVal = Math.max(lo, Math.min(hi, parsed));
            store.setParam(key, finalVal);
            const slider = container.querySelector<HTMLInputElement>(`[data-param="${key}"]`);
            if (slider) slider.value = String(finalVal);
          }
        }
        valBtn.textContent = finalVal.toFixed(dec).replace('.', ',');
        edit.replaceWith(valBtn);
      };

      edit.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          finish(true);
        } else if (ev.key === 'Escape') {
          ev.preventDefault();
          finish(false);
        }
      });
      edit.addEventListener('blur', () => finish(true));
    });
  });

  container.querySelectorAll<HTMLSelectElement>('[data-param-select]').forEach((sel) => {
    const key = sel.dataset.paramSelect!;
    sel.addEventListener('change', () => {
      store.setParam(key, sel.value);
      renderLabControls(container, onReset, onExportCsv, onOpenExport, onCaptureGhost, liveSnap);
    });
  });

  container.querySelectorAll<HTMLInputElement>('[data-param-toggle]').forEach((chk) => {
    const key = chk.dataset.paramToggle!;
    chk.addEventListener('change', () => {
      store.setParam(key, chk.checked);
      renderLabControls(container, onReset, onExportCsv, onOpenExport, onCaptureGhost, liveSnap);
    });
  });
}

/** In-place sync for right-hand sliders, toggles & selects when params change from 2D canvas dragging or clicks. */
export function syncLabControlValues(container: HTMLElement): void {
  const s = store.get();
  const spec = EXPERIMENT_BY_ID[s.experimentId];
  if (!spec) return;
  const params = store.getCurrentParams();
  for (const p of spec.params) {
    const val = params[p.key] ?? p.defaultValue;
    if (p.kind === 'range') {
      const numVal = Number(val);
      const dec = p.step && p.step < 1 ? (p.step < 0.1 ? 2 : 1) : 0;
      const inp = container.querySelector<HTMLInputElement>(`[data-param="${p.key}"]`);
      if (inp && document.activeElement !== inp) inp.value = String(numVal);
      const disp = container.querySelector(`[data-val-for="${p.key}"]`);
      if (disp) disp.textContent = numVal.toFixed(dec).replace('.', ',');
    } else if (p.kind === 'toggle') {
      const chk = container.querySelector<HTMLInputElement>(`[data-param-toggle="${p.key}"]`);
      if (chk) chk.checked = Boolean(val);
    } else if (p.kind === 'select') {
      const sel = container.querySelector<HTMLSelectElement>(`[data-param-select="${p.key}"]`);
      if (sel && document.activeElement !== sel) sel.value = String(val);
    }
  }
}

let lastFocusBarSig = '';

/**
 * Compact fullscreen bottom control dock shown ONLY in Fokus mode (when right cockpit panel is collapsed).
 * Gives one-click Play/Pause, Reset, Speed, active switches/toggles, primary medium/mode selector,
 * and 3 compact inline sliders without destroying pointer capture while dragging.
 */
export function renderFocusControlBar(
  container: HTMLElement,
  onReset: () => void,
  focusGraphOpen = true,
  onToggleGraph?: () => void
): void {
  const s = store.get();
  const active = !s.inspectorOpen && (s.mode === 'lab' || s.mode === 'teach');
  container.classList.toggle('hidden', !active);
  if (!active) {
    lastFocusBarSig = '';
    return;
  }

  const spec = EXPERIMENT_BY_ID[s.experimentId];
  const params = store.getCurrentParams();
  const visibleParams = spec.params.filter((p) => isParamVisible(p, params));
  const toggles = visibleParams.filter((p) => p.kind === 'toggle');
  const primarySelect = visibleParams.find((p) => p.kind === 'select');
  const ranges = visibleParams.filter((p) => p.kind === 'range').slice(0, 3);

  // Structural signature excludes range values so dragging a slider never recreates the <input> node!
  const sig = [
    s.experimentId,
    s.playing ? '1' : '0',
    String(s.timeScale),
    focusGraphOpen ? 'G1' : 'G0',
    primarySelect ? String(params[primarySelect.key] ?? primarySelect.defaultValue) : '',
    ...toggles.map((t) => `${t.key}:${params[t.key] ?? t.defaultValue ? '1' : '0'}`),
  ].join('|');

  if (sig === lastFocusBarSig) {
    // Sync slider values & readouts in-place (e.g., if changed by keyboard or preset)
    for (const r of ranges) {
      const val = Number(params[r.key] ?? r.defaultValue);
      const dec = r.step && r.step < 1 ? (r.step < 0.1 ? 2 : 1) : 0;
      const disp = container.querySelector(`[data-focus-val="${r.key}"]`);
      if (disp) disp.textContent = val.toFixed(dec).replace('.', ',');
      const inp = container.querySelector<HTMLInputElement>(`[data-focus-range="${r.key}"]`);
      if (inp && document.activeElement !== inp) inp.value = String(val);
    }
    return;
  }
  lastFocusBarSig = sig;

  const speedCycle = [0.25, 0.5, 1, 2];
  const nextSpeed = speedCycle[(speedCycle.indexOf(s.timeScale) + 1) % speedCycle.length] ?? 1;

  setSafeHtml(
    container,
    `
    <div class="focus-bar-group">
      <button class="focus-pill-btn ${s.playing ? 'active' : ''}" id="focus-btn-play">${s.playing ? 'Pause' : 'Start'}</button>
      <button class="focus-pill-btn" id="focus-btn-reset">Reset</button>
      <button class="focus-pill-btn" id="focus-btn-speed" title="Geschwindigkeit wechseln">${s.timeScale}×</button>
    </div>

    ${
      primarySelect
        ? `<div class="focus-bar-select">
            <select class="focus-select" data-focus-select="${primarySelect.key}" aria-label="${escapeAttr(primarySelect.label)}">
              ${(primarySelect.options ?? [])
                .map(
                  (o) =>
                    `<option value="${escapeAttr(o.value)}" ${String(params[primarySelect.key] ?? primarySelect.defaultValue) === o.value ? 'selected' : ''}>${o.label}</option>`
                )
                .join('')}
            </select>
          </div>`
        : ''
    }

    ${
      toggles.length > 0
        ? `<div class="focus-bar-group">
            ${toggles
              .map((tg) => {
                const on = Boolean(params[tg.key] ?? tg.defaultValue);
                return `<button class="focus-pill-btn ${on ? 'active' : ''}" data-focus-toggle="${tg.key}">${renderRichMath(tg.label)}: ${on ? 'AN' : 'AUS'}</button>`;
              })
              .join('')}
          </div>`
        : ''
    }

    <div class="focus-bar-sliders">
      ${ranges
        .map((r) => {
          const val = Number(params[r.key] ?? r.defaultValue);
          const dec = r.step && r.step < 1 ? (r.step < 0.1 ? 2 : 1) : 0;
          const unitTex = formatUnitLatex(r.unit);
          return `<label class="focus-slider-item">
            <span class="focus-slider-head">
              <span class="focus-slider-lbl">${renderRichMath(r.label)}</span>
              <span class="focus-slider-val"><span data-focus-val="${r.key}">${val.toFixed(dec).replace('.', ',')}</span>${unitTex ? ` <span class="unit-katex">${katexToHtml(unitTex, false)}</span>` : ''}</span>
            </span>
            <input type="range" data-focus-range="${r.key}" min="${r.min}" max="${r.max}" step="${r.step}" value="${val}" />
          </label>`;
        })
        .join('')}
    </div>

    <div class="focus-bar-group focus-bar-exit">
      <button class="focus-pill-btn ${focusGraphOpen ? 'active' : ''}" id="focus-btn-graph" title="Live-Graph & Auswertung ein-/ausblenden">Graph</button>
      <button class="focus-pill-btn" id="focus-btn-cockpit" title="Cockpit-Ansicht wieder einblenden">Cockpit</button>
    </div>
  `
  );

  container.querySelector('#focus-btn-play')?.addEventListener('click', () => {
    store.update({ playing: !store.get().playing });
  });
  container.querySelector('#focus-btn-reset')?.addEventListener('click', onReset);
  container.querySelector('#focus-btn-speed')?.addEventListener('click', () => {
    store.update({ timeScale: nextSpeed });
  });
  container.querySelector('#focus-btn-graph')?.addEventListener('click', () => {
    onToggleGraph?.();
  });
  container.querySelector('#focus-btn-cockpit')?.addEventListener('click', () => {
    store.update({ inspectorOpen: true });
  });

  container.querySelectorAll<HTMLSelectElement>('[data-focus-select]').forEach((sel) => {
    const key = sel.dataset.focusSelect!;
    sel.addEventListener('change', () => {
      store.setParam(key, sel.value);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-focus-toggle]').forEach((btn) => {
    const key = btn.dataset.focusToggle!;
    btn.addEventListener('click', () => {
      const cur = Boolean(store.getCurrentParams()[key]);
      store.setParam(key, !cur);
    });
  });

  container.querySelectorAll<HTMLInputElement>('[data-focus-range]').forEach((inp) => {
    const key = inp.dataset.focusRange!;
    const pDef = spec.params.find((x) => x.key === key);
    inp.addEventListener('input', () => {
      const v = Number(inp.value);
      store.setParam(key, v);
      const disp = container.querySelector(`[data-focus-val="${key}"]`);
      if (disp && pDef) {
        const dec = pDef.step && pDef.step < 1 ? (pDef.step < 0.1 ? 2 : 1) : 0;
        disp.textContent = v.toFixed(dec).replace('.', ',');
      }
    });
  });
}

function fmtEvalNum(v: number): string {
  if (!Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  if (abs >= 1000) return v.toFixed(0);
  if (abs >= 100) return v.toFixed(1).replace('.', ',');
  if (abs >= 1) return v.toFixed(2).replace('.', ',');
  if (abs < 1e-4) return '0';
  return v.toFixed(3).replace('.', ',');
}

/**
 * Renders quantitative live evaluation data (Min, Max, aktuell, Steigung Δy/Δx, t, + key formula/SI note)
 * directly inside the fullscreen Fokus Live-Graph overlay.
 */
export function renderFocusEvaluationStrip(container: HTMLElement, snap: ExperimentSnapshot): void {
  const plot = snap.plot;
  const cells: Array<{ label: string; value: string; accent?: string }> = [];

  if (plot.bars && plot.bars.length > 0) {
    // Only sum bar values when all bars share the exact same physical unit (never sum Ns + J!)
    const unitTags = plot.bars.map((b) => {
      const m = b.label.match(/\[([^\]]+)\]/);
      return m ? m[1].trim() : '';
    });
    const sameUnit = unitTags.every((u) => u === unitTags[0]);
    const total = plot.bars.reduce((acc, b) => acc + Math.abs(b.value), 0);
    for (const b of plot.bars.slice(0, 3)) {
      cells.push({
        label: b.label,
        value: fmtEvalNum(b.value),
        accent: ACCENTS[b.accent].hex,
      });
    }
    cells.push(
      sameUnit
        ? {
            label: 'Summe / Zeit $t$',
            value: `${fmtEvalNum(total)}${unitTags[0] ? ` ${unitTags[0]}` : ''} · ${snap.time.toFixed(2).replace('.', ',')} s`,
          }
        : {
            label: 'Messzeit $t$',
            value: `${snap.time.toFixed(2).replace('.', ',')} s`,
          }
    );
  } else if (plot.series.length > 0 && plot.series[0].points.length >= 2) {
    const primary = plot.series[0];
    const pts = primary.points;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [, y] of pts) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }

    // Current value at cursorX or rightmost point + local numerical slope Δy/Δx
    let curY = pts[pts.length - 1][1];
    let slope = 0;
    if (typeof plot.cursorX === 'number' && Number.isFinite(plot.cursorX)) {
      const cx = plot.cursorX;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        if ((a[0] <= cx && b[0] >= cx) || (a[0] >= cx && b[0] <= cx)) {
          const dx = b[0] - a[0];
          const frac = Math.abs(dx) > 1e-9 ? (cx - a[0]) / dx : 0;
          curY = a[1] + frac * (b[1] - a[1]);
          slope = Math.abs(dx) > 1e-9 ? (b[1] - a[1]) / dx : 0;
          break;
        }
      }
    } else {
      const pLast = pts[pts.length - 1];
      const pPrev = pts[Math.max(0, pts.length - 3)];
      const dx = pLast[0] - pPrev[0];
      slope = Math.abs(dx) > 1e-7 ? (pLast[1] - pPrev[1]) / dx : 0;
    }

    const unitMatchY = primary.label.match(/\[([^\]]+)\]/);
    const unitMatchX = plot.xLabel.match(/\[([^\]]+)\]/);
    const uY = unitMatchY && unitMatchY[1] !== 'rel.' ? unitMatchY[1] : '';
    const uX = unitMatchX && unitMatchX[1] !== 'rel.' ? unitMatchX[1] : '';
    const uSlope = uY && uX ? ` ${uY}/${uX}` : '';
    const uYSuffix = uY ? ` ${uY}` : '';

    cells.push(
      { label: 'Messzeit $t$', value: `${snap.time.toFixed(2).replace('.', ',')} s` },
      { label: 'Aktuell ($y$)', value: `${fmtEvalNum(curY)}${uYSuffix}`, accent: ACCENTS[primary.accent].hex },
      { label: 'Min / Max', value: `${fmtEvalNum(minY)} / ${fmtEvalNum(maxY)}${uYSuffix}` },
      { label: 'Steigung $\\frac{\\Delta y}{\\Delta x}$', value: `${fmtEvalNum(slope)}${uSlope}` }
    );
  } else {
    cells.push({ label: 'Messzeit $t$', value: `${snap.time.toFixed(2).replace('.', ',')} s` });
  }

  // Secondary curve live readout if present (e.g. I(t) alongside U(t))
  const sec = plot.series[1];
  const secHtml =
    sec && sec.points.length > 0
      ? `<div class="focus-eval-secondary">
          <span class="focus-eval-dot" style="background:${ACCENTS[sec.accent].hex}"></span>
          <span>${renderRichMath(sec.label)}:</span>
          <strong>${fmtEvalNum(sec.points[sec.points.length - 1][1])}</strong>
        </div>`
      : '';

  setSafeHtml(
    container,
    `
    <div class="focus-eval-grid">
      ${cells
        .map(
          (c) => `<div class="focus-eval-cell">
            <span class="focus-eval-lbl">${renderRichMath(c.label)}</span>
            <span class="focus-eval-val">${c.accent ? `<span class="focus-eval-dot" style="background:${c.accent}"></span>` : ''}${c.value}</span>
          </div>`
        )
        .join('')}
    </div>
    ${secHtml}
  `
  );
}

/**
 * Zero-GC in-place telemetry strip updater.
 * Rebuilds DOM structure only when the readout schema (experiment/labels/units) changes;
 * during simulation playback updates strictly the 4 value nodes in-place without DOMParser churn.
 */
export function renderTelemetryStrip(container: HTMLElement, snap: ExperimentSnapshot): void {
  const st = store.get();
  const items = snap.readouts.slice(0, 4).map((r) => convertReadoutUnitSystem(r, st.unitSystem));
  const sig = `${snap.experimentId}|${st.theme}|${st.unitSystem}|${items.map((r) => `${r.label}:${r.unit}:${r.accent ?? ''}`).join('|')}`;
  if (container.dataset.telemSig !== sig) {
    container.dataset.telemSig = sig;
    setSafeHtml(
      container,
      items
        .map((r, idx) => {
          const dotColor = r.accent ? getAccentHex(r.accent, st.theme) : 'var(--text-muted)';
          const unitTex = formatUnitLatex(r.unit);
          const derived = getDerivedUnitBreakdown(r.unit);
          return `<div class="telemetry-cell">
          <div class="telemetry-label">${renderRichMath(r.label)}</div>
          <div class="telemetry-val">
            <span class="telemetry-dot" style="background:${dotColor}"></span>
            <span class="telemetry-val-text" data-telem-idx="${idx}"></span>
            ${
              unitTex
                ? `<span class="telemetry-unit ${derived ? 'has-si-tip' : ''}" ${derived ? `title="${escapeAttr(derived.plainTooltip)}"` : ''}>${katexToHtml(unitTex, false)}</span>`
                : ''
            }
          </div>
        </div>`;
        })
        .join('')
    );
  }

  for (let i = 0; i < items.length; i++) {
    const valEl = container.querySelector<HTMLElement>(`[data-telem-idx="${i}"]`);
    if (!valEl) continue;
    const raw = items[i].value;
    if (valEl.dataset.lastVal === raw) continue;
    valEl.dataset.lastVal = raw;
    if (raw.includes('$') || raw.includes('^') || raw.includes('_') || raw.includes('·10')) {
      setSafeHtml(valEl, raw.includes('$') ? renderRichMath(raw) : formatBadgeHtml(raw));
    } else {
      valEl.textContent = raw;
    }
  }
}

/** Compact live summary of all currently active parameters directly under the experiment stage. */
export function renderActiveConfigStrip(container: HTMLElement): void {
  const s = store.get();
  if (s.mode === 'sandbox') {
    const sb = s.sandbox;
    const modeLabel =
      sb.benchMode === 'circuit'
        ? sb.circuitTopology === 'custom'
          ? 'Steckbrett (Baukasten)'
          : sb.circuitTopology === 'seriesR'
            ? 'Reihenschaltung'
            : sb.circuitTopology === 'parallelR'
              ? 'Parallelschaltung'
              : 'RLC-Schaltung'
        : sb.benchMode === 'optics'
          ? 'Optische Bank'
          : 'Mechanik-Schiene';
    const items: Array<{ label: string; val: string }> = [
      { label: 'Aufbau', val: modeLabel },
      ...(sb.benchMode === 'circuit'
        ? [
            { label: '$U_0$', val: `${sb.voltageV} V` },
            { label: 'Schalter', val: sb.switchClosed ? 'ZU' : 'AUF' },
          ]
        : sb.benchMode === 'optics'
          ? [
              { label: '$\\lambda$', val: `${sb.laserNm} nm` },
              { label: '$d$', val: `${sb.opticSlitUm} µm` },
              { label: '$L$', val: `${sb.screenDistM.toFixed(1).replace('.', ',')} m` },
            ]
          : [
              { label: '$\\alpha$', val: `${sb.rampDeg}°` },
              { label: '$D$', val: `${sb.springD} N/m` },
              { label: '$\\mu$', val: sb.frictionMu.toFixed(2).replace('.', ',') },
            ]),
    ];
    setSafeHtml(
      container,
      `<span class="active-config-tag">Eingestellt</span>
      <div class="active-config-items">
        ${items
          .map(
            (it) =>
              `<span class="active-config-item"><span class="active-config-key">${renderRichMath(it.label)}</span><span class="mono active-config-val">${renderRichMath(it.val)}</span></span>`
          )
          .join('')}
      </div>`
    );
    return;
  }

  const spec = EXPERIMENT_BY_ID[s.experimentId];
  const params = store.getCurrentParams();
  const activeMystery = s.mystery && s.mystery.expId === s.experimentId ? s.mystery : null;
  const items = spec.params
    .filter((p) => !activeMystery || p.key !== activeMystery.hiddenParamKey)
    .map((p) => {
    const raw = params[p.key] ?? p.defaultValue;
    let formatted = '';
    if (p.kind === 'range') {
      const dec = p.step && p.step < 1 ? (p.step < 0.1 ? 2 : 1) : 0;
      formatted = `${Number(raw).toFixed(dec).replace('.', ',')}${p.unit ? ` ${p.unit}` : ''}`;
    } else if (p.kind === 'select') {
      formatted = p.options?.find((o) => o.value === String(raw))?.label ?? String(raw);
    } else {
      formatted = raw ? 'Ein' : 'Aus';
    }
    return { label: p.label, val: formatted };
  });

  if (Math.abs(s.timeScale - 1.0) > 0.01) {
    items.push({ label: 'Tempo', val: `${s.timeScale}×` });
  }
  if (!s.playing) {
    items.push({ label: 'Status', val: 'Pausiert' });
  }

  setSafeHtml(
    container,
    `<span class="active-config-tag">Eingestellt</span>
    <div class="active-config-items">
      ${items
        .map(
          (it) =>
            `<span class="active-config-item"><span class="active-config-key">${renderRichMath(it.label)}</span><span class="mono active-config-val">${renderRichMath(it.val)}</span></span>`
        )
        .join('')}
    </div>`
  );
}

export function renderLabRightPanel(
  tabBar: HTMLElement,
  body: HTMLElement,
  snap: ExperimentSnapshot,
  onOpenExport?: () => void
): void {
  const s = store.get();
  const spec = EXPERIMENT_BY_ID[s.experimentId];

  const tabs: Array<{ id: RightTab; label: string }> = [
    { id: 'controls', label: 'Steuerung' },
    { id: 'understand', label: 'Verstehen' },
    { id: 'derivation', label: 'Herleitung' },
    { id: 'formulas', label: 'Formeln' },
    { id: 'measure', label: 'Messreihe' },
  ];

  setSafeHtml(
    tabBar,
    tabs
      .map(
        (t) =>
          `<button class="tab-btn ${s.rightTab === t.id ? 'active' : ''}" data-rtab="${t.id}">${t.label}</button>`
      )
      .join('')
  );

  tabBar.querySelectorAll<HTMLButtonElement>('[data-rtab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.update({ rightTab: btn.dataset.rtab as RightTab });
    });
  });

  // In 'controls' tab, the persistent #right-cockpit-controls (Graph + Sliders) is displayed instead of #right-body.
  if (s.rightTab === 'controls') {
    return;
  }

  if (s.rightTab === 'measure') {
    renderMeasurementLabPanel(body, snap, () => renderLabRightPanel(tabBar, body, snap, onOpenExport), onOpenExport);
    return;
  }

  if (s.rightTab === 'understand') {
    const journey = getDidacticJourney(spec.id);
    const app = isApplication(spec);
    const abi = isAbiturRelevant(spec);
    setSafeHtml(
      body,
      `
      <div class="understand-meta-row">
        <span class="understand-topic-tag">${cleanTopicGroupLabel(spec.topicGroup)}</span>
        ${
          app
            ? '<span class="understand-ext-tag"><span class="app-dot"></span> Anwendungsbeispiel</span>'
            : abi
              ? '<span class="understand-abi-tag"><span class="abi-dot"></span> Abiturrelevant</span>'
              : '<span class="understand-ext-tag"><span class="ext-dot"></span> Vertiefung (nicht abiturrelevant)</span>'
        }
      </div>

      <div class="card leifi-intro-card">
        <div class="card-label">Einleitung · ${renderRichMath(journey.everydayExampleTitle)}</div>
        <p>${renderRichMath(journey.everydayExampleText)}</p>
        <div class="leifi-question">
          <strong>Leitfrage:</strong> ${renderRichMath(journey.guidingQuestion)}
        </div>
      </div>

      <div class="card">
        <div class="card-label">Physikalisches Prinzip</div>
        <p>${renderRichMath(spec.understand.summary)}</p>
        <div class="insight-box"><strong>Merksatz:</strong> ${renderRichMath(spec.understand.keyInsight)}</div>
      </div>

      <div class="card">
        <div class="card-label">Ablauf im Experiment</div>
        <div class="causal-list">
          ${spec.understand.causalChain
            .map(
              (c, idx) => `<div class="causal-step ${idx === Math.min(snap.causalStepIndex, spec.understand.causalChain.length - 1) ? 'active' : ''}" data-causal-idx="${idx}">
              <div class="causal-num">${idx + 1}</div>
              <div>
                <div class="causal-step-title">${renderRichMath(c.step)}</div>
                <div class="causal-step-detail">${renderRichMath(c.detail)}</div>
              </div>
            </div>`
            )
            .join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-label">Versuchsaufbau &amp; Beobachtungen</div>
        <ul class="bullet-list">
          ${spec.experimentsList.map((e) => `<li>${renderRichMath(e)}</li>`).join('')}
        </ul>
      </div>
    `
    );
    return;
  }

  if (s.rightTab === 'derivation') {
    const shown = Math.max(1, Math.min(spec.derivation.length, s.revealedSteps));
    setSafeHtml(
      body,
      `
      <div class="derivation-head-row">
        <span class="card-label">Herleitung (${shown}/${spec.derivation.length})</span>
        <div class="derivation-actions">
          ${shown < spec.derivation.length ? '<button class="icon-btn primary" id="btn-reveal-next">Nächster Schritt</button>' : ''}
          <button class="icon-btn" id="btn-reveal-all">${shown < spec.derivation.length ? 'Alle zeigen' : 'Zurücksetzen'}</button>
        </div>
      </div>
      ${spec.derivation
        .slice(0, shown)
        .map(
          (st, idx) => `<div class="card">
          <div class="card-label">${idx + 1}. ${renderRichMath(st.title)}</div>
          <p class="text-secondary-p">${renderRichMath(st.explanation)}</p>
          <div class="formula-box">${katexToHtml(st.latex, true)}</div>
        </div>`
        )
        .join('')}
    `
    );

    body.querySelector('#btn-reveal-next')?.addEventListener('click', () => {
      store.update({ revealedSteps: Math.min(spec.derivation.length, shown + 1) });
    });
    body.querySelector('#btn-reveal-all')?.addEventListener('click', () => {
      store.update({ revealedSteps: shown < spec.derivation.length ? spec.derivation.length : 1 });
    });
    return;
  }

  // Tab: Formeln, abgeleitete SI-Einheiten, Konstanten, Hinweise & Verbindungen
  const usedConsts = NATURAL_CONSTANTS.filter((c) => spec.constantsUsed.includes(c.id));
  const derivedUnits = collectDerivedUnitsForExperiment(spec, snap);
  const links = getConnectorsForExperiment(spec.id);
  setSafeHtml(
    body,
    `
    <div class="card">
      <div class="card-label">Formeln (Klick öffnet Umstellung)</div>
      ${spec.formulas
        .map(
          (f) => `<div class="formula-box interactive" style="cursor:pointer;" data-open-formula="${f.id}">
          <div class="formula-item-name">${f.name}</div>
          ${katexToHtml(f.latex, true)}
        </div>`
        )
        .join('')}
    </div>

    ${
      derivedUnits.length > 0
        ? `<div class="card">
            <div class="card-label">Abgeleitete SI-Einheiten</div>
            <div class="si-unit-list">
              ${derivedUnits
                .map(
                  (du) => `<div class="si-unit-row">
                  <div class="si-unit-name">${du.name}</div>
                  <div class="si-unit-eq">${katexToHtml(du.decompositionLatex, false)}</div>
                </div>`
                )
                .join('')}
            </div>
          </div>`
        : ''
    }

    ${
      usedConsts.length > 0
        ? `<div class="card">
            <div class="card-label">Naturkonstanten (CODATA)</div>
            <table class="constants-table">
              <thead><tr><th>Symbol</th><th>Wert</th><th>Einheit</th></tr></thead>
              <tbody>
                ${usedConsts
                  .map(
                    (c) => `<tr>
                    <td>${katexToHtml(c.latex)} <span class="const-sub-name">${c.name}</span></td>
                    <td class="mono">${c.displayValue}</td>
                    <td>${katexToHtml(formatUnitLatex(c.unit), false)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>`
        : ''
    }

    <div class="card">
      <div class="card-label">Typische Fehler &amp; Methodik</div>
      <ul class="bullet-list">
        ${spec.abiFocus.pitfalls.map((p) => `<li>${renderRichMath(p)}</li>`).join('')}
      </ul>
      <div class="insight-box">${renderRichMath(spec.abiFocus.examTip)}</div>
    </div>

    ${
      links.length > 0
        ? `<div class="card">
            <div class="derivation-head-row">
              <span class="card-label">Verwandte Themen</span>
              <button class="text-link-btn" id="btn-open-mm-from-lab">Mindmap</button>
            </div>
            <div class="compact-link-list">
              ${links
                .slice(0, 4)
                .map((lnk) => {
                  const target = EXPERIMENT_BY_ID[lnk.targetId];
                  return `<button class="compact-link-row" data-jump-exp="${lnk.targetId}">
                    <span class="compact-link-target">${lnk.direction === 'out' ? '→' : '←'} ${target?.shortTitle ?? lnk.targetId}</span>
                    <span class="compact-link-rel">${renderRichMath(lnk.connector.relation)}</span>
                  </button>`;
                })
                .join('')}
            </div>
          </div>`
        : ''
    }
  `
  );

  body.querySelectorAll<HTMLElement>('[data-open-formula]').forEach((el) => {
    el.addEventListener('click', () => {
      const fId = el.dataset.openFormula!;
      const f = spec.formulas.find((x) => x.id === fId);
      store.update({
        mode: 'formula',
        selectedFormulaId: fId,
        selectedSolveVar: f?.variables[1]?.symbol ?? f?.variables[0]?.symbol ?? '',
      });
    });
  });

  body.querySelector('#btn-open-mm-from-lab')?.addEventListener('click', () => {
    store.update({ mode: 'mindmap', mindmapSelectedId: spec.id });
  });

  body.querySelectorAll<HTMLButtonElement>('[data-jump-exp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.jumpExp!;
      if (EXPERIMENT_BY_ID[id]) store.selectExperiment(id);
    });
  });
}

export function updateLiveCausalHighlight(body: HTMLElement, causalStepIndex: number): void {
  const steps = body.querySelectorAll<HTMLElement>('[data-causal-idx]');
  if (steps.length === 0) return;
  const clamped = Math.max(0, Math.min(steps.length - 1, causalStepIndex));
  steps.forEach((el, idx) => {
    el.classList.toggle('active', idx === clamped);
  });
}
