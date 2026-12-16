import { ACCENTS, THEMES } from '../design/tokens';
import { DOMAINS, EXPERIMENT_BY_ID, EXPERIMENTS } from '../physics/curriculum/catalog';
import { cleanTopicGroupLabel, isAbiturRelevant, isApplication, isCapstone, isCareer, isFoundation } from '../physics/curriculum/catalogTypes';
import {
  DOMAIN_ACCENTS,
  getConnectorsForExperiment,
  MINDMAP_LAYOUT,
  MINDMAP_PATHWAYS,
  PHYSICS_CONNECTORS,
  type PathwayId,
} from '../physics/curriculum/connectors';
import { store } from '../state/store';
import { renderDomainAnatomySvg, renderMindmapRigSvg } from './anatomy/domainInstruments';
import { escapeAttr, setSafeHtml } from './domSafe';
import { katexToHtml, renderRichMath } from './katexHelper';
import { renderLegalFooterHtml } from './legalUI';
import { animateSvgConnectorReveal, animateViewportPanZoom } from './motionChoreography';

interface PanZoomState {
  scale: number;
  tx: number;
  ty: number;
}

const pz: PanZoomState = { scale: 1.0, tx: 10, ty: 8 };
let isDragging = false;
let dragStartX = 0;
let dragStartY = 0;
let dragOrigTx = 0;
let dragOrigTy = 0;
let mmSearch = '';
let detachWindowDrag: (() => void) | null = null;
const SVG_NS = 'http://www.w3.org/2000/svg';

const NODE_W = 192;
const NODE_H = 48;

const DOMAIN_CLUSTERS = [
  { id: 'ef' as const, x: 46, w: 204, title: 'Mechanik' },
  { id: 'rel' as const, x: 316, w: 204, title: 'Relativitätstheorie' },
  { id: 'if1' as const, x: 616, w: 434, title: 'Elektrizität & Elektronik' },
  { id: 'if2' as const, x: 1136, w: 434, title: 'Wellen & Signale' },
  { id: 'if3' as const, x: 1656, w: 204, title: 'Quantenphysik' },
  { id: 'if4' as const, x: 1926, w: 204, title: 'Atom- & Kernphysik' },
  { id: 'thermo' as const, x: 2196, w: 204, title: 'Thermodynamik' },
  { id: 'astro' as const, x: 2466, w: 204, title: 'Astrophysik' },
  { id: 'aero' as const, x: 2736, w: 204, title: 'Strömung & Flugphysik' },
];

/** Converts brief LaTeX relation string into clean readable Unicode SVG text (zero raw backslashes). */
function relationToPlainSvg(raw: string): string {
  return raw
    .replace(/\$/g, '')
    .replace(/\\text\{([^}]+)\}/g, '$1')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '$1/$2')
    .replace(/\\vec\{([^}]+)\}/g, '$1')
    .replace(/\\to/g, '→')
    .replace(/\\leftrightarrow/g, '↔')
    .replace(/\\propto/g, '∝')
    .replace(/\\cdot/g, '·')
    .replace(/\\lambda/g, 'λ')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\Phi/g, 'Φ')
    .replace(/\\gamma/g, 'γ')
    .replace(/\\alpha/g, 'α')
    .replace(/\\beta/g, 'β')
    .replace(/\\theta/g, 'θ')
    .replace(/\\sin/g, 'sin')
    .replace(/\\psi/g, 'ψ')
    .replace(/\^\{([^}]+)\}/g, '$1')
    .replace(/_\{([^}]+)\}/g, '$1')
    .replace(/\\/g, '')
    .trim();
}

/**
 * Computes clean port-to-port SVG curve geometry connecting box borders
 * instead of node centers, avoiding box collisions for same-column vertical links.
 */
function routeConnectorEdge(
  p1: { x: number; y: number },
  p2: { x: number; y: number }
): { d: string; labelX: number; labelY: number } {
  const hw = NODE_W / 2;
  const hh = NODE_H / 2;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;

  // Same vertical column: direct vertical port if adjacent, otherwise clean side-gutter arc
  if (Math.abs(dx) < 35) {
    if (Math.abs(dy) < 165) {
      const dirY = dy >= 0 ? 1 : -1;
      const sy = p1.y + dirY * hh;
      const ey = p2.y - dirY * (hh + 6);
      return {
        d: `M ${p1.x} ${sy} L ${p2.x} ${ey}`,
        labelX: p1.x + 12,
        labelY: (sy + ey) * 0.5,
      };
    }
    // Arc around right margin of the column so intermediate cards stay untouched
    const side = p1.x > 2700 ? -1 : 1;
    const sx = p1.x + side * hw;
    const ex = p2.x + side * (hw + 6);
    const bow = side * Math.min(72, 34 + Math.abs(dy) * 0.08);
    return {
      d: `M ${sx} ${p1.y} C ${sx + bow} ${p1.y}, ${ex + bow} ${p2.y}, ${ex} ${p2.y}`,
      labelX: sx + bow * 0.78,
      labelY: (p1.y + p2.y) * 0.5,
    };
  }

  // Horizontal / cross-cluster link: exit right/left border cleanly into opposite border
  const dirX = dx >= 0 ? 1 : -1;
  const sx = p1.x + dirX * hw;
  const ex = p2.x - dirX * (hw + 6);
  const span = Math.abs(ex - sx);
  const handle = Math.max(36, Math.min(140, span * 0.44));
  const cx1 = sx + dirX * handle;
  const cx2 = ex - dirX * handle;

  // Cubic Bezier midpoint at t = 0.5
  const midX = 0.125 * sx + 0.375 * cx1 + 0.375 * cx2 + 0.125 * ex;
  const midY = 0.125 * p1.y + 0.375 * p1.y + 0.375 * p2.y + 0.125 * p2.y;

  return {
    d: `M ${sx} ${p1.y} C ${cx1} ${p1.y}, ${cx2} ${p2.y}, ${ex} ${p2.y}`,
    labelX: midX,
    labelY: midY,
  };
}

export function renderMindmapView(container: HTMLElement): void {
  const s = store.get();
  const theme = THEMES[s.theme];
  const selectedId = EXPERIMENT_BY_ID[s.mindmapSelectedId] ? s.mindmapSelectedId : 'em-braun';
  const pathway: PathwayId = s.mindmapPathway;
  const q = mmSearch.trim().toLowerCase();

  const connectedToSelected = new Set<string>([selectedId]);
  const selectedLinks = getConnectorsForExperiment(selectedId);
  for (const l of selectedLinks) connectedToSelected.add(l.targetId);

  const completedSet = new Set<string>([...s.completedTeachIds, ...s.completedAbiIds]);

  // Transitive prerequisite trace (BFS backwards along incoming PHYSICS_CONNECTORS)
  const prereqTrace = s.mindmapPrereqTrace;
  const prereqNodes = new Set<string>([selectedId]);
  const prereqEdgeKeys = new Set<string>();
  if (prereqTrace) {
    const queue: string[] = [selectedId];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const c of PHYSICS_CONNECTORS) {
        if (c.to === cur) {
          prereqEdgeKeys.add(`${c.from}->${c.to}`);
          if (!prereqNodes.has(c.from)) {
            prereqNodes.add(c.from);
            queue.push(c.from);
          }
        }
      }
    }
  }

  const visibleConnectors =
    pathway === 'all'
      ? PHYSICS_CONNECTORS
      : PHYSICS_CONNECTORS.filter((c) => c.pathway === pathway);

  const activePathwayNodes = new Set<string>();
  if (pathway !== 'all') {
    for (const c of visibleConnectors) {
      activePathwayNodes.add(c.from);
      activePathwayNodes.add(c.to);
    }
  }

  const searchMatches = q
    ? new Set(
        EXPERIMENTS.filter(
          (e) =>
            e.title.toLowerCase().includes(q) ||
            e.shortTitle.toLowerCase().includes(q) ||
            e.topicGroup.toLowerCase().includes(q)
        ).map((e) => e.id)
      )
    : null;

  const selExp = EXPERIMENT_BY_ID[selectedId];

  const renderInspectorContent = (inspectorEl: HTMLElement): void => {
    setSafeHtml(
      inspectorEl,
      `
      <div class="iso-plate mm-inspector-plate" id="mm-inspector-plate" tabindex="0" role="button" aria-label="${escapeAttr(selExp.shortTitle)} in Simulation öffnen">
        <div class="iso-plate-corners" aria-hidden="true">
          <span class="iso-plate-corner" data-corner="hint">${escapeAttr(DOMAINS.find((d) => d.id === selExp.domain)?.title ?? '')}</span>
        </div>
        ${renderDomainAnatomySvg(selExp.domain, 'mm-inspector-anatomy-svg')}
      </div>

      <div>
        <div class="badge-row" style="margin-bottom:6px;">
          <span class="badge">${DOMAINS.find((d) => d.id === selExp.domain)?.title ?? ''}</span>
          <span class="badge">${cleanTopicGroupLabel(selExp.topicGroup)}</span>
          ${
            isCapstone(selExp)
              ? '<span class="badge badge-capstone">Komplettsimulation</span>'
              : isCareer(selExp)
                ? '<span class="badge badge-career">Beruf / Praxis</span>'
              : isFoundation(selExp)
                ? '<span class="badge badge-found">Grundprinzip</span>'
                : isApplication(selExp)
                  ? '<span class="badge badge-app"><span class="app-dot"></span> Anwendungsbeispiel</span>'
                  : isAbiturRelevant(selExp)
                    ? '<span class="badge badge-abi"><span class="abi-dot"></span> Abiturrelevant</span>'
                    : '<span class="badge badge-ext"><span class="ext-dot"></span> Vertiefung</span>'
          }
        </div>
        <h2 style="font-size:15px;font-weight:600;line-height:1.3;">${renderRichMath(selExp.title)}</h2>
        <p style="font-size:12px;color:var(--text-secondary);margin-top:6px;">
          ${renderRichMath(selExp.understand.summary)}
        </p>
        <div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap;">
          <button class="icon-btn primary" id="mm-open-exp">Simulation öffnen</button>
          <button class="icon-btn" id="mm-open-formula">Formeln</button>
          <button class="icon-btn ${prereqTrace ? 'active-subtle' : ''}" id="mm-prereq-btn" title="Alle transitiven Voraussetzungen bis zu diesem Knoten markieren">Voraussetzungspfad${prereqTrace ? ` (${Math.max(0, prereqNodes.size - 1)})` : ''}</button>
        </div>
        ${completedSet.has(selectedId) ? '<div style="margin-top:6px;font-size:11px;color:var(--accent-forceEl);">Bereits im Lehrmodus oder Klausur-Trainer abgeschlossen</div>' : ''}
      </div>

      <div class="card">
        <div class="card-label">Formeln</div>
        ${selExp.formulas
          .slice(0, 3)
          .map(
            (f) => `<div class="formula-box">
            <div style="font-size:10.5px;color:var(--text-secondary);margin-bottom:3px;">${f.name}</div>
            ${katexToHtml(f.latex, true)}
          </div>`
          )
          .join('')}
      </div>

      <div class="card">
        <div class="card-label">Verbindungen (${selectedLinks.length})</div>
        ${
          selectedLinks.length === 0
            ? '<p style="font-size:12px;color:var(--text-muted);">Keine direkten Querverbindungen hinterlegt.</p>'
            : `<div class="connector-list">
                ${selectedLinks
                  .map((lnk) => {
                    const target = EXPERIMENT_BY_ID[lnk.targetId];
                    return `<button class="connector-link" data-mm-jump="${lnk.targetId}">
                      <div class="connector-link-top">
                        <span>${lnk.direction === 'out' ? '→' : '←'} ${target?.shortTitle ?? lnk.targetId}</span>
                      </div>
                      <div style="font-size:11.5px;color:var(--text-primary);">${renderRichMath(lnk.connector.relation)}</div>
                      <div class="connector-link-sub">${renderRichMath(lnk.connector.detail)}</div>
                    </button>`;
                  })
                  .join('')}
              </div>`
        }
      </div>
      ${renderLegalFooterHtml(true)}
    `
    );

    inspectorEl.querySelectorAll<HTMLButtonElement>('[data-mm-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        store.update({ mindmapSelectedId: btn.dataset.mmJump! });
      });
    });

    const openSelectedLab = () => {
      store.selectExperiment(selectedId, undefined, 'lab');
    };
    inspectorEl.querySelector('#mm-open-exp')?.addEventListener('click', openSelectedLab);
    const mmPlate = inspectorEl.querySelector('#mm-inspector-plate') as HTMLElement | null;
    mmPlate?.addEventListener('click', openSelectedLab);
    mmPlate?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openSelectedLab();
      }
    });

    inspectorEl.querySelector('#mm-open-formula')?.addEventListener('click', () => {
      const f = selExp.formulas[0];
      if (f) {
        store.update({
          mode: 'formula',
          selectedFormulaId: f.id,
          selectedSolveVar: f.variables[1]?.symbol ?? f.variables[0]?.symbol ?? '',
        });
      }
    });

    inspectorEl.querySelector('#mm-open-notes')?.addEventListener('click', () => {
      store.update({ mode: 'notes' });
    });

    inspectorEl.querySelector('#mm-prereq-btn')?.addEventListener('click', () => {
      store.update({ mindmapPrereqTrace: !store.get().mindmapPrereqTrace });
    });
  };

  const patchExistingGraph = (): boolean => {
    const graphSig = `${s.theme}|${pathway}|${completedSet.size}`;
    const existingSvg = container.querySelector('#mm-svg');
    const existingInspector = container.querySelector<HTMLElement>('#mm-inspector-aside');
    const fgGroup = container.querySelector<SVGGElement>('#mm-fg-edges');
    if (!existingSvg || !existingInspector || !fgGroup || container.dataset.mmGraphSig !== graphSig) {
      return false;
    }

    const prereqToolbarBtn = container.querySelector<HTMLButtonElement>('#mm-prereq-toolbar');
    if (prereqToolbarBtn) prereqToolbarBtn.classList.toggle('active', prereqTrace);

    // In-place patch of node opacity & selection highlight (ZERO DOMParser rebuild of 133 SVG nodes!)
    container.querySelectorAll<SVGGElement>('[data-mm-node]').forEach((g) => {
      const id = g.dataset.mmNode!;
      const exp = EXPERIMENT_BY_ID[id];
      if (!exp) return;
      const isSel = id === selectedId;
      const isConn = prereqTrace ? prereqNodes.has(id) : connectedToSelected.has(id);
      const inPathway = pathway === 'all' || activePathwayNodes.has(id);
      const matchesSearch = !searchMatches || searchMatches.has(id);
      const acc = ACCENTS[DOMAIN_ACCENTS[exp.domain]].hex;

      let opacity = 1;
      if (!matchesSearch) opacity = 0.2;
      else if (prereqTrace && !prereqNodes.has(id)) opacity = 0.18;
      else if (!inPathway) opacity = 0.22;
      else if (!isSel && !isConn && pathway === 'all') opacity = 0.72;
      g.style.opacity = String(opacity);

      const box = g.querySelector('.mm-node-box');
      if (box) {
        box.setAttribute('fill', isSel ? theme.bgElevated : theme.bgSurface);
        box.setAttribute('stroke', isSel ? acc : prereqTrace && isConn ? ACCENTS.electric.hex : isConn ? theme.borderStrong : theme.borderHairline);
        box.setAttribute('stroke-width', isSel ? '1.8' : prereqTrace && isConn ? '1.4' : '1');
      }
      const topLine = g.querySelector('.mm-node-top');
      if (topLine) {
        topLine.setAttribute('stroke', isSel ? acc : theme.borderStrong);
        topLine.setAttribute('stroke-opacity', isSel ? '0.55' : '0.25');
      }
      const titleEl = g.querySelector('.mm-node-title');
      if (titleEl) {
        titleEl.setAttribute('font-weight', isSel ? '600' : '500');
      }
    });

    // Replace only highlighted foreground edges via native SVG DOM
    fgGroup.replaceChildren();
    const edgePool = prereqTrace ? PHYSICS_CONNECTORS : visibleConnectors;
    for (const c of edgePool) {
      const active = prereqTrace ? prereqEdgeKeys.has(`${c.from}->${c.to}`) : c.from === selectedId || c.to === selectedId;
      if (!active) continue;
      const p1 = MINDMAP_LAYOUT[c.from];
      const p2 = MINDMAP_LAYOUT[c.to];
      if (!p1 || !p2) continue;
      const pMeta = MINDMAP_PATHWAYS.find((p) => p.id === c.pathway);
      const accentKey = prereqTrace ? 'electric' : pMeta?.accent ?? 'electric';
      const { d } = routeConnectorEdge(p1, p2);
      const pathEl = document.createElementNS(SVG_NS, 'path');
      pathEl.setAttribute('d', d);
      pathEl.setAttribute('fill', 'none');
      pathEl.setAttribute('stroke', ACCENTS[accentKey].hex);
      pathEl.setAttribute('stroke-opacity', '0.92');
      pathEl.setAttribute('stroke-width', '2.1');
      pathEl.setAttribute('marker-end', `url(#mm-arr-${accentKey})`);
      const titleNode = document.createElementNS(SVG_NS, 'title');
      titleNode.textContent = relationToPlainSvg(c.relation);
      pathEl.appendChild(titleNode);
      fgGroup.appendChild(pathEl);
    }

    renderInspectorContent(existingInspector);
    animateSvgConnectorReveal(fgGroup.querySelectorAll<SVGPathElement>('path'));
    return true;
  };

  if (patchExistingGraph()) {
    return;
  }

  container.dataset.mmGraphSig = `${s.theme}|${pathway}|${completedSet.size}`;

  // Continuous architectural progression rail & subtle column rails connecting all 9 disciplines
  const clusterHeadersSvg = `
    <line x1="46" y1="66" x2="2940" y2="66" stroke="${theme.borderHairline}" stroke-width="1" />
    ${DOMAIN_CLUSTERS.map((col, idx) => {
      const acc = ACCENTS[DOMAIN_ACCENTS[col.id]].hex;
      const next = DOMAIN_CLUSTERS[idx + 1];
      const bridge = next
        ? `<line x1="${col.x + col.w}" y1="54" x2="${next.x - 6}" y2="54" stroke="${theme.borderStrong}" stroke-dasharray="3 3" stroke-width="1" marker-end="url(#mm-arr-muted)" />
           <line x1="${Math.round((col.x + col.w + next.x) * 0.5)}" y1="74" x2="${Math.round((col.x + col.w + next.x) * 0.5)}" y2="1172" stroke="${theme.borderHairline}" stroke-opacity="0.55" stroke-width="1" />`
        : '';
      return `
        <g>
          <line x1="${col.x}" y1="54" x2="${col.x + col.w}" y2="54" stroke="${acc}" stroke-width="2" />
          <text x="${col.x}" y="42" fill="${theme.textMuted}" font-family="'JetBrains Mono', monospace" font-size="10.5">${String(idx + 1).padStart(2, '0')}</text>
          <text x="${col.x + 22}" y="42" fill="${theme.textPrimary}" font-family="'IBM Plex Sans', sans-serif" font-size="13" font-weight="600">${col.title}</text>
          ${bridge}
        </g>
      `;
    }).join('')}
  `;

  // Crisp arrowhead markers (one per accent + muted default)
  const markerColors: Array<{ id: string; color: string }> = [
    { id: 'muted', color: theme.borderStrong },
    { id: 'electric', color: ACCENTS.electric.hex },
    { id: 'forceEl', color: ACCENTS.forceEl.hex },
    { id: 'magnetic', color: ACCENTS.magnetic.hex },
    { id: 'lorentz', color: ACCENTS.lorentz.hex },
    { id: 'neutral', color: ACCENTS.neutral.hex },
  ];

  const defsSvg = `
    <defs>
      <pattern id="mm-dotgrid" width="28" height="28" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="0.9" fill="${theme.borderStrong}" fill-opacity="0.35" />
      </pattern>
      ${markerColors
        .map(
          (mc) => `<marker id="mm-arr-${mc.id}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 7 4 L 0 7 z" fill="${mc.color}" />
          </marker>`
        )
        .join('')}
    </defs>
  `;

  // Split edges into muted background layer and highlighted foreground layer (so focus paths never hide under grey wires)
  const bgEdges: string[] = [];
  const fgEdges: string[] = [];
  const fgEdgeLabels: string[] = [];

  for (const c of visibleConnectors) {
    const p1 = MINDMAP_LAYOUT[c.from];
    const p2 = MINDMAP_LAYOUT[c.to];
    if (!p1 || !p2) continue;
    const isHighlight = c.from === selectedId || c.to === selectedId;
    const pMeta = MINDMAP_PATHWAYS.find((p) => p.id === c.pathway);
    const accentKey = pMeta?.accent ?? 'electric';
    const { d, labelX, labelY } = routeConnectorEdge(p1, p2);

    if (isHighlight) {
      const stroke = ACCENTS[accentKey].hex;
      const tip = escapeAttr(`${relationToPlainSvg(c.relation)}`);
      fgEdges.push(
        `<path d="${d}" fill="none" stroke="${stroke}" stroke-opacity="0.92" stroke-width="2.1" marker-end="url(#mm-arr-${accentKey})"><title>${tip}</title></path>`
      );
      void labelX;
      void labelY;
    } else {
      const stroke = pathway !== 'all' ? ACCENTS[accentKey].hex : theme.borderStrong;
      const opacity = pathway !== 'all' ? 0.42 : 0.17;
      const marker = pathway !== 'all' ? `url(#mm-arr-${accentKey})` : 'url(#mm-arr-muted)';
      bgEdges.push(
        `<path d="${d}" fill="none" stroke="${stroke}" stroke-opacity="${opacity}" stroke-width="${pathway !== 'all' ? 1.3 : 1}" marker-end="${marker}" />`
      );
    }
  }

  const nodesSvg = EXPERIMENTS.map((exp) => {
    const pos = MINDMAP_LAYOUT[exp.id];
    if (!pos) return '';
    const isSel = exp.id === selectedId;
    const isConn = prereqTrace ? prereqNodes.has(exp.id) : connectedToSelected.has(exp.id);
    const inPathway = pathway === 'all' || activePathwayNodes.has(exp.id);
    const matchesSearch = !searchMatches || searchMatches.has(exp.id);
    const acc = ACCENTS[DOMAIN_ACCENTS[exp.domain]].hex;
    const app = isApplication(exp);
    const capstone = isCapstone(exp);
    const abi = isAbiturRelevant(exp);
    const done = completedSet.has(exp.id);

    let opacity = 1;
    if (!matchesSearch) opacity = 0.2;
    else if (prereqTrace && !prereqNodes.has(exp.id)) opacity = 0.18;
    else if (!inPathway) opacity = 0.22;
    else if (!isSel && !isConn && pathway === 'all') opacity = 0.72;

    const cleanSub = cleanTopicGroupLabel(exp.topicGroup);
    const subLimit = abi ? 21 : 27;
    const subText = cleanSub.length > subLimit ? `${cleanSub.slice(0, subLimit - 1)}…` : cleanSub;
    const titleText = exp.shortTitle.length > 26 ? `${exp.shortTitle.slice(0, 25)}…` : exp.shortTitle;

    return `
      <g class="mm-node" data-mm-node="${exp.id}" transform="translate(${pos.x - NODE_W / 2}, ${pos.y - NODE_H / 2})" style="cursor:pointer;opacity:${opacity};">
        <rect class="mm-node-box" width="${NODE_W}" height="${NODE_H}" rx="4"
          fill="${isSel ? theme.bgElevated : theme.bgSurface}"
          stroke="${isSel ? acc : isConn ? theme.borderStrong : theme.borderHairline}"
          stroke-width="${isSel ? 1.8 : 1}" />
        <line class="mm-node-top" x1="4" y1="0.8" x2="${NODE_W - 4}" y2="0.8" stroke="${isSel ? acc : theme.borderStrong}" stroke-opacity="${isSel ? 0.55 : 0.25}" stroke-width="0.9" />
        <rect x="0" y="0" width="3.5" height="${NODE_H}" rx="1.5" fill="${acc}" />
        <text class="mm-node-title" x="13" y="20" fill="${theme.textPrimary}" font-family="'IBM Plex Sans', sans-serif" font-size="12" font-weight="${isSel ? 600 : 500}">
          ${escapeAttr(titleText)}
        </text>
        ${
          done
            ? `<g transform="translate(${NODE_W - 18}, 9)" aria-label="Abgeschlossen"><circle cx="5" cy="5" r="5" fill="${ACCENTS.forceEl.hex}" fill-opacity="0.18" stroke="${ACCENTS.forceEl.hex}" stroke-width="1"/><path d="M2.6 5.2L4.3 6.8L7.4 3.4" fill="none" stroke="${ACCENTS.forceEl.hex}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></g>`
            : ''
        }
        <text x="13" y="37" fill="${theme.textMuted}" font-family="'IBM Plex Sans', sans-serif" font-size="10">
          ${escapeAttr(subText)}
        </text>
        ${
          capstone
            ? `<text x="${NODE_W - 11}" y="37" text-anchor="end" fill="${ACCENTS.electric.hex}" font-family="'JetBrains Mono', monospace" font-size="8.5">Komplett</text>`
            : app
              ? `<g transform="translate(${NODE_W - 64}, 31)">
                   <polygon points="3,0 6,3 3,6 0,3" fill="${ACCENTS.motion.hex}" />
                   <text x="9" y="5.5" fill="${theme.textSecondary}" font-family="'JetBrains Mono', monospace" font-size="8.5">Anwendung</text>
                 </g>`
              : abi
                ? `<circle cx="${NODE_W - 13}" cy="34" r="3" fill="${ACCENTS.electric.hex}" />`
                : `<text x="${NODE_W - 11}" y="37" text-anchor="end" fill="${theme.textMuted}" font-family="'JetBrains Mono', monospace" font-size="8.5">Vertiefung</text>`
        }
      </g>
    `;
  }).join('');

  setSafeHtml(
    container,
    `
    <div class="mindmap-stage-col iso">
      <div class="mindmap-toolbar">
        <div class="mindmap-filter-row">
          <div class="mm-rig-emblem" aria-hidden="true">${renderMindmapRigSvg('mm-rig-emblem-svg')}</div>
          <input id="mm-search-input" class="search-input" style="width:180px;padding:3px 8px;font-size:11.5px;" type="search" placeholder="Knoten suchen" value="${escapeAttr(mmSearch)}" />
          ${MINDMAP_PATHWAYS.map(
            (p) =>
              `<button class="chip ${pathway === p.id ? 'active' : ''}" data-mm-pathway="${p.id}">${p.label}</button>`
          ).join('')}
          <button class="chip ${prereqTrace ? 'active' : ''}" id="mm-prereq-toolbar" title="Voraussetzungspfad bis zum gewählten Thema hervorheben">Voraussetzungspfad</button>
          ${completedSet.size > 0 ? `<span class="badge" title="Abgeschlossene Themen (Lehrmodus / Klausur)">${completedSet.size}/${EXPERIMENTS.length}</span>` : ''}
        </div>
        <div class="tool-segment" style="flex-shrink:0;">
          <button class="seg-btn" id="mm-zoom-out" aria-label="Rauszoomen">−</button>
          <span class="zoom-pct" id="mm-zoom-pct">${Math.round(pz.scale * 100)}%</span>
          <button class="seg-btn" id="mm-zoom-in" aria-label="Reinzoomen">+</button>
          <button class="seg-btn" id="mm-zoom-fit">Übersicht</button>
        </div>
      </div>

      <div class="mindmap-canvas-wrap" id="mm-canvas-wrap">
        <svg class="mindmap-svg" id="mm-svg" viewBox="20 12 2960 1220" preserveAspectRatio="xMidYMin meet">
          ${defsSvg}
          <rect x="0" y="0" width="3020" height="1260" fill="url(#mm-dotgrid)" />
          <g id="mm-viewport-g" transform="translate(${pz.tx}, ${pz.ty}) scale(${pz.scale})">
            ${clusterHeadersSvg}
            <g id="mm-bg-edges">${bgEdges.join('')}</g>
            ${nodesSvg}
            <g id="mm-fg-edges">${fgEdges.join('')}</g>
            ${fgEdgeLabels.join('')}
          </g>
        </svg>
        <div class="mm-minimap" id="mm-minimap" title="Übersicht: Klicken zum Springen">
          <svg viewBox="0 0 300 124" width="144" height="60" aria-hidden="true">
            <rect x="0" y="0" width="300" height="124" fill="var(--bg-recessed)" stroke="var(--border-hairline)" />
            <rect id="mm-minimap-vp" x="2" y="2" width="90" height="44" fill="none" stroke="var(--accent-ui)" stroke-width="1.5" />
          </svg>
        </div>
      </div>
    </div>

    <aside class="mindmap-inspector iso" id="mm-inspector-aside"></aside>
  `
  );

  const inspectorAside = container.querySelector<HTMLElement>('#mm-inspector-aside');
  if (inspectorAside) {
    renderInspectorContent(inspectorAside);
  }

  const searchInp = container.querySelector('#mm-search-input') as HTMLInputElement | null;
  searchInp?.addEventListener('input', () => {
    const pos = searchInp.selectionStart ?? searchInp.value.length;
    mmSearch = searchInp.value;
    const hit = EXPERIMENTS.find(
      (e) =>
        mmSearch.trim() &&
        (e.shortTitle.toLowerCase().includes(mmSearch.trim().toLowerCase()) ||
          e.title.toLowerCase().includes(mmSearch.trim().toLowerCase()))
    );
    if (hit) {
      store.update({ mindmapSelectedId: hit.id });
    } else {
      renderMindmapView(container);
    }
    const nextInp = container.querySelector('#mm-search-input') as HTMLInputElement | null;
    if (nextInp) {
      nextInp.focus();
      nextInp.setSelectionRange(pos, pos);
    }
  });

  const vpG = container.querySelector('#mm-viewport-g') as SVGGElement | null;
  const pctEl = container.querySelector('#mm-zoom-pct');
  let rafScheduled = false;
  const flushTransform = () => {
    rafScheduled = false;
    if (vpG) vpG.setAttribute('transform', `translate(${pz.tx.toFixed(1)}, ${pz.ty.toFixed(1)}) scale(${pz.scale.toFixed(3)})`);
    if (pctEl) pctEl.textContent = `${Math.round(pz.scale * 100)}%`;
  };
  const applyTransform = () => {
    if (rafScheduled) return;
    rafScheduled = true;
    requestAnimationFrame(flushTransform);
  };

  container.querySelectorAll<HTMLButtonElement>('[data-mm-pathway]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.update({ mindmapPathway: btn.dataset.mmPathway as PathwayId });
    });
  });

  container.querySelector('#mm-prereq-toolbar')?.addEventListener('click', () => {
    store.update({ mindmapPrereqTrace: !store.get().mindmapPrereqTrace });
  });

  container.querySelector('#mm-zoom-in')?.addEventListener('click', () => {
    animateViewportPanZoom(pz, { scale: Math.min(2.2, pz.scale * 1.18) }, applyTransform);
  });
  container.querySelector('#mm-zoom-out')?.addEventListener('click', () => {
    animateViewportPanZoom(pz, { scale: Math.max(0.5, pz.scale / 1.18) }, applyTransform);
  });
  container.querySelector('#mm-zoom-fit')?.addEventListener('click', () => {
    animateViewportPanZoom(pz, { scale: 1.0, tx: 10, ty: 8 }, applyTransform);
  });

  animateSvgConnectorReveal(container.querySelectorAll<SVGPathElement>('#mm-fg-edges path'));

  const wrap = container.querySelector('#mm-canvas-wrap') as HTMLElement | null;
  if (wrap) {
    wrap.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.1 : 0.91;
        pz.scale = Math.max(0.5, Math.min(2.2, pz.scale * factor));
        applyTransform();
      },
      { passive: false }
    );
    wrap.addEventListener('mousedown', (e) => {
      if ((e.target as Element).closest('[data-mm-node]')) return;
      isDragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragOrigTx = pz.tx;
      dragOrigTy = pz.ty;
    });
    const onMove = (e: MouseEvent) => {
      if (!isDragging) return;
      pz.tx = dragOrigTx + (e.clientX - dragStartX) * 1.35;
      pz.ty = dragOrigTy + (e.clientY - dragStartY) * 1.35;
      applyTransform();
    };
    const onUp = () => {
      isDragging = false;
    };
    detachWindowDrag?.();
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('blur', onUp);
    detachWindowDrag = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('blur', onUp);
    };

    // iPad / Touch: 1-finger pan + 2-finger pinch-to-zoom (preserving node tap)
    let touchPanning = false;
    let pinchStartDist = 0;
    let pinchStartScale = pz.scale;
    const distBetween = (t1: Touch, t2: Touch) => Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

    wrap.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length === 2) {
          touchPanning = false;
          pinchStartDist = distBetween(e.touches[0], e.touches[1]);
          pinchStartScale = pz.scale;
        } else if (e.touches.length === 1 && !(e.target as Element).closest('[data-mm-node]')) {
          touchPanning = true;
          dragStartX = e.touches[0].clientX;
          dragStartY = e.touches[0].clientY;
          dragOrigTx = pz.tx;
          dragOrigTy = pz.ty;
        }
      },
      { passive: true }
    );
    wrap.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length === 2 && pinchStartDist > 10) {
          e.preventDefault();
          const ratio = distBetween(e.touches[0], e.touches[1]) / pinchStartDist;
          pz.scale = Math.max(0.5, Math.min(2.2, pinchStartScale * ratio));
          applyTransform();
        } else if (e.touches.length === 1 && touchPanning) {
          e.preventDefault();
          pz.tx = dragOrigTx + (e.touches[0].clientX - dragStartX) * 1.45;
          pz.ty = dragOrigTy + (e.touches[0].clientY - dragStartY) * 1.45;
          applyTransform();
        }
      },
      { passive: false }
    );
    const endTouch = () => {
      touchPanning = false;
      pinchStartDist = 0;
    };
    wrap.addEventListener('touchend', endTouch);
    wrap.addEventListener('touchcancel', endTouch);
  }

  container.querySelectorAll<SVGGElement>('[data-mm-node]').forEach((g) => {
    g.addEventListener('click', () => {
      const id = g.dataset.mmNode!;
      store.update({ mindmapSelectedId: id });
    });
    g.addEventListener('dblclick', () => {
      const id = g.dataset.mmNode!;
      store.selectExperiment(id, undefined, 'lab');
    });
  });
}
