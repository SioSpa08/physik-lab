import 'katex/dist/katex.min.css';
import './styles/theme.css';

import { ACCENTS } from './design/tokens';
import { EXPERIMENT_BY_ID } from './physics/curriculum/catalog';
import { inferGradeFromDomain } from './physics/curriculum/catalogTypes';
import { createSandboxRuntime } from './physics/sandbox/sandboxEngine';
import { createExperimentRuntime } from './physics/simulations/registry';
import type { Annotation3D, ExperimentRuntime, ExperimentSnapshot, ParamValues } from './physics/simulations/types';
import { SnapshotRenderer, type ActiveVectorLabel } from './render3d/snapshotRenderer';
import { Stage3D } from './render3d/stage3d';
import { store, type AppMode, type StageViewMode, type TopicSubTab } from './state/store';
import { mountCommandPalette } from './ui/commandPalette';
import { setSafeHtml } from './ui/domSafe';
import { renderFormulaStudio } from './ui/formulaStudioUI';
import { renderHomeView } from './ui/homeUI';
import { ICONS } from './ui/icons';
import { katexToHtml, renderRichMath } from './ui/katexHelper';
import { closeLegalModal, isLegalModalOpen, mountLegalDialog, renderLegalFooterHtml } from './ui/legalUI';
import {
  renderActiveConfigStrip,
  renderCoordLegend,
  renderFocusControlBar,
  renderFocusEvaluationStrip,
  renderLabControls,
  renderLabRightPanel,
  renderLayerDrawer,
  renderSidebar,
  renderStageModeBar,
  renderStageStatusHud,
  renderTelemetryStrip,
  renderVectorInspectorPopover,
  syncLabControlValues,
  updateLiveCausalHighlight,
} from './ui/labModeUI';
import { renderMindmapView } from './ui/mindmapUI';
import {
  renderSandboxControls,
  renderSandboxRightPanel,
  updateLiveSandboxMeters,
} from './ui/sandboxUI';
import { renderTeachRightPanel, updateLiveTeachMission } from './ui/teachModeUI';
import { fourierAudio } from './ui/webAudioSynth';
import { renderTopicsLibrary } from './ui/topicsLibraryUI';
import { DerivativeCascadeCanvas } from './vis2d/derivativeCascadeCanvas';
import { GraphCanvas } from './vis2d/graphCanvas';
import { Stage2D } from './vis2d/stage2d';

function exportSnapshotCsv(snap: ExperimentSnapshot): void {
  const s = snap.plot.series[0];
  if (!s) return;
  const rows = [`"${snap.plot.xLabel}","${snap.plot.yLabel}"`];
  for (const [x, y] of s.points) {
    rows.push(`${x.toFixed(6)},${y.toFixed(6)}`);
  }
  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `physik-lab-${snap.experimentId}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function isTopicWorkspaceMode(mode: AppMode): boolean {
  return mode === 'lab' || mode === 'teach' || mode === 'sandbox' || (mode === 'formula' && store.get().formulaScope === 'topic');
}

function bootstrap(): void {
  const app = document.getElementById('app');
  if (!app) return;

  const initialState = store.get();
  document.documentElement.setAttribute('data-theme', initialState.theme);

  setSafeHtml(
    app,
    `
    <a class="skip-link" href="#main-workspace">Zum Hauptinhalt springen</a>
    <header class="topbar">
      <div class="brand-group">
        <button class="icon-btn nav-back-btn" id="btn-nav-back" title="Zurück (Alt+←)" aria-label="Zurück zur vorherigen Ansicht">${ICONS.back}<span class="nav-btn-label">Zurück</span></button>
        <button class="brand-home-btn" id="btn-brand-home" title="Startseite">
          <div class="brand-mark" aria-hidden="true">Φ</div>
          <span class="brand-title">Physik Lab</span>
        </button>
      </div>

      <nav class="mode-nav" aria-label="Hauptnavigation">
        <button class="mode-btn" data-nav="home">${ICONS.home}<span>Startseite</span></button>
        <button class="mode-btn" data-nav="topics">${ICONS.topics}<span>Themen</span></button>
        <button class="mode-btn" data-nav="formula">${ICONS.formula}<span>Formeln</span></button>
        <button class="mode-btn" data-nav="mindmap">${ICONS.mindmap}<span>Mindmap</span></button>
      </nav>

      <div class="topbar-actions">
        <button class="icon-btn" id="btn-cmd-open" title="Schnellsuche (Strg/⌘+K)">${ICONS.search}<span>Suche</span> <kbd class="keycap">⌘K</kbd></button>
        <button class="icon-btn" id="btn-shortcuts-open" title="Tastaturkürzel anzeigen (?)" aria-label="Tastaturkürzel anzeigen" aria-haspopup="dialog">${ICONS.keyboard}<kbd class="keycap">?</kbd></button>
        <button class="icon-btn" id="btn-theme-toggle" title="Farbschema wechseln">${ICONS.moon}<span>Obsidian</span></button>
      </div>
    </header>

    <div class="topic-subbar hidden" id="topic-subbar">
      <div class="topic-subbar-left">
        <button class="icon-btn" id="btn-back-topics" title="Zurück zur Themenübersicht">${ICONS.topics}<span>Themen</span></button>
        <button class="icon-btn" id="btn-sidebar-toggle" title="Themenliste ein- oder ausblenden" aria-expanded="false" aria-controls="sidebar">${ICONS.list}<span>Liste</span></button>
        <div class="tool-segment" role="group" aria-label="Versuch wechseln">
          <button class="seg-btn" id="btn-exp-prev" title="Vorheriger Versuch ([)" aria-label="Vorheriger Versuch">${ICONS.prev}</button>
          <button class="seg-btn" id="btn-exp-next" title="Nächster Versuch (])" aria-label="Nächster Versuch">${ICONS.next}</button>
        </div>
        <span class="badge" id="topic-grade-badge">Q1</span>
        <span class="topic-subbar-title" id="topic-subbar-title"></span>
      </div>

      <nav class="topic-subtabs" aria-label="Werkzeuge im Thema">
        <button class="subtab-btn" data-subtab="lab">Simulation</button>
        <button class="subtab-btn" data-subtab="teach">Lehrmodus</button>
        <button class="subtab-btn" data-subtab="formula">Formeln</button>
        <button class="subtab-btn" data-subtab="sandbox">Werkbank</button>
      </nav>

      <div class="topic-subbar-right">
        <button class="icon-btn" id="btn-inspector-toggle" title="Vollbild-Fokus umschalten (F)" aria-pressed="false">${ICONS.focus}<span>Fokus</span></button>
      </div>
    </div>

    <main class="workspace-shell" id="main-workspace" tabindex="-1">
      <section class="fullmode-panel" id="home-panel"></section>
      <section class="fullmode-panel hidden" id="topics-panel"></section>
      <section class="mindmap-shell hidden" id="mindmap-panel"></section>

      <aside class="sidebar hidden" id="sidebar" aria-label="Experiment-Navigation"></aside>

      <section class="lab-split hidden" id="lab-split">
        <div class="stage-column">
          <div class="stage-toolbar">
            <div class="stage-title-bar">
              <h2 id="hud-exp-title"></h2>
            </div>

            <div class="viewport-tools-right">
              <div class="tool-segment" role="group" aria-label="Wiedergabe">
                <button class="seg-btn seg-btn-run hidden" id="btn-stage-run" title="Versuch mit aktuellen Werten starten">Starten</button>
                <button class="seg-btn" id="btn-stage-play" title="Start / Pause (Leertaste)" aria-pressed="true">${ICONS.pause}<span>Pause</span></button>
                <button class="seg-btn" id="btn-stage-speed" title="Simulationsgeschwindigkeit umschalten (0,1× bis 10×)">1×</button>
                <button class="seg-btn" id="btn-stage-reset" title="Zurücksetzen (R)">${ICONS.reset}<span>Reset</span></button>
              </div>
              <div class="tool-segment hidden" id="view-switch-capsule" role="group" aria-label="Ansicht 3D oder 2D">
                <button class="seg-btn active" data-stage-view="3d" title="3D-Ansicht (3)">3D</button>
                <button class="seg-btn" data-stage-view="2d" title="2D-Ansicht (2)">2D</button>
              </div>
              <button class="icon-btn" id="btn-layers-toggle" title="Ebenen und Transparenz (L)" aria-expanded="false" aria-controls="layer-drawer">${ICONS.layers}<span>Ebenen</span></button>
              <div class="tool-segment" id="zoom-capsule" role="group" aria-label="3D Zoom">
                <button class="seg-btn" id="btn-zoom-out" title="Rauszoomen" aria-label="Rauszoomen">−</button>
                <span class="zoom-pct" id="zoom-pct">100%</span>
                <button class="seg-btn" id="btn-zoom-in" title="Reinzoomen" aria-label="Reinzoomen">+</button>
                <button class="seg-btn" id="btn-zoom-fit" title="Gesamtansicht" aria-label="Gesamtansicht">⌖</button>
              </div>
            </div>
          </div>

          <div class="stage-mode-bar hidden" id="stage-mode-bar"></div>
          <div class="stage-validation-banner hidden" id="stage-validation-banner" role="alert"></div>

          <div class="viewport-stage-row">
            <div class="viewport-wrap" id="viewport-wrap">
              <div class="viewport-canvas-host" id="stage3d-host"></div>
              <canvas class="stage2d-canvas hidden" id="stage2d-canvas"></canvas>
              <div class="callout-layer" id="callout-layer"></div>
              <div class="callout-layer" id="vector-label-layer"></div>

              <div class="stage-status-badge hidden" id="stage-status-badge"></div>
              <div class="vector-popover hidden" id="vector-inspector-popover"></div>
              <div class="camera-presets-bar hidden" id="camera-presets-bar"></div>
              <div class="coord-legend hidden" id="coord-legend"></div>
            </div>

            <div class="focus-graph-panel hidden" id="focus-graph-panel">
              <div class="focus-graph-head">
                <span class="focus-graph-title">Messgraph &amp; Auswertung</span>
                <div class="focus-graph-actions">
                  <button class="focus-mini-btn hidden" id="btn-focus-cascade" title="Ableitungskaskade umschalten">Ableitung</button>
                  <button class="focus-mini-btn" id="btn-focus-graph-size" title="Graph vergrößern / verkleinern">Groß</button>
                  <button class="focus-mini-btn" id="btn-focus-graph-csv" title="Messwerte als CSV exportieren">CSV</button>
                  <button class="focus-mini-btn" id="btn-focus-graph-close" title="Graph ausblenden" aria-label="Graph ausblenden">×</button>
                </div>
              </div>
              <div class="focus-graph-canvas-wrap">
                <canvas id="focus-graph-canvas"></canvas>
                <canvas id="focus-cascade-canvas" class="hidden"></canvas>
              </div>
              <div class="focus-eval-strip" id="focus-eval-strip"></div>
            </div>
          </div>

          <div class="layer-drawer hidden" id="layer-drawer"></div>

          <div class="live-status-dock">
            <div class="focus-control-bar hidden" id="focus-control-bar"></div>
            <div class="telemetry-strip" id="telemetry-strip"></div>
            <div class="active-config-strip" id="active-config-strip"></div>
            <div class="stage-status-bar" id="hud-exp-status" aria-live="polite"></div>
          </div>
        </div>

        <aside class="right-column" id="right-column" aria-label="Steuerung und Auswertung">
          <div class="tab-bar" id="right-tab-bar" role="tablist"></div>
          <div class="right-cockpit-controls hidden" id="right-cockpit-controls">
            <div class="graph-panel" id="graph-panel-host">
              <div class="graph-mode-switch hidden" id="graph-mode-switch">
                <button class="focus-mini-btn active" data-gmode="plot">Graph</button>
                <button class="focus-mini-btn" data-gmode="cascade">Ableitung</button>
              </div>
              <canvas id="graph-canvas"></canvas>
              <canvas id="cascade-canvas" class="hidden"></canvas>
            </div>
            <div class="controls-dock" id="controls-dock"></div>
          </div>
          <div class="right-body" id="right-body"></div>
        </aside>
      </section>

      <section class="fullmode-panel hidden" id="formula-panel"></section>
    </main>

    <div class="cmd-backdrop hidden" id="cmd-backdrop"></div>
    <div class="shortcuts-backdrop hidden" id="shortcuts-backdrop" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title">
      <div class="shortcuts-modal">
        <div class="shortcuts-head">
          <h2 id="shortcuts-title">Tastaturbedienung</h2>
          <button class="icon-btn" id="btn-shortcuts-close" aria-label="Schließen">×</button>
        </div>
        <div class="shortcuts-grid">
          <div class="shortcut-row"><kbd class="keycap">Alt</kbd> + <kbd class="keycap">←</kbd><span>Zurück zur vorherigen Ansicht</span></div>
          <div class="shortcut-row"><kbd class="keycap">⌘</kbd> / <kbd class="keycap">Strg</kbd> + <kbd class="keycap">K</kbd><span>Schnellsuche (Experimente &amp; Formeln)</span></div>
          <div class="shortcut-row"><kbd class="keycap">Leertaste</kbd><span>Simulation starten / pausieren</span></div>
          <div class="shortcut-row"><kbd class="keycap">R</kbd><span>Simulation zurücksetzen</span></div>
          <div class="shortcut-row"><kbd class="keycap">F</kbd><span>Fokus-Modus (Vollbild-Bühne) umschalten</span></div>
          <div class="shortcut-row"><kbd class="keycap">L</kbd><span>Ebenen- &amp; Gehäuse-Steuerung öffnen</span></div>
          <div class="shortcut-row"><kbd class="keycap">2</kbd> / <kbd class="keycap">3</kbd><span>Zwischen 2D- und 3D-Ansicht wechseln</span></div>
          <div class="shortcut-row"><kbd class="keycap">[</kbd> / <kbd class="keycap">]</kbd><span>Vorheriger / nächster Versuch</span></div>
          <div class="shortcut-row"><kbd class="keycap">?</kbd><span>Diese Übersicht öffnen / schließen</span></div>
          <div class="shortcut-row"><kbd class="keycap">Esc</kbd><span>Menüs, Ebenen oder Suche schließen</span></div>
        </div>
        ${renderLegalFooterHtml(true)}
      </div>
    </div>
    <div class="shortcuts-backdrop hidden" id="legal-backdrop" role="dialog" aria-modal="true" aria-labelledby="legal-modal-title"></div>
  `
  );

  // DOM refs
  const homePanelEl = document.getElementById('home-panel')!;
  const navBackBtn = document.getElementById('btn-nav-back') as HTMLButtonElement;
  const shortcutsBackdropEl = document.getElementById('shortcuts-backdrop')!;
  const shortcutsOpenBtn = document.getElementById('btn-shortcuts-open') as HTMLButtonElement;
  const shortcutsCloseBtn = document.getElementById('btn-shortcuts-close') as HTMLButtonElement;
  const legalBackdropEl = document.getElementById('legal-backdrop')!;
  mountLegalDialog(legalBackdropEl);
  const topicsPanelEl = document.getElementById('topics-panel')!;
  const mindmapPanelEl = document.getElementById('mindmap-panel')!;
  const topicSubbarEl = document.getElementById('topic-subbar')!;
  const topicGradeBadgeEl = document.getElementById('topic-grade-badge')!;
  const topicSubbarTitleEl = document.getElementById('topic-subbar-title')!;
  const sidebarEl = document.getElementById('sidebar')!;
  const sidebarBtn = document.getElementById('btn-sidebar-toggle')!;
  const labSplitEl = document.getElementById('lab-split')!;
  const rightColumnEl = document.getElementById('right-column')!;
  const stageHost = document.getElementById('stage3d-host')!;
  const stage2dCanvas = document.getElementById('stage2d-canvas') as HTMLCanvasElement;
  const calloutLayer = document.getElementById('callout-layer')!;
  const vectorLabelLayer = document.getElementById('vector-label-layer')!;
  const hudTitle = document.getElementById('hud-exp-title')!;
  const hudStatus = document.getElementById('hud-exp-status')!;
  const layerDrawerEl = document.getElementById('layer-drawer')!;
  const vectorPopoverEl = document.getElementById('vector-inspector-popover')!;
  const coordLegendEl = document.getElementById('coord-legend')!;
  const viewSwitchCapsule = document.getElementById('view-switch-capsule')!;
  const zoomCapsule = document.getElementById('zoom-capsule')!;
  const btnLayersToggle = document.getElementById('btn-layers-toggle')!;
  const cameraPresetsBar = document.getElementById('camera-presets-bar')!;
  const zoomPctEl = document.getElementById('zoom-pct')!;
  const telemetryEl = document.getElementById('telemetry-strip')!;
  const activeConfigEl = document.getElementById('active-config-strip')!;
  const focusControlBarEl = document.getElementById('focus-control-bar')!;
  const focusGraphPanelEl = document.getElementById('focus-graph-panel')!;
  const focusGraphCanvasEl = document.getElementById('focus-graph-canvas') as HTMLCanvasElement;
  const focusCascadeCanvasEl = document.getElementById('focus-cascade-canvas') as HTMLCanvasElement;
  const focusCascadeBtn = document.getElementById('btn-focus-cascade')!;
  const focusEvalStripEl = document.getElementById('focus-eval-strip')!;
  const focusGraphSizeBtn = document.getElementById('btn-focus-graph-size')!;
  const focusGraphCsvBtn = document.getElementById('btn-focus-graph-csv')!;
  const focusGraphCloseBtn = document.getElementById('btn-focus-graph-close')!;
  const graphPanelHostEl = document.getElementById('graph-panel-host')!;
  const graphModeSwitchEl = document.getElementById('graph-mode-switch')!;
  const graphCanvasEl = document.getElementById('graph-canvas') as HTMLCanvasElement;
  const cascadeCanvasEl = document.getElementById('cascade-canvas') as HTMLCanvasElement;
  const stageModeBarEl = document.getElementById('stage-mode-bar')!;
  const stageStatusBadgeEl = document.getElementById('stage-status-badge')!;
  const stageValidationBannerEl = document.getElementById('stage-validation-banner')!;
  const stageRunBtn = document.getElementById('btn-stage-run') as HTMLButtonElement;
  const rightCockpitControlsEl = document.getElementById('right-cockpit-controls')!;
  const controlsDockEl = document.getElementById('controls-dock')!;
  const stagePlayBtn = document.getElementById('btn-stage-play')!;
  const stageSpeedBtn = document.getElementById('btn-stage-speed')!;
  const stageResetBtn = document.getElementById('btn-stage-reset')!;
  const rightTabBarEl = document.getElementById('right-tab-bar')!;
  const rightBodyEl = document.getElementById('right-body')!;
  const formulaPanelEl = document.getElementById('formula-panel')!;
  const cmdBackdropEl = document.getElementById('cmd-backdrop')!;
  const themeBtn = document.getElementById('btn-theme-toggle')!;
  const inspectorBtn = document.getElementById('btn-inspector-toggle')!;

  // Native Three.js Stage + Pure Snapshot Renderer + 2D Precision Stage + 2D Graph & Derivative Cascade
  const stage = new Stage3D(stageHost, initialState.theme);
  const renderer3d = new SnapshotRenderer(stage.contentRoot, stage.materials);
  const stage2d = new Stage2D(stage2dCanvas, initialState.theme);
  const graph = new GraphCanvas(graphCanvasEl, initialState.theme);
  const cascade = new DerivativeCascadeCanvas(cascadeCanvasEl, initialState.theme);
  const focusGraph = new GraphCanvas(focusGraphCanvasEl, initialState.theme);
  const focusCascade = new DerivativeCascadeCanvas(focusCascadeCanvasEl, initialState.theme);
  let graphDisplayMode: 'plot' | 'cascade' = 'plot';
  let focusGraphOpen = true;
  let focusGraphExpanded = false;

  let activeExpId = initialState.experimentId;
  let activeRuntime: ExperimentRuntime = createExperimentRuntime(activeExpId);
  activeRuntime.reset(store.getCurrentParams());

  const sandboxRuntime: ExperimentRuntime = createSandboxRuntime(() => store.get().sandbox);
  sandboxRuntime.reset({});

  let latestSnapshot: ExperimentSnapshot = activeRuntime.snapshot(store.getCurrentParams());
  let latestVectorLabels: ActiveVectorLabel[] = [];
  let sidebarSearch = '';
  let calloutSig = '';
  let calloutEls = new Map<string, HTMLElement>();
  let vecLabelSig = '';
  let vecLabelEls = new Map<string, HTMLElement>();
  let lastStatusRaw = '';

  const getActiveRuntimeAndSnap = (): ExperimentSnapshot => {
    const s = store.get();
    if (s.mode === 'sandbox') {
      return sandboxRuntime.snapshot({});
    }
    return activeRuntime.snapshot(store.getCurrentParams());
  };

  const setStatusRich = (raw: string) => {
    if (raw === lastStatusRaw) return;
    lastStatusRaw = raw;
    setSafeHtml(hudStatus, renderRichMath(raw));
  };

  const focusCameraPresetById = (presetId?: string, params?: ParamValues) => {
    if (params) {
      store.applyParams(params);
    }
    if (!presetId) return;
    const snap = getActiveRuntimeAndSnap();
    const pr = snap.cameraPresets?.find((p) => p.id === presetId);
    if (pr) {
      stage.animateTo(pr.position, pr.target);
      store.update({ activeCameraPreset: pr.id, stageView: '3d' });
    }
  };

  const renderCameraPresets = (snap: ExperimentSnapshot) => {
    const s = store.get();
    const presets = snap.cameraPresets ?? [];
    const show = presets.length > 0 && s.stageView === '3d';
    cameraPresetsBar.classList.toggle('hidden', !show);
    if (!show) return;

    setSafeHtml(
      cameraPresetsBar,
      presets
        .map(
          (pr) =>
            `<button class="seg-btn ${s.activeCameraPreset === pr.id ? 'active' : ''}" data-cam-preset="${pr.id}">${pr.label}</button>`
        )
        .join('')
    );

    cameraPresetsBar.querySelectorAll<HTMLButtonElement>('[data-cam-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = presets.find((p) => p.id === btn.dataset.camPreset);
        if (preset) {
          stage.animateTo(preset.position, preset.target);
          store.update({ activeCameraPreset: preset.id });
        }
      });
    });
  };

  const syncCalloutNodes = (annotations: Annotation3D[]) => {
    const sig = annotations.map((a) => `${a.id}:${a.title}`).join('|');
    if (sig === calloutSig) return;
    calloutSig = sig;
    calloutLayer.replaceChildren();
    calloutEls.clear();

    for (const ann of annotations) {
      const pin = document.createElement('div');
      pin.className = 'callout-pin';
      setSafeHtml(
        pin,
        `
        <div class="callout-detail"><strong>${renderRichMath(ann.title)}</strong><div style="margin-top:3px;">${renderRichMath(ann.detail)}</div></div>
        <div class="callout-tag">${renderRichMath(ann.title)}</div>
        <div class="callout-stem"></div>
        <div class="callout-dot"></div>
      `
      );
      pin.addEventListener('click', (e) => {
        e.stopPropagation();
        pin.classList.toggle('expanded');
        if (ann.focusPresetId) {
          const preset = latestSnapshot.cameraPresets?.find((p) => p.id === ann.focusPresetId);
          if (preset) {
            stage.animateTo(preset.position, preset.target);
            store.update({ activeCameraPreset: preset.id });
          }
        }
      });
      calloutLayer.appendChild(pin);
      calloutEls.set(ann.id, pin);
    }
  };

  const syncVectorLabelNodes = (labels: ActiveVectorLabel[]) => {
    const selId = store.get().selectedVectorId;
    const sig = `${selId ?? ''}|${labels.map((l) => `${l.id}:${l.label}:${l.accent}`).join('|')}`;
    if (sig === vecLabelSig) return;
    vecLabelSig = sig;
    vectorLabelLayer.replaceChildren();
    vecLabelEls.clear();

    for (const vl of labels) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `vector-label-pin ${selId === vl.id ? 'selected' : ''}`;
      el.style.color = ACCENTS[vl.accent].hex;
      el.title = 'Klicken für Vektor-Erklärung & Ausblenden';
      setSafeHtml(el, katexToHtml(vl.label, false));
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const cur = store.get().selectedVectorId;
        store.update({ selectedVectorId: cur === vl.id ? null : vl.id });
      });
      vectorLabelLayer.appendChild(el);
      vecLabelEls.set(vl.id, el);
    }
  };

  const updateProjectedCallouts = (snap: ExperimentSnapshot) => {
    const s = store.get();
    const show = s.layers.showAnnotations && s.stageView === '3d';
    calloutLayer.classList.toggle('hidden', !show);
    if (!show) return;

    const anns = snap.annotations ?? [];
    syncCalloutNodes(anns);

    const visibleItems: Array<{ el: HTMLElement; x: number; y: number }> = [];
    for (const ann of anns) {
      const el = calloutEls.get(ann.id);
      if (!el) continue;
      const proj = stage.projectToScreen(ann.position);
      if (!proj.visible) {
        el.style.display = 'none';
      } else {
        visibleItems.push({ el, x: proj.x, y: proj.y });
      }
    }

    // 2D screen-space de-overlap so adjacent 3D callout tags never stack directly on top of one another!
    visibleItems.sort((a, b) => a.y - b.y);
    for (let i = 1; i < visibleItems.length; i++) {
      for (let j = 0; j < i; j++) {
        const dx = Math.abs(visibleItems[i].x - visibleItems[j].x);
        const dy = visibleItems[i].y - visibleItems[j].y;
        if (dx < 168 && dy < 28) {
          visibleItems[i].y = visibleItems[j].y + 28;
        }
      }
    }

    for (const item of visibleItems) {
      const rx = Math.round(item.x * 2) * 0.5;
      const ry = Math.round(item.y * 2) * 0.5;
      const tVal = `${rx}px ${ry}px`;
      if (item.el.style.display !== 'flex') item.el.style.display = 'flex';
      if (item.el.style.translate !== tVal) item.el.style.translate = tVal;
    }
  };

  const updateProjectedVectorLabels = (labels: ActiveVectorLabel[]) => {
    const s = store.get();
    const show = s.layers.showVectorLabels && s.stageView === '3d';
    vectorLabelLayer.classList.toggle('hidden', !show);
    if (!show) return;

    syncVectorLabelNodes(labels);
    for (const vl of labels) {
      const el = vecLabelEls.get(vl.id);
      if (!el) continue;
      const proj = stage.projectToScreen(vl.worldPos);
      if (!proj.visible) {
        if (el.style.display !== 'none') el.style.display = 'none';
      } else {
        const rx = Math.round(proj.x * 2) * 0.5;
        const ry = Math.round(proj.y * 2) * 0.5;
        const tVal = `${rx}px ${ry}px`;
        if (el.style.display !== 'inline-flex') el.style.display = 'inline-flex';
        if (el.style.translate !== tVal) el.style.translate = tVal;
      }
    }
  };

  const renderPrimaryGraphOrCascade = () => {
    const hasCascade = Boolean(latestSnapshot.derivativeCascade);
    const useCascade = hasCascade && graphDisplayMode === 'cascade';
    graphModeSwitchEl.classList.toggle('hidden', !hasCascade);
    graphModeSwitchEl.querySelectorAll<HTMLButtonElement>('[data-gmode]').forEach((b) => {
      b.classList.toggle('active', b.dataset.gmode === (useCascade ? 'cascade' : 'plot'));
    });
    graphCanvasEl.classList.toggle('hidden', useCascade);
    cascadeCanvasEl.classList.toggle('hidden', !useCascade);
    if (useCascade && latestSnapshot.derivativeCascade) {
      cascade.render(latestSnapshot.derivativeCascade);
    } else {
      graph.render(latestSnapshot.plot, hasCascade ? 128 : 0);
    }
  };

  const syncStageWorkflowButton = () => {
    const isRun = latestSnapshot.workflowMode === 'run' && store.get().mode !== 'sandbox';
    stageRunBtn.classList.toggle('hidden', !isRun);
    if (isRun) {
      stageRunBtn.textContent = latestSnapshot.workflowActionLabel ?? 'Versuch starten';
      stageRunBtn.disabled = Boolean(latestSnapshot.validationError);
    }
  };

  const syncFocusGraphOverlay = () => {
    const s = store.get();
    const show = !s.inspectorOpen && focusGraphOpen && (s.mode === 'lab' || s.mode === 'teach');
    focusGraphPanelEl.classList.toggle('hidden', !show);
    focusGraphPanelEl.classList.toggle('expanded', focusGraphExpanded);
    focusGraphSizeBtn.textContent = focusGraphExpanded ? 'Kompakt' : 'Groß';
    const hasCascade = Boolean(latestSnapshot.derivativeCascade);
    const useCascade = hasCascade && graphDisplayMode === 'cascade';
    focusCascadeBtn.classList.toggle('hidden', !hasCascade);
    focusCascadeBtn.classList.toggle('active', useCascade);
    focusGraphCanvasEl.classList.toggle('hidden', useCascade);
    focusCascadeCanvasEl.classList.toggle('hidden', !useCascade);
    if (show) {
      if (useCascade && latestSnapshot.derivativeCascade) {
        focusCascade.render(latestSnapshot.derivativeCascade);
      } else {
        focusGraph.render(latestSnapshot.plot);
      }
      renderFocusEvaluationStrip(focusEvalStripEl, latestSnapshot);
    }
    requestAnimationFrame(() => stage.resize());
  };

  const toggleFocusGraph = () => {
    focusGraphOpen = !focusGraphOpen;
    syncFocusGraphOverlay();
    renderFocusControlBar(focusControlBarEl, resetActiveSim, focusGraphOpen, toggleFocusGraph);
  };

  const resetActiveSim = () => {
    const s = store.get();
    if (s.mode === 'sandbox') {
      sandboxRuntime.reset({});
    } else {
      activeRuntime.reset(store.getCurrentParams());
    }
    latestSnapshot = getActiveRuntimeAndSnap();
    latestVectorLabels = renderer3d.sync(latestSnapshot, s.layers, stage.camera.position, s.selectedVectorId);
    stage.markDirty();
    if (s.stageView === '2d' && latestSnapshot.view2D) {
      stage2d.render(latestSnapshot.view2D);
    }
    if (s.rightTab === 'controls') {
      renderPrimaryGraphOrCascade();
    }
    setStatusRich(latestSnapshot.statusText);
    renderStageStatusHud(stageStatusBadgeEl, stageValidationBannerEl, latestSnapshot);
    syncStageWorkflowButton();
    renderTelemetryStrip(telemetryEl, latestSnapshot);
    renderActiveConfigStrip(activeConfigEl);
    renderFocusControlBar(focusControlBarEl, resetActiveSim, focusGraphOpen, toggleFocusGraph);
    syncFocusGraphOverlay();
    renderCoordLegend(coordLegendEl, latestSnapshot);
    renderVectorInspectorPopover(vectorPopoverEl, latestSnapshot);
    if (s.mode === 'sandbox') {
      updateLiveSandboxMeters(rightBodyEl, latestSnapshot);
    }
  };

  const syncSidebar = () => {
    const s = store.get();
    renderSidebar(sidebarEl, sidebarSearch, (q) => {
      sidebarSearch = q;
      syncSidebar();
    });
    const showSidebar = s.sidebarOpen && isTopicWorkspaceMode(s.mode);
    sidebarEl.classList.toggle('hidden', !showSidebar);
    sidebarBtn.classList.toggle('active-subtle', showSidebar);
    sidebarBtn.setAttribute('aria-expanded', String(showSidebar));
  };

  const syncAllUI = () => {
    const s = store.get();
    document.documentElement.setAttribute('data-theme', s.theme);
    setSafeHtml(
      themeBtn,
      s.theme === 'obsidian' ? `${ICONS.moon}<span>Obsidian</span>` : `${ICONS.sun}<span>Daylight</span>`
    );

    const backEnabled = store.canGoBack() || s.mode !== 'home';
    navBackBtn.disabled = !backEnabled;
    navBackBtn.setAttribute('aria-disabled', String(!backEnabled));

    // Topbar 4-item active highlight (Startseite | Themen | Formeln | Mindmap)
    const activeTopNav =
      s.mode === 'home'
        ? 'home'
        : s.mode === 'mindmap'
          ? 'mindmap'
          : s.mode === 'formula' && s.formulaScope === 'all'
            ? 'formula'
            : 'topics';
    app.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach((btn) => {
      const isAct = btn.dataset.nav === activeTopNav;
      btn.classList.toggle('active', isAct);
      if (isAct) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    const inTopic = isTopicWorkspaceMode(s.mode);
    const isStageMode = s.mode === 'lab' || s.mode === 'teach' || s.mode === 'sandbox';

    topicSubbarEl.classList.toggle('hidden', !inTopic);
    homePanelEl.classList.toggle('hidden', s.mode !== 'home');
    topicsPanelEl.classList.toggle('hidden', s.mode !== 'topics');
    mindmapPanelEl.classList.toggle('hidden', s.mode !== 'mindmap');
    labSplitEl.classList.toggle('hidden', !isStageMode);
    formulaPanelEl.classList.toggle('hidden', s.mode !== 'formula');

    if (inTopic) {
      const spec = EXPERIMENT_BY_ID[s.experimentId];
      const grade = spec.grade ?? inferGradeFromDomain(spec.domain);
      topicGradeBadgeEl.textContent = grade;
      setSafeHtml(topicSubbarTitleEl, renderRichMath(spec.shortTitle));
      app.querySelectorAll<HTMLButtonElement>('[data-subtab]').forEach((btn) => {
        const isAct = btn.dataset.subtab === s.mode;
        btn.classList.toggle('active', isAct);
        if (isAct) btn.setAttribute('aria-current', 'page');
        else btn.removeAttribute('aria-current');
      });
      inspectorBtn.classList.toggle('hidden', !isStageMode);
      inspectorBtn.classList.toggle('active-subtle', !s.inspectorOpen && isStageMode);
      inspectorBtn.setAttribute('aria-pressed', String(!s.inspectorOpen && isStageMode));
      setSafeHtml(inspectorBtn, `${ICONS.focus}<span>${s.inspectorOpen ? 'Fokus' : 'Cockpit'}</span>`);
      stagePlayBtn.setAttribute('aria-pressed', String(s.playing));
      setSafeHtml(stagePlayBtn, s.playing ? `${ICONS.pause}<span>Pause</span>` : `${ICONS.play}<span>Start</span>`);
      stageSpeedBtn.textContent = `${String(s.timeScale).replace('.', ',')}×`;
    }

    syncSidebar();

    if (s.mode === 'home') {
      renderHomeView(homePanelEl);
    } else if (s.mode === 'topics') {
      renderTopicsLibrary(topicsPanelEl);
    } else if (s.mode === 'mindmap') {
      renderMindmapView(mindmapPanelEl);
    } else if (s.mode === 'formula') {
      renderFormulaStudio(formulaPanelEl);
    } else if (isStageMode) {
      rightColumnEl.classList.toggle('hidden', !s.inspectorOpen);
      btnLayersToggle.classList.toggle('active-subtle', s.layerDrawerOpen);
      btnLayersToggle.setAttribute('aria-expanded', String(s.layerDrawerOpen));

      latestSnapshot = getActiveRuntimeAndSnap();
      const has2D = Boolean(latestSnapshot.view2D);
      const only2D = Boolean(has2D && latestSnapshot.only2D);
      const effectiveView: StageViewMode = only2D ? '2d' : has2D ? s.stageView : '3d';
      if (only2D && s.stageView !== '2d') {
        store.update({ stageView: '2d' });
        return;
      }
      if (!has2D && s.stageView === '2d') {
        store.update({ stageView: '3d' });
        return;
      }

      viewSwitchCapsule.classList.toggle('hidden', !has2D || only2D);
      viewSwitchCapsule.querySelectorAll<HTMLButtonElement>('[data-stage-view]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.stageView === effectiveView);
      });

      stage2dCanvas.classList.toggle('hidden', effectiveView !== '2d');
      stage2dCanvas.classList.toggle('interactive-2d', effectiveView === '2d' && Boolean(activeRuntime.onPointer2D));
      stage2dCanvas.parentElement?.classList.toggle('is-2d-active', effectiveView === '2d');
      zoomCapsule.classList.toggle('hidden', effectiveView !== '3d');
      btnLayersToggle.classList.toggle('hidden', effectiveView !== '3d');
      layerDrawerEl.classList.toggle('hidden', !s.layerDrawerOpen || effectiveView !== '3d');
      if (s.layerDrawerOpen && effectiveView === '3d') {
        renderLayerDrawer(layerDrawerEl, latestSnapshot);
      }

      if (effectiveView === '2d') {
        cameraPresetsBar.classList.add('hidden');
        coordLegendEl.classList.add('hidden');
        calloutLayer.classList.add('hidden');
        vectorLabelLayer.classList.add('hidden');
      } else {
        renderCameraPresets(latestSnapshot);
        renderCoordLegend(coordLegendEl, latestSnapshot);
      }
      renderVectorInspectorPopover(vectorPopoverEl, latestSnapshot);
      renderStageModeBar(stageModeBarEl, () => {
        resetActiveSim();
        syncAllUI();
      });
      renderStageStatusHud(stageStatusBadgeEl, stageValidationBannerEl, latestSnapshot);
      syncStageWorkflowButton();

      const showFullCockpitControls = s.rightTab === 'controls';
      const showTeachMissionDock = s.mode === 'teach' && s.teachStage === 4 && !showFullCockpitControls;

      rightCockpitControlsEl.classList.toggle('hidden', !showFullCockpitControls && !showTeachMissionDock);
      rightCockpitControlsEl.classList.toggle('compact-controls-only', showTeachMissionDock);
      graphPanelHostEl.classList.toggle('hidden', !showFullCockpitControls);
      rightBodyEl.classList.toggle('hidden', showFullCockpitControls);

      if (s.mode === 'sandbox') {
        hudTitle.textContent = 'Werkbank';
        renderSandboxControls(controlsDockEl, resetActiveSim);
        renderSandboxRightPanel(rightTabBarEl, rightBodyEl, resetActiveSim, latestSnapshot);
      } else {
        const spec = EXPERIMENT_BY_ID[s.experimentId];
        setSafeHtml(hudTitle, renderRichMath(spec.title));
        renderLabControls(controlsDockEl, resetActiveSim, () => exportSnapshotCsv(latestSnapshot));
        if (s.mode === 'teach') {
          renderTeachRightPanel(rightTabBarEl, rightBodyEl, latestSnapshot, focusCameraPresetById);
        } else {
          renderLabRightPanel(rightTabBarEl, rightBodyEl, latestSnapshot);
        }
      }

      setStatusRich(latestSnapshot.statusText);
      renderTelemetryStrip(telemetryEl, latestSnapshot);
      syncLabControlValues(controlsDockEl);
      const inFocusControls = !s.inspectorOpen && (s.mode === 'lab' || s.mode === 'teach');
      activeConfigEl.classList.toggle('hidden', inFocusControls);
      if (!inFocusControls) {
        renderActiveConfigStrip(activeConfigEl);
      }
      renderFocusControlBar(focusControlBarEl, resetActiveSim, focusGraphOpen, toggleFocusGraph);
    syncFocusGraphOverlay();
      latestVectorLabels = renderer3d.sync(latestSnapshot, s.layers, stage.camera.position, s.selectedVectorId);
      stage.markDirty();
      if (effectiveView === '2d' && latestSnapshot.view2D) {
        stage2d.render(latestSnapshot.view2D);
      }
      requestAnimationFrame(() => {
        stage.resize();
        if (showFullCockpitControls && s.inspectorOpen) {
          renderPrimaryGraphOrCascade();
        }
        syncFocusGraphOverlay();
      });
    }
  };

  // Topbar 4-item bindings
  app.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.nav as 'home' | 'topics' | 'formula' | 'mindmap';
      if (target === 'formula') {
        store.update({ mode: 'formula', formulaScope: 'all' });
      } else {
        store.update({ mode: target });
      }
    });
  });

  navBackBtn.addEventListener('click', () => {
    store.goBack();
  });

  document.getElementById('btn-brand-home')?.addEventListener('click', () => {
    store.update({ mode: 'home' });
  });

  // Topic Sub-Bar bindings
  document.getElementById('btn-back-topics')?.addEventListener('click', () => {
    store.update({ mode: 'topics' });
  });

  document.getElementById('btn-exp-prev')?.addEventListener('click', () => {
    store.stepExperiment(-1);
  });
  document.getElementById('btn-exp-next')?.addEventListener('click', () => {
    store.stepExperiment(1);
  });

  const setShortcutsOpen = (open: boolean) => {
    shortcutsBackdropEl.classList.toggle('hidden', !open);
    if (open) {
      shortcutsCloseBtn.focus();
    } else {
      shortcutsOpenBtn.focus();
    }
  };
  shortcutsOpenBtn.addEventListener('click', () => {
    setShortcutsOpen(shortcutsBackdropEl.classList.contains('hidden'));
  });
  shortcutsCloseBtn.addEventListener('click', () => setShortcutsOpen(false));
  shortcutsBackdropEl.addEventListener('click', (e) => {
    if (e.target === shortcutsBackdropEl) setShortcutsOpen(false);
  });

  // Complete WCAG 2.2 AA Keyboard-Only Shortcuts
  document.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement | null;
    const isTyping =
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement ||
      Boolean(target?.isContentEditable);

    // Alt + ArrowLeft = Universal Back navigation (even outside stage!)
    if (e.altKey && e.key === 'ArrowLeft') {
      e.preventDefault();
      store.goBack();
      return;
    }

    if (e.key === 'Escape') {
      if (isLegalModalOpen()) {
        e.preventDefault();
        closeLegalModal();
        return;
      }
      if (!shortcutsBackdropEl.classList.contains('hidden')) {
        e.preventDefault();
        setShortcutsOpen(false);
        return;
      }
      const s = store.get();
      if (s.layerDrawerOpen) {
        e.preventDefault();
        store.update({ layerDrawerOpen: false });
        btnLayersToggle.focus();
        return;
      }
      if (s.sidebarOpen) {
        e.preventDefault();
        store.update({ sidebarOpen: false });
        sidebarBtn.focus();
        return;
      }
      if (s.selectedVectorId) {
        e.preventDefault();
        store.update({ selectedVectorId: null });
        return;
      }
    }

    if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;
    if (store.get().cmdOpen) return;

    if (e.key === '?') {
      e.preventDefault();
      setShortcutsOpen(shortcutsBackdropEl.classList.contains('hidden'));
      return;
    }

    const s = store.get();
    const isStageMode = s.mode === 'lab' || s.mode === 'teach' || s.mode === 'sandbox';
    if (!isStageMode) return;

    const isInteractiveEl =
      target instanceof HTMLButtonElement || target instanceof HTMLAnchorElement || target?.getAttribute('role') === 'button';

    if (e.code === 'Space' && !isInteractiveEl) {
      e.preventDefault();
      store.update({ playing: !s.playing });
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      resetActiveSim();
    } else if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      store.update({ inspectorOpen: !s.inspectorOpen });
    } else if (e.key === 'l' || e.key === 'L') {
      if (s.stageView === '3d') {
        e.preventDefault();
        store.update({ layerDrawerOpen: !s.layerDrawerOpen });
      }
    } else if (e.key === '2' && latestSnapshot.view2D && !latestSnapshot.only2D) {
      e.preventDefault();
      store.update({ stageView: '2d' });
    } else if (e.key === '3' && latestSnapshot.view2D && !latestSnapshot.only2D) {
      e.preventDefault();
      store.update({ stageView: '3d' });
    } else if (e.key === '[') {
      e.preventDefault();
      store.stepExperiment(-1);
    } else if (e.key === ']') {
      e.preventDefault();
      store.stepExperiment(1);
    }
  });

  app.querySelectorAll<HTMLButtonElement>('[data-subtab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.openTopicSubTab(btn.dataset.subtab as TopicSubTab);
    });
  });

  sidebarBtn.addEventListener('click', () => {
    const nextOpen = !store.get().sidebarOpen;
    const isNarrow = window.innerWidth <= 1180;
    store.update({
      sidebarOpen: nextOpen,
      ...(nextOpen && isNarrow ? { inspectorOpen: false } : {}),
    });
  });

  inspectorBtn.addEventListener('click', () => {
    const nextOpen = !store.get().inspectorOpen;
    const isNarrow = window.innerWidth <= 1180;
    store.update({
      inspectorOpen: nextOpen,
      ...(nextOpen && isNarrow ? { sidebarOpen: false } : {}),
    });
  });

  stageRunBtn.addEventListener('click', () => {
    if (latestSnapshot.validationError) return;
    resetActiveSim();
    store.update({ playing: true });
  });

  const STAGE_SPEEDS = [0.1, 0.25, 0.5, 1, 2, 5, 10];
  stageSpeedBtn.addEventListener('click', () => {
    const cur = store.get().timeScale;
    const idx = STAGE_SPEEDS.findIndex((sp) => Math.abs(sp - cur) < 0.02);
    const next = STAGE_SPEEDS[(idx + 1) % STAGE_SPEEDS.length];
    store.update({ timeScale: next });
  });

  stagePlayBtn.addEventListener('click', () => {
    store.update({ playing: !store.get().playing });
  });

  stageResetBtn.addEventListener('click', () => {
    resetActiveSim();
  });

  graphModeSwitchEl.querySelectorAll<HTMLButtonElement>('[data-gmode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      graphDisplayMode = btn.dataset.gmode === 'cascade' ? 'cascade' : 'plot';
      renderPrimaryGraphOrCascade();
      syncFocusGraphOverlay();
    });
  });

  focusCascadeBtn.addEventListener('click', () => {
    graphDisplayMode = graphDisplayMode === 'cascade' ? 'plot' : 'cascade';
    renderPrimaryGraphOrCascade();
    syncFocusGraphOverlay();
  });

  document.getElementById('btn-cmd-open')?.addEventListener('click', () => {
    store.update({ cmdOpen: true });
  });

  themeBtn.addEventListener('click', () => {
    const next = store.get().theme === 'obsidian' ? 'daylight' : 'obsidian';
    stage.setTheme(next);
    stage2d.setTheme(next);
    graph.setTheme(next);
    cascade.setTheme(next);
    focusGraph.setTheme(next);
    focusCascade.setTheme(next);
    store.update({ theme: next });
  });

  focusGraphSizeBtn.addEventListener('click', () => {
    focusGraphExpanded = !focusGraphExpanded;
    syncFocusGraphOverlay();
  });
  focusGraphCsvBtn.addEventListener('click', () => {
    exportSnapshotCsv(latestSnapshot);
  });
  focusGraphCloseBtn.addEventListener('click', () => {
    focusGraphOpen = false;
    syncFocusGraphOverlay();
    renderFocusControlBar(focusControlBarEl, resetActiveSim, focusGraphOpen, toggleFocusGraph);
  });

  btnLayersToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    store.update({ layerDrawerOpen: !store.get().layerDrawerOpen });
  });

  // Auto-close Layer Drawer and Sidebar overlay drawer cleanly when clicking outside into the stage
  document.addEventListener('pointerdown', (e) => {
    const s = store.get();
    const t = e.target as HTMLElement | null;
    if (s.layerDrawerOpen && (!t || (!t.closest('#layer-drawer') && !t.closest('#btn-layers-toggle')))) {
      store.update({ layerDrawerOpen: false });
    }
    if (s.sidebarOpen && (!t || (!t.closest('#sidebar') && !t.closest('#btn-sidebar-toggle')))) {
      store.update({ sidebarOpen: false });
    }
  });

  // Raycast clicking directly on 3D vector arrows (ignoring OrbitControls drags >= 6px)
  let ptrDownPos: { x: number; y: number } | null = null;
  stageHost.addEventListener('pointerdown', (e) => {
    ptrDownPos = { x: e.clientX, y: e.clientY };
  });
  stageHost.addEventListener('pointerup', (e) => {
    if (!ptrDownPos) return;
    const moved = Math.hypot(e.clientX - ptrDownPos.x, e.clientY - ptrDownPos.y);
    ptrDownPos = null;
    if (moved > 6) return;
    if (store.get().stageView !== '3d') return;

    const rect = stageHost.getBoundingClientRect();
    const ndcX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ndcY = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
    const hitId = renderer3d.pickVector(ndcX, ndcY, stage.camera);
    if (hitId) {
      const cur = store.get().selectedVectorId;
      store.update({ selectedVectorId: cur === hitId ? null : hitId });
    } else if (store.get().selectedVectorId) {
      store.update({ selectedVectorId: null });
    }
  });

  // 3D | 2D Switcher
  viewSwitchCapsule.querySelectorAll<HTMLButtonElement>('[data-stage-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.update({ stageView: btn.dataset.stageView as StageViewMode });
    });
  });

  // Micro-Zoom Controls
  document.getElementById('btn-zoom-in')?.addEventListener('click', () => {
    stage.zoomBy(0.76);
    zoomPctEl.textContent = `${stage.getZoomPercent()}%`;
    if (store.get().activeCameraPreset !== '') store.update({ activeCameraPreset: '' });
  });
  document.getElementById('btn-zoom-out')?.addEventListener('click', () => {
    stage.zoomBy(1.3);
    zoomPctEl.textContent = `${stage.getZoomPercent()}%`;
    if (store.get().activeCameraPreset !== '') store.update({ activeCameraPreset: '' });
  });
  document.getElementById('btn-zoom-fit')?.addEventListener('click', () => {
    const firstPreset = latestSnapshot.cameraPresets?.[0];
    if (firstPreset) {
      stage.fitView(firstPreset.position, firstPreset.target);
      store.update({ activeCameraPreset: firstPreset.id });
    } else {
      stage.fitView();
    }
  });

  // Interactive 2D stage direct manipulation (drag airfoil angle, move Hall probe, click switch/fuse, slide optical lens object)
  let stage2dDragging = false;
  const forwardPointer2D = (type: 'down' | 'move' | 'up', e: PointerEvent) => {
    const s = store.get();
    if (s.mode === 'sandbox' || s.stageView !== '2d' || !activeRuntime.onPointer2D) return;
    const rect = stage2dCanvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const normX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const normY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const patch = activeRuntime.onPointer2D(
      { type, normX, normY, dragging: stage2dDragging },
      store.getCurrentParams()
    );
    if (patch && Object.keys(patch).length > 0) {
      store.applyParams(patch);
    } else if (type !== 'move' || stage2dDragging) {
      latestSnapshot = getActiveRuntimeAndSnap();
      if (latestSnapshot.view2D) stage2d.render(latestSnapshot.view2D);
      renderTelemetryStrip(telemetryEl, latestSnapshot);
      renderStageStatusHud(stageStatusBadgeEl, stageValidationBannerEl, latestSnapshot);
    }
  };
  stage2dCanvas.addEventListener('pointerdown', (e) => {
    if (!activeRuntime.onPointer2D) return;
    stage2dDragging = true;
    stage2dCanvas.setPointerCapture?.(e.pointerId);
    forwardPointer2D('down', e);
  });
  stage2dCanvas.addEventListener('pointermove', (e) => {
    if (!activeRuntime.onPointer2D) return;
    forwardPointer2D('move', e);
  });
  stage2dCanvas.addEventListener('pointerup', (e) => {
    if (!stage2dDragging) return;
    stage2dDragging = false;
    forwardPointer2D('up', e);
  });
  stage2dCanvas.addEventListener('pointercancel', () => {
    stage2dDragging = false;
  });

  // Mount Cmd+K Command Palette (NEVER invoke its unmount return value inside store.subscribe!)
  mountCommandPalette(cmdBackdropEl);

  // Store reactivity
  store.subscribe((s, changed) => {
    if (s.experimentId !== activeExpId) {
      activeExpId = s.experimentId;
      activeRuntime = createExperimentRuntime(activeExpId);
      activeRuntime.reset(store.getCurrentParams());
      graphDisplayMode = 'plot';
      calloutSig = '';
      vecLabelSig = '';
      lastStatusRaw = '';
      latestSnapshot = getActiveRuntimeAndSnap();
      const want2D = Boolean(latestSnapshot.view2D && (latestSnapshot.only2D || latestSnapshot.defaultView === '2d'));
      if (want2D && s.stageView !== '2d') {
        store.update({ stageView: '2d' });
        return;
      }
      const preset = latestSnapshot.cameraPresets?.[0];
      if (preset) {
        stage.fitView(preset.position, preset.target);
      } else {
        stage.fitView();
      }
    }

    if (changed.has('mode')) {
      calloutSig = '';
      vecLabelSig = '';
      lastStatusRaw = '';
      // Fit camera cleanly to overview when switching into sandbox or back from sandbox so macro zoom never carries over
      if (s.mode === 'sandbox' || s.mode === 'lab' || s.mode === 'teach') {
        latestSnapshot = getActiveRuntimeAndSnap();
        const preset = latestSnapshot.cameraPresets?.[0];
        if (preset) {
          stage.fitView(preset.position, preset.target);
        }
      }
    }

    if (changed.size === 1 && changed.has('selectedVectorId')) {
      renderVectorInspectorPopover(vectorPopoverEl, latestSnapshot);
      vecLabelSig = '';
      stage.markDirty();
      return;
    }

    if (changed.size === 1 && changed.has('paramsByExp')) {
      latestSnapshot = getActiveRuntimeAndSnap();
      latestVectorLabels = renderer3d.sync(latestSnapshot, s.layers, stage.camera.position, s.selectedVectorId);
      stage.markDirty();
      if (s.stageView === '2d' && latestSnapshot.view2D) stage2d.render(latestSnapshot.view2D);
      if (s.rightTab === 'controls') renderPrimaryGraphOrCascade();
      setStatusRich(latestSnapshot.statusText);
      renderStageStatusHud(stageStatusBadgeEl, stageValidationBannerEl, latestSnapshot);
      syncStageWorkflowButton();
      renderStageModeBar(stageModeBarEl, () => {
        resetActiveSim();
        syncAllUI();
      });
      renderTelemetryStrip(telemetryEl, latestSnapshot);
      syncLabControlValues(controlsDockEl);
      const inFocusControls = !s.inspectorOpen && (s.mode === 'lab' || s.mode === 'teach');
      activeConfigEl.classList.toggle('hidden', inFocusControls);
      if (!inFocusControls) {
        renderActiveConfigStrip(activeConfigEl);
      }
      renderFocusControlBar(focusControlBarEl, resetActiveSim, focusGraphOpen, toggleFocusGraph);
      syncFocusGraphOverlay();
      renderCameraPresets(latestSnapshot);
      renderCoordLegend(coordLegendEl, latestSnapshot);
      renderVectorInspectorPopover(vectorPopoverEl, latestSnapshot);
      updateLiveTeachMission(rightBodyEl, latestSnapshot);
      return;
    }

    if (changed.size === 1 && changed.has('sandbox')) {
      latestSnapshot = getActiveRuntimeAndSnap();
      if (!latestSnapshot.view2D && s.stageView === '2d') {
        store.update({ stageView: '3d' });
        return;
      }
      viewSwitchCapsule.classList.toggle('hidden', !latestSnapshot.view2D);
      latestVectorLabels = renderer3d.sync(latestSnapshot, s.layers, stage.camera.position, s.selectedVectorId);
      stage.markDirty();
      if (s.stageView === '2d' && latestSnapshot.view2D) stage2d.render(latestSnapshot.view2D);
      if (s.rightTab === 'controls') renderPrimaryGraphOrCascade();
      setStatusRich(latestSnapshot.statusText);
      renderStageStatusHud(stageStatusBadgeEl, stageValidationBannerEl, latestSnapshot);
      renderTelemetryStrip(telemetryEl, latestSnapshot);
      syncLabControlValues(controlsDockEl);
      const inFocusControls = !s.inspectorOpen && (s.mode === 'lab' || s.mode === 'teach');
      activeConfigEl.classList.toggle('hidden', inFocusControls);
      if (!inFocusControls) {
        renderActiveConfigStrip(activeConfigEl);
      }
      renderFocusControlBar(focusControlBarEl, resetActiveSim, focusGraphOpen, toggleFocusGraph);
    syncFocusGraphOverlay();
      renderCameraPresets(latestSnapshot);
      const activeEl = document.activeElement;
      const isDraggingRange =
        activeEl instanceof HTMLInputElement && activeEl.type === 'range';
      if (!isDraggingRange) {
        renderSandboxControls(controlsDockEl, resetActiveSim);
        renderSandboxRightPanel(rightTabBarEl, rightBodyEl, resetActiveSim, latestSnapshot);
      } else {
        updateLiveSandboxMeters(rightBodyEl, latestSnapshot);
      }
      return;
    }

    if (changed.size === 1 && changed.has('activeCameraPreset')) {
      renderCameraPresets(latestSnapshot);
      return;
    }

    if (changed.size === 1 && changed.has('cmdOpen')) {
      return;
    }

    syncAllUI();
  });

  // ResizeObserver for crisp WebGL & 2D Canvas sizing + prevent dual-sidebar squeeze on tablets
  const ro = new ResizeObserver(() => {
    if (window.innerWidth <= 1180 && store.get().sidebarOpen && store.get().inspectorOpen) {
      requestAnimationFrame(() => store.update({ sidebarOpen: false }));
      return;
    }
    stage.resize();
    if (store.get().stageView === '2d' && latestSnapshot.view2D) {
      stage2d.render(latestSnapshot.view2D);
    }
    if (store.get().rightTab === 'controls') {
      graph.render(latestSnapshot.plot);
    }
  });
  ro.observe(stageHost);
  ro.observe(graphPanelHostEl);

  const initPreset = latestSnapshot.cameraPresets?.[0];
  if (initPreset) stage.fitView(initPreset.position, initPreset.target);
  syncAllUI();

  // Native requestAnimationFrame fixed-timestep simulation loop (pure Three.js, zero React)
  let prevTime = performance.now();
  let lastHudSync = 0;
  let lastGraphSync = 0;

  const tick = (now: number) => {
    requestAnimationFrame(tick);
    if (document.hidden) {
      prevTime = now;
      return;
    }
    const frameDeltaMs = now - prevTime;
    const dtReal = Math.min(0.05, Math.max(0.001, frameDeltaMs / 1000));
    prevTime = now;

    const s = store.get();
    const isStageMode = s.mode === 'lab' || s.mode === 'teach' || s.mode === 'sandbox';
    if (!isStageMode) {
      fourierAudio.stop();
      return;
    }

    if (s.playing) {
      const dtSim = dtReal * s.timeScale;
      if (s.mode === 'sandbox') {
        sandboxRuntime.step(dtSim, {});
      } else {
        activeRuntime.step(dtSim, store.getCurrentParams());
      }
      latestSnapshot = getActiveRuntimeAndSnap();
    }

    if (
      s.mode !== 'sandbox' &&
      activeExpId === 'wave-fourier' &&
      latestSnapshot.view2D?.kind === 'expansion2D' &&
      latestSnapshot.view2D.fourier
    ) {
      const f = latestSnapshot.view2D.fourier;
      fourierAudio.update(s.playing && f.audioOn, f.f0Hz, f.harmonics);
    } else {
      fourierAudio.stop();
    }
    const use2D = Boolean(latestSnapshot.view2D) && (Boolean(latestSnapshot.only2D) || s.stageView === '2d');

    if (use2D && latestSnapshot.view2D) {
      if (s.playing) {
        stage2d.render(latestSnapshot.view2D);
      }
      calloutLayer.classList.add('hidden');
      vectorLabelLayer.classList.add('hidden');
    } else if (stage.needsRender(s.playing)) {
      if (s.playing) {
        latestVectorLabels = renderer3d.sync(latestSnapshot, s.layers, stage.camera.position, s.selectedVectorId);
      }
      stage.render(frameDeltaMs);
      updateProjectedCallouts(latestSnapshot);
      updateProjectedVectorLabels(latestVectorLabels);
    }

    if (s.playing && now - lastGraphSync >= 32) {
      lastGraphSync = now;
      if (s.rightTab === 'controls' && s.inspectorOpen) {
        renderPrimaryGraphOrCascade();
      }
      if (!s.inspectorOpen && focusGraphOpen && (s.mode === 'lab' || s.mode === 'teach')) {
        if (graphDisplayMode === 'cascade' && latestSnapshot.derivativeCascade) {
          focusCascade.render(latestSnapshot.derivativeCascade);
        } else {
          focusGraph.render(latestSnapshot.plot);
        }
      }
    }

    if (now - lastHudSync > 180) {
      lastHudSync = now;
      const zText = `${stage.getZoomPercent()}%`;
      if (zoomPctEl.textContent !== zText) zoomPctEl.textContent = zText;
      if (s.playing) {
        setStatusRich(latestSnapshot.statusText);
        renderStageStatusHud(stageStatusBadgeEl, stageValidationBannerEl, latestSnapshot);
        syncStageWorkflowButton();
        renderTelemetryStrip(telemetryEl, latestSnapshot);
        if (!s.inspectorOpen && focusGraphOpen && (s.mode === 'lab' || s.mode === 'teach')) {
          renderFocusEvaluationStrip(focusEvalStripEl, latestSnapshot);
        }
        if (s.mode === 'sandbox') {
          updateLiveSandboxMeters(rightBodyEl, latestSnapshot);
        } else {
          updateLiveCausalHighlight(rightBodyEl, latestSnapshot.causalStepIndex);
          updateLiveTeachMission(rightBodyEl, latestSnapshot);
        }
      }
    }
  };

  requestAnimationFrame(tick);
}

bootstrap();
