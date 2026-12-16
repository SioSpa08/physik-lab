import type { ColormapId, ThemeId } from '../design/tokens';
import { EXPERIMENT_BY_ID, EXPERIMENTS, getDefaultParams } from '../physics/curriculum/catalog';
import type { DomainId, GradeLevel, RelevanceFilter } from '../physics/curriculum/catalogTypes';
import type { PathwayId } from '../physics/curriculum/connectors';
import {
  DEFAULT_SANDBOX_STATE,
  sandboxPresetForExperiment,
  type SandboxState,
} from '../physics/sandbox/sandboxTypes';
import {
  createMysteryChallenge,
  evaluateMysteryEstimate,
  MYSTERY_CHALLENGES,
  type ActiveMysteryState,
} from '../physics/mysteryChallenges';
import type { ModelFidelity, ScaleMode, UnitSystem } from '../physics/siUnits';
import type { ParamValues, PlotSeries2D, TelemetryReadout, Trail3D } from '../physics/simulations/types';
import { generateAbiTask, type AbiTask } from '../physics/trainer/abiGenerator';

export type AppMode = 'home' | 'topics' | 'lab' | 'mindmap' | 'sandbox' | 'formula' | 'notes' | 'teach' | 'abi';
export type TopicSubTab = 'lab' | 'teach' | 'formula' | 'sandbox';
export type RightTab = 'controls' | 'understand' | 'derivation' | 'formulas' | 'measure';
export type StageViewMode = '3d' | '2d';
export type ExecutionMode = 'prepare' | 'live' | 'snapshot';
export type DetailLevel = 'compact' | 'standard' | 'maximal';
export type CutawayMode = 'auto' | 'solid' | 'transparent' | 'hidden';

export interface VisualLayersState {
  detailLevel: DetailLevel;
  cutawayMode: CutawayMode;
  /** 0 = off, 0.01..1 = live 3D front-to-back clipping plane */
  cutawaySlice: number;
  showForces: boolean;
  showFields: boolean;
  showKinematics: boolean;
  showTrajectories: boolean;
  showMicro: boolean;
  showMeasuring: boolean;
  showVectorLabels: boolean;
  showAnnotations: boolean;
  showLegend: boolean;
  /** Individually clicked/hidden 3D vector IDs */
  hiddenVectorIds: string[];
}

export const LAYER_PRESETS: Record<
  DetailLevel,
  Omit<VisualLayersState, 'detailLevel' | 'cutawayMode' | 'cutawaySlice' | 'hiddenVectorIds'>
> = {
  compact: {
    showForces: true,
    showFields: false,
    showKinematics: false,
    showTrajectories: true,
    showMicro: false,
    showMeasuring: false,
    showVectorLabels: false,
    showAnnotations: false,
    showLegend: false,
  },
  standard: {
    showForces: true,
    showFields: true,
    showKinematics: true,
    showTrajectories: true,
    showMicro: false,
    showMeasuring: true,
    showVectorLabels: true,
    showAnnotations: false,
    showLegend: true,
  },
  maximal: {
    showForces: true,
    showFields: true,
    showKinematics: true,
    showTrajectories: true,
    showMicro: false,
    showMeasuring: true,
    showVectorLabels: true,
    showAnnotations: false,
    showLegend: true,
  },
};

export interface GhostSnapshot {
  expId: string;
  label: string;
  plotSeries: PlotSeries2D[];
  trails: Trail3D[];
  readouts: TelemetryReadout[];
  params: ParamValues;
  fidelity: ModelFidelity;
}

export type LightingPreset = 'auto' | 'oppenheimer' | 'daylight' | 'darkroom';

export interface AppState {
  theme: ThemeId;
  lightingPreset: LightingPreset;
  fidelity: ModelFidelity;
  scaleMode: ScaleMode;
  unitSystem: UnitSystem;
  colormap: ColormapId;
  ghost: GhostSnapshot | null;
  mystery: ActiveMysteryState | null;
  mode: AppMode;
  experimentId: string;
  paramsByExp: Record<string, ParamValues>;
  playing: boolean;
  executionMode: ExecutionMode;
  timeScale: number;
  rightTab: RightTab;
  revealedSteps: number;
  sidebarOpen: boolean;
  inspectorOpen: boolean;
  layerDrawerOpen: boolean;
  stageView: StageViewMode;
  showAnnotations: boolean;
  layers: VisualLayersState;
  activeCameraPreset: string;
  selectedVectorId: string | null;
  domainFilter: DomainId | 'all';
  subtopicFilter: string;
  gradeFilter: GradeLevel | 'all';
  relevanceFilter: RelevanceFilter;
  librarySearch: string;
  libraryView: 'cards' | 'list';
  // Mindmap state
  mindmapSelectedId: string;
  mindmapPathway: PathwayId;
  mindmapPrereqTrace: boolean;
  // Separate Lehrmodus state (paced step-by-step — never auto-jumps!)
  teachStage: number; // 0..5
  teachSubStep: number; // incremental reveal within current stage
  teachShowHint: boolean;
  completedTeachIds: string[];
  completedAbiIds: string[];
  teachQuizChoice: number | null;
  // 3D Sandbox / Experimentierwerkbank state
  sandbox: SandboxState;
  // Formula Workbench & Reference Compendium state
  selectedFormulaId: string;
  selectedSolveVar: string;
  formulaSearch: string;
  formulaDomainFilter: DomainId | 'all';
  formulaScope: 'topic' | 'all';
  formulaTab: 'explain' | 'solve' | 'constants';
  formulaAbiturOnly: boolean;
  // Legacy Abi Trainer state (kept for module compatibility)
  abiDomainFilter: DomainId | 'all';
  abiTask: AbiTask;
  abiShowSolution: boolean;
  // Command palette
  cmdOpen: boolean;
}

const STORAGE_KEY = 'physik-lab-state-v4';

interface PersistedState {
  theme?: ThemeId;
  fidelity?: ModelFidelity;
  unitSystem?: UnitSystem;
  colormap?: ColormapId;
  completedTeachIds?: string[];
  completedAbiIds?: string[];
}

function loadPersisted(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as PersistedState;
  } catch {
    return {};
  }
}

function savePersisted(state: AppState): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        theme: state.theme,
        fidelity: state.fidelity,
        unitSystem: state.unitSystem,
        colormap: state.colormap,
        completedTeachIds: state.completedTeachIds,
        completedAbiIds: state.completedAbiIds,
      })
    );
  } catch {
    // Ignore private-mode storage errors
  }
}

export function inferBenchModeForDomain(domain: DomainId): SandboxState['benchMode'] {
  if (domain === 'ef') return 'mechanics';
  if (domain === 'rel' || domain === 'if2' || domain === 'if3') return 'optics';
  return 'circuit';
}

export type StateListener = (state: AppState, changedKeys: Set<keyof AppState>) => void;

export interface NavEntry {
  mode: AppMode;
  experimentId: string;
  domainFilter: DomainId | 'all';
  subtopicFilter: string;
  relevanceFilter: RelevanceFilter;
  formulaScope: 'topic' | 'all';
  stageView: StageViewMode;
}

class AppStore {
  private state: AppState;
  private listeners = new Set<StateListener>();
  private navHistory: NavEntry[] = [];
  private navigatingBack = false;

  constructor() {
    const saved = typeof window !== 'undefined' ? loadPersisted() : {};
    const paramsByExp: Record<string, ParamValues> = {};
    for (const exp of EXPERIMENTS) {
      paramsByExp[exp.id] = getDefaultParams(exp);
    }

    const defaultExpId = EXPERIMENT_BY_ID['em-braun'] ? 'em-braun' : EXPERIMENTS[0].id;
    const defaultExp = EXPERIMENT_BY_ID[defaultExpId] ?? EXPERIMENTS[0];
    const defaultFormula = defaultExp.formulas[0];

    const validThemes: ThemeId[] = ['obsidian', 'daylight', 'okabe-ito', 'projector'];
    const initialTheme: ThemeId = saved.theme && validThemes.includes(saved.theme) ? saved.theme : 'obsidian';
    const initialFidelity: ModelFidelity = saved.fidelity === 'real' ? 'real' : 'ideal';
    const initialUnitSystem: UnitSystem = saved.unitSystem === 'si' ? 'si' : 'domain';
    const initialColormap: ColormapId =
      saved.colormap === 'viridis' || saved.colormap === 'inferno' || saved.colormap === 'rdbu'
        ? saved.colormap
        : 'rdbu';

    this.state = {
      theme: initialTheme,
      lightingPreset: 'oppenheimer',
      fidelity: initialFidelity,
      scaleMode: 'schematic',
      unitSystem: initialUnitSystem,
      colormap: initialColormap,
      ghost: null,
      mystery: null,
      mode: 'home',
      experimentId: defaultExpId,
      paramsByExp,
      playing: true,
      executionMode: 'live',
      timeScale: 1.0,
      rightTab: 'controls',
      revealedSteps: 1,
      sidebarOpen: false, // Clean wide stage by default inside topic; toggleable via Themenliste button
      inspectorOpen: true,
      layerDrawerOpen: false,
      stageView: '3d',
      showAnnotations: false,
      layers: {
        detailLevel: 'standard',
        cutawayMode: 'auto',
        cutawaySlice: 0,
        ...LAYER_PRESETS.standard,
        hiddenVectorIds: [],
      },
      activeCameraPreset: 'overview',
      selectedVectorId: null,
      domainFilter: 'all',
      subtopicFilter: 'all',
      gradeFilter: 'all',
      relevanceFilter: 'all',
      librarySearch: '',
      libraryView: 'cards',
      mindmapSelectedId: defaultExpId,
      mindmapPathway: 'all',
      mindmapPrereqTrace: false,
      teachStage: 0,
      teachSubStep: 1,
      teachShowHint: false,
      completedTeachIds: Array.isArray(saved.completedTeachIds) ? saved.completedTeachIds : [],
      completedAbiIds: Array.isArray(saved.completedAbiIds) ? saved.completedAbiIds : [],
      teachQuizChoice: null,
      sandbox: { ...DEFAULT_SANDBOX_STATE },
      selectedFormulaId: defaultFormula?.id ?? 'em-querfeld',
      selectedSolveVar: defaultFormula?.variables[0]?.symbol ?? 'U_{\\text{y}}',
      formulaSearch: '',
      formulaDomainFilter: 'all',
      formulaScope: 'all',
      formulaTab: 'explain',
      formulaAbiturOnly: false,
      abiDomainFilter: 'all',
      abiTask: generateAbiTask('all'),
      abiShowSolution: false,
      cmdOpen: false,
    };
  }

  public get(): AppState {
    return this.state;
  }

  public getCurrentParams(): ParamValues {
    return this.state.paramsByExp[this.state.experimentId] ?? {};
  }

  /** Returns live experiment params augmented with model fidelity & hidden Mystery target (never written to paramsByExp). */
  public getEffectiveParams(): ParamValues {
    const base: ParamValues = {
      ...this.getCurrentParams(),
      __fidelity: this.state.fidelity,
    };
    const m = this.state.mystery;
    if (m && m.expId === this.state.experimentId) {
      base[m.hiddenParamKey] = m.targetValue;
    }
    return base;
  }

  public startMystery(expId = this.state.experimentId, seed = Date.now()): void {
    const def = MYSTERY_CHALLENGES[expId];
    const next = createMysteryChallenge(expId, seed);
    if (!def || !next) return;
    if (def.setupOverrides) {
      const prev = this.state.paramsByExp[expId] ?? {};
      this.update({
        mystery: next,
        paramsByExp: {
          ...this.state.paramsByExp,
          [expId]: { ...prev, ...def.setupOverrides },
        },
      });
    } else {
      this.update({ mystery: next });
    }
  }

  public submitMysteryEstimate(rawEstimate: string, rawUncertainty?: string): void {
    const cur = this.state.mystery;
    if (!cur || cur.expId !== this.state.experimentId) return;
    const res = evaluateMysteryEstimate(cur, rawEstimate, rawUncertainty);
    this.update({
      mystery: {
        ...cur,
        attempts: cur.attempts + 1,
        solved: cur.solved || res.ok,
        lastFeedback: res.feedback,
        lastOk: res.ok,
      },
    });
  }

  public stopMystery(): void {
    if (this.state.mystery) {
      this.update({ mystery: null });
    }
  }

  private snapshotNav(s: AppState): NavEntry {
    return {
      mode: s.mode,
      experimentId: s.experimentId,
      domainFilter: s.domainFilter,
      subtopicFilter: s.subtopicFilter,
      relevanceFilter: s.relevanceFilter,
      formulaScope: s.formulaScope,
      stageView: s.stageView,
    };
  }

  private navEquals(a: NavEntry, b: NavEntry): boolean {
    return (
      a.mode === b.mode &&
      a.experimentId === b.experimentId &&
      a.domainFilter === b.domainFilter &&
      a.subtopicFilter === b.subtopicFilter &&
      a.relevanceFilter === b.relevanceFilter &&
      a.formulaScope === b.formulaScope
    );
  }

  public canGoBack(): boolean {
    return this.navHistory.length > 0;
  }

  public goBack(): boolean {
    const prev = this.navHistory.pop();
    if (!prev) {
      // Fallback: if inside a topic/experiment with empty history, return to Themen
      if (this.state.mode !== 'home') {
        this.navigatingBack = true;
        try {
          this.update({ mode: this.state.mode === 'topics' ? 'home' : 'topics', sidebarOpen: false, layerDrawerOpen: false });
        } finally {
          this.navigatingBack = false;
        }
        return true;
      }
      return false;
    }
    this.navigatingBack = true;
    try {
      this.update({
        mode: prev.mode,
        experimentId: prev.experimentId,
        domainFilter: prev.domainFilter,
        subtopicFilter: prev.subtopicFilter,
        relevanceFilter: prev.relevanceFilter,
        formulaScope: prev.formulaScope,
        stageView: prev.stageView,
        sidebarOpen: false,
        layerDrawerOpen: false,
      });
    } finally {
      this.navigatingBack = false;
    }
    return true;
  }

  public stepExperiment(delta: -1 | 1): void {
    const curId = this.state.experimentId;
    const dom = this.state.domainFilter;
    const pool =
      dom !== 'all'
        ? EXPERIMENTS.filter((e) => e.domain === dom)
        : EXPERIMENTS;
    const list = pool.length > 1 ? pool : EXPERIMENTS;
    const idx = list.findIndex((e) => e.id === curId);
    const nextIdx = idx === -1 ? 0 : (idx + delta + list.length) % list.length;
    const target = list[nextIdx];
    if (target) {
      const subTab: TopicSubTab =
        this.state.mode === 'teach' || this.state.mode === 'formula' || this.state.mode === 'sandbox'
          ? this.state.mode
          : 'lab';
      this.selectExperiment(target.id, undefined, subTab);
    }
  }

  public update(patch: Partial<AppState>): void {
    const prevNav = this.snapshotNav(this.state);
    const changed = new Set<keyof AppState>(Object.keys(patch) as Array<keyof AppState>);
    this.state = { ...this.state, ...patch };
    if (!this.navigatingBack) {
      const nextNav = this.snapshotNav(this.state);
      if (!this.navEquals(prevNav, nextNav)) {
        const last = this.navHistory[this.navHistory.length - 1];
        if (!last || !this.navEquals(last, prevNav)) {
          this.navHistory.push(prevNav);
          if (this.navHistory.length > 40) this.navHistory.shift();
        }
      }
    }
    if (
      changed.has('theme') ||
      changed.has('fidelity') ||
      changed.has('unitSystem') ||
      changed.has('colormap') ||
      changed.has('completedTeachIds') ||
      changed.has('completedAbiIds')
    ) {
      savePersisted(this.state);
    }
    for (const l of this.listeners) {
      l(this.state, changed);
    }
  }

  public updateLayers(patch: Partial<VisualLayersState>): void {
    const next: VisualLayersState = { ...this.state.layers, ...patch };
    this.update({
      layers: next,
      showAnnotations: next.showAnnotations,
    });
  }

  public toggleVectorHidden(vectorId: string): void {
    const cur = this.state.layers.hiddenVectorIds;
    const exists = cur.includes(vectorId);
    const nextHidden = exists ? cur.filter((id) => id !== vectorId) : [...cur, vectorId];
    this.update({
      layers: { ...this.state.layers, hiddenVectorIds: nextHidden },
      selectedVectorId: exists ? this.state.selectedVectorId : null,
    });
  }

  public showAllVectors(): void {
    this.update({
      layers: { ...this.state.layers, hiddenVectorIds: [] },
    });
  }

  public applyDetailLevel(level: DetailLevel): void {
    this.updateLayers({
      detailLevel: level,
      ...LAYER_PRESETS[level],
      hiddenVectorIds: [],
    });
  }

  public setParam(key: string, value: number | string | boolean): void {
    const expId = this.state.experimentId;
    const prev = this.state.paramsByExp[expId] ?? {};
    this.update({
      paramsByExp: {
        ...this.state.paramsByExp,
        [expId]: { ...prev, [key]: value },
      },
    });
  }

  public applyParams(params: ParamValues): void {
    const expId = this.state.experimentId;
    const prev = this.state.paramsByExp[expId] ?? {};
    this.update({
      paramsByExp: {
        ...this.state.paramsByExp,
        [expId]: { ...prev, ...params },
      },
    });
  }

  public setExecutionMode(executionMode: ExecutionMode): void {
    this.update({
      executionMode,
      playing: executionMode === 'live',
    });
  }

  public selectExperiment(expId: string, presetParams?: ParamValues, subTab?: TopicSubTab): void {
    const aliases: Record<string, string> = {
      'th-car-brake': 'cap-car-highway',
      'app-ice-brake': 'cap-highspeed-train',
      'ast-rocket': 'cap-rocket-orbit',
      'th-greenhouse': 'cap-climate-albedo',
    };
    const resolvedId = EXPERIMENT_BY_ID[expId] ? expId : (aliases[expId] ?? expId);
    const spec = EXPERIMENT_BY_ID[resolvedId];
    if (!spec) return;
    expId = resolvedId;
    const nextParams = presetParams
      ? {
          ...this.state.paramsByExp,
          [expId]: { ...getDefaultParams(spec), ...presetParams },
        }
      : this.state.paramsByExp;

    const firstFormula = spec.formulas[0];
    const nextMode: AppMode =
      subTab ??
      (this.state.mode === 'teach' || this.state.mode === 'formula' || this.state.mode === 'sandbox'
        ? this.state.mode
        : 'lab');

    this.update({
      mode: nextMode,
      experimentId: expId,
      mindmapSelectedId: expId,
      sidebarOpen: false,
      paramsByExp: nextParams,
      rightTab: nextMode === 'lab' ? 'controls' : 'understand',
      revealedSteps: 1,
      teachStage: 0,
      teachSubStep: 1,
      teachShowHint: false,
      teachQuizChoice: null,
      stageView: '3d',
      activeCameraPreset: 'overview',
      selectedVectorId: null,
      ghost: null,
      mystery: null,
      layers: { ...this.state.layers, cutawaySlice: 0, hiddenVectorIds: [] },
      ...(firstFormula
        ? {
            selectedFormulaId: firstFormula.id,
            selectedSolveVar: firstFormula.variables[0]?.symbol ?? this.state.selectedSolveVar,
          }
        : {}),
      sandbox: {
        ...this.state.sandbox,
        ...(nextMode === 'sandbox'
          ? sandboxPresetForExperiment(expId, spec.domain)
          : { benchMode: inferBenchModeForDomain(spec.domain) }),
      },
    });
  }

  public openTopicSubTab(tab: TopicSubTab): void {
    const spec = EXPERIMENT_BY_ID[this.state.experimentId];
    const patch: Partial<AppState> = {
      mode: tab,
      selectedVectorId: null,
      rightTab: tab === 'lab' ? 'controls' : 'understand',
    };
    if (tab === 'formula' && spec?.formulas[0]) {
      const currentBelongs = spec.formulas.some((f) => f.id === this.state.selectedFormulaId);
      if (!currentBelongs) {
        patch.selectedFormulaId = spec.formulas[0].id;
        patch.selectedSolveVar = spec.formulas[0].variables[0]?.symbol ?? '';
      }
      patch.formulaScope = 'topic';
    }
    if (tab === 'sandbox' && spec) {
      patch.sandbox = {
        ...this.state.sandbox,
        ...sandboxPresetForExperiment(spec.id, spec.domain),
      };
    }
    this.update(patch);
  }

  public updateSandbox(patch: Partial<SandboxState>): void {
    this.update({ sandbox: { ...this.state.sandbox, ...patch } });
  }

  public markTeachCompleted(expId: string): void {
    if (this.state.completedTeachIds.includes(expId)) return;
    this.update({ completedTeachIds: [...this.state.completedTeachIds, expId] });
  }

  public markAbiCompleted(expId: string): void {
    if (this.state.completedAbiIds.includes(expId)) return;
    this.update({ completedAbiIds: [...this.state.completedAbiIds, expId] });
  }

  public subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

export const store = new AppStore();
