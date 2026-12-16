import type { ColormapId, ThemeId } from '../design/tokens';
import { EXPERIMENT_BY_ID, getDefaultParams } from '../physics/curriculum/catalog';
import type { ModelFidelity, ScaleMode, UnitSystem } from '../physics/siUnits';
import type { ParamValues } from '../physics/simulations/types';
import { store, type AppMode, type AppState, type StageViewMode } from './store';

const VALID_MODES: readonly AppMode[] = [
  'home',
  'topics',
  'lab',
  'mindmap',
  'sandbox',
  'formula',
  'teach',
  'abi',
];
const VALID_THEMES: readonly ThemeId[] = ['obsidian', 'daylight', 'okabe-ito', 'projector'];
const VALID_COLORMAPS: readonly ColormapId[] = ['rdbu', 'viridis', 'inferno'];

export interface ParsedHashState {
  patch: Partial<AppState>;
  expId?: string;
  expParams?: ParamValues;
}

/**
 * Serializes active app state into a compact, shareable URL hash fragment.
 * Only non-default parameters are encoded so deep-links and offline QR codes stay concise.
 */
export function serializeAppStateToHash(state: AppState): string {
  const qs = new URLSearchParams();
  qs.set('mode', state.mode);

  const isExpMode =
    state.mode === 'lab' ||
    state.mode === 'teach' ||
    state.mode === 'sandbox' ||
    (state.mode === 'formula' && state.formulaScope === 'topic');

  if (isExpMode && state.experimentId && EXPERIMENT_BY_ID[state.experimentId]) {
    qs.set('exp', state.experimentId);
    if (state.stageView === '2d') qs.set('view', '2d');
    if (state.fidelity !== 'ideal') qs.set('fidelity', state.fidelity);
    if (state.unitSystem !== 'domain') qs.set('unit', state.unitSystem);
    if (state.scaleMode !== 'schematic') qs.set('scale', state.scaleMode);
    if (state.colormap !== 'rdbu') qs.set('cmap', state.colormap);

    const spec = EXPERIMENT_BY_ID[state.experimentId];
    const defaults = getDefaultParams(spec);
    const cur = state.paramsByExp[state.experimentId] ?? defaults;
    const diffs: string[] = [];
    for (const p of spec.params) {
      const val = cur[p.key];
      if (val === undefined || val === defaults[p.key]) continue;
      if (typeof val === 'number') {
        if (Math.abs(val - Number(defaults[p.key])) < 1e-6) continue;
        diffs.push(`${encodeURIComponent(p.key)}:${Number(val.toFixed(4))}`);
      } else if (typeof val === 'boolean') {
        diffs.push(`${encodeURIComponent(p.key)}:${val ? '1' : '0'}`);
      } else {
        diffs.push(`${encodeURIComponent(p.key)}:${encodeURIComponent(String(val))}`);
      }
    }
    if (diffs.length > 0) {
      qs.set('p', diffs.join(','));
    }
  } else if (state.mode === 'topics' && state.domainFilter !== 'all') {
    qs.set('dom', state.domainFilter);
  } else if (state.mode === 'mindmap' && state.mindmapSelectedId) {
    qs.set('exp', state.mindmapSelectedId);
  }

  if (state.theme !== 'obsidian') {
    qs.set('theme', state.theme);
  }

  return `#${qs.toString()}`;
}

/**
 * Parses a URL hash fragment back into a validated state patch + typed experiment parameters.
 * Rejects unknown modes, experiments, or parameter keys safely.
 */
export function parseHashToStatePatch(rawHash: string): ParsedHashState | null {
  const clean = rawHash.replace(/^#/, '').trim();
  if (!clean || !clean.includes('=')) return null;

  const qs = new URLSearchParams(clean);
  const patch: Partial<AppState> = {};

  const modeRaw = qs.get('mode') as AppMode | null;
  if (modeRaw && VALID_MODES.includes(modeRaw)) {
    patch.mode = modeRaw;
    if (modeRaw === 'formula' && !qs.has('exp')) {
      patch.formulaScope = 'all';
    }
  }

  const themeRaw = qs.get('theme') as ThemeId | null;
  if (themeRaw && VALID_THEMES.includes(themeRaw)) {
    patch.theme = themeRaw;
  }

  const viewRaw = qs.get('view') as StageViewMode | null;
  if (viewRaw === '2d' || viewRaw === '3d') {
    patch.stageView = viewRaw;
  } else if (qs.has('exp')) {
    patch.stageView = '3d';
  }

  const fidRaw = qs.get('fidelity') as ModelFidelity | null;
  if (fidRaw === 'ideal' || fidRaw === 'real') {
    patch.fidelity = fidRaw;
  }

  const unitRaw = qs.get('unit') as UnitSystem | null;
  if (unitRaw === 'domain' || unitRaw === 'si') {
    patch.unitSystem = unitRaw;
  }

  const scaleRaw = qs.get('scale') as ScaleMode | null;
  if (scaleRaw === 'schematic' || scaleRaw === 'trueScale') {
    patch.scaleMode = scaleRaw;
  }

  const cmapRaw = qs.get('cmap') as ColormapId | null;
  if (cmapRaw && VALID_COLORMAPS.includes(cmapRaw)) {
    patch.colormap = cmapRaw;
  }

  const domRaw = qs.get('dom');
  if (domRaw) {
    patch.domainFilter = domRaw as AppState['domainFilter'];
  }

  const expId = qs.get('exp') ?? undefined;
  let expParams: ParamValues | undefined;
  if (expId && EXPERIMENT_BY_ID[expId]) {
    const spec = EXPERIMENT_BY_ID[expId];
    patch.experimentId = expId;
    patch.mindmapSelectedId = expId;
    if (patch.mode === 'formula') {
      patch.formulaScope = 'topic';
    }

    const pRaw = qs.get('p');
    if (pRaw) {
      const parsedParams: ParamValues = {};
      for (const pair of pRaw.split(',')) {
        const colon = pair.indexOf(':');
        if (colon <= 0) continue;
        const key = decodeURIComponent(pair.slice(0, colon));
        const valStr = decodeURIComponent(pair.slice(colon + 1));
        const def = spec.params.find((d) => d.key === key);
        if (!def) continue;
        if (def.kind === 'range') {
          const n = Number(valStr);
          if (Number.isFinite(n)) {
            const lo = typeof def.min === 'number' ? def.min : -Infinity;
            const hi = typeof def.max === 'number' ? def.max : Infinity;
            parsedParams[key] = Math.max(lo, Math.min(hi, n));
          }
        } else if (def.kind === 'toggle') {
          parsedParams[key] = valStr === '1' || valStr === 'true';
        } else if (def.kind === 'select') {
          if (!def.options || def.options.some((o) => o.value === valStr)) {
            parsedParams[key] = valStr;
          }
        }
      }
      if (Object.keys(parsedParams).length > 0) {
        expParams = parsedParams;
      }
    }
  }

  return Object.keys(patch).length > 0 || expParams ? { patch, expId, expParams } : null;
}

/**
 * Bidirectional synchronization between store and window.location.hash.
 * Restores state on F5 reload and responds cleanly to browser Back/Forward (popstate / hashchange).
 */
export function initUrlStateSync(): () => void {
  if (typeof window === 'undefined') return () => {};

  let applyingFromHash = false;
  let lastHash = '';

  const applyCurrentHash = () => {
    const parsed = parseHashToStatePatch(window.location.hash);
    if (!parsed) return;
    applyingFromHash = true;
    try {
      const cur = store.get();
      const nextPatch: Partial<AppState> = { ...parsed.patch };
      if (parsed.expId && parsed.expParams) {
        const spec = EXPERIMENT_BY_ID[parsed.expId];
        if (spec) {
          nextPatch.paramsByExp = {
            ...cur.paramsByExp,
            [parsed.expId]: {
              ...getDefaultParams(spec),
              ...parsed.expParams,
            },
          };
        }
      }
      store.update(nextPatch);
      lastHash = window.location.hash;
    } finally {
      applyingFromHash = false;
    }
  };

  // Restore initial deep-link on startup / F5 reload
  applyCurrentHash();

  let writeTimer: number | null = null;
  const unsub = store.subscribe((s, changed) => {
    if (applyingFromHash) return;
    const isNavChange = changed.has('mode') || changed.has('experimentId');
    const nextHash = serializeAppStateToHash(s);
    if (nextHash === lastHash) return;

    const commitHash = () => {
      lastHash = nextHash;
      try {
        if (isNavChange) {
          window.history.pushState(null, '', nextHash);
        } else {
          window.history.replaceState(null, '', nextHash);
        }
      } catch {
        // Ignore restricted history APIs (e.g. sandboxed iframes)
      }
    };

    if (isNavChange) {
      if (writeTimer !== null) {
        window.clearTimeout(writeTimer);
        writeTimer = null;
      }
      commitHash();
    } else {
      if (writeTimer !== null) window.clearTimeout(writeTimer);
      writeTimer = window.setTimeout(() => {
        writeTimer = null;
        commitHash();
      }, 160);
    }
  });

  const onHashOrPop = () => {
    if (window.location.hash === lastHash) return;
    applyCurrentHash();
  };
  window.addEventListener('hashchange', onHashOrPop);
  window.addEventListener('popstate', onHashOrPop);

  return () => {
    unsub();
    if (writeTimer !== null) window.clearTimeout(writeTimer);
    window.removeEventListener('hashchange', onHashOrPop);
    window.removeEventListener('popstate', onHashOrPop);
  };
}
