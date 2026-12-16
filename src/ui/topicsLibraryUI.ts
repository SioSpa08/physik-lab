import { ACCENTS } from '../design/tokens';
import { DOMAINS, EXPERIMENTS, getExperimentsByDomain } from '../physics/curriculum/catalog';
import {
  cleanTopicGroupLabel,
  inferGradeFromDomain,
  isAbiturRelevant,
  isApplication,
  isCapstone,
  isCareer,
  isFoundation,
  type DomainId,
  type ExperimentSpec,
  type GradeLevel,
  type RelevanceFilter,
} from '../physics/curriculum/catalogTypes';
import { DOMAIN_ACCENTS } from '../physics/curriculum/connectors';
import { store, type TopicSubTab } from '../state/store';
import { escapeAttr, setSafeHtml } from './domSafe';
import { getDomainFigCode, renderDomainAnatomySvg } from './anatomy/domainInstruments';
import { katexToHtml, renderRichMath } from './katexHelper';
import { renderLegalFooterHtml } from './legalUI';
import { renderExperimentThumbnailSvg } from './simThumbnails';

function renderExperimentCard(exp: ExperimentSpec): string {
  const expGrade = exp.grade ?? inferGradeFromDomain(exp.domain);
  const acc = ACCENTS[DOMAIN_ACCENTS[exp.domain]].hex;
  const keyFormula = exp.formulas[0];
  const app = isApplication(exp);
  const found = isFoundation(exp);
  const career = isCareer(exp);
  const capstone = isCapstone(exp);
  const abi = isAbiturRelevant(exp);
  const linkedPills =
    capstone && exp.linkedDomains && exp.linkedDomains.length > 0
      ? `<div class="capstone-domain-pills">${exp.linkedDomains
          .map((dId) => {
            const dMeta = DOMAINS.find((d) => d.id === dId);
            const dAcc = ACCENTS[DOMAIN_ACCENTS[dId]].hex;
            return `<span class="capstone-domain-chip" style="border-left-color:${dAcc};">${dMeta?.code ?? dId}</span>`;
          })
          .join('')}</div>`
      : '';

  return `
    <article class="sim-card ${capstone ? 'is-capstone' : app ? 'is-application' : abi ? '' : 'is-extension'}" data-open-exp="${exp.id}" tabindex="0" role="button" aria-label="${escapeAttr(exp.shortTitle)} öffnen" style="--dom-accent:${acc};">
      <div class="sim-card-thumb" style="border-top:2px solid ${acc};">
        <span class="sim-fig-index" aria-hidden="true">FIG ${String(EXPERIMENTS.indexOf(exp) + 1).padStart(3, '0')}</span>
        ${renderExperimentThumbnailSvg(exp.id)}
        <div class="sim-card-thumb-badges">
          ${
            capstone
              ? '<span class="badge badge-capstone" title="Übergreifende Komplettsimulation">Komplettsimulation</span>'
              : career
                ? '<span class="badge badge-career" title="Berufsspezifische Physik (Luft- & Raumfahrt)">Beruf / Praxis</span>'
                : found
                  ? '<span class="badge badge-found" title="Intuitives Grundprinzip">Grundprinzip</span>'
                  : app
                    ? '<span class="badge badge-app" title="Anwendungsbeispiel aus Technik & Alltag"><span class="app-dot"></span> Anwendung</span>'
                    : abi
                      ? '<span class="abi-dot-badge" title="Abiturrelevant"><span class="abi-dot"></span></span>'
                      : '<span class="badge badge-ext" title="Vertiefung (nicht abiturrelevant)"><span class="ext-dot"></span> Vertiefung</span>'
          }
          <span class="badge">${expGrade}</span>
        </div>
      </div>
      <div class="sim-card-body">
        <h3 class="sim-card-title">${renderRichMath(exp.shortTitle)}</h3>
        ${linkedPills}
        <p class="sim-card-desc">${renderRichMath(exp.understand.summary)}</p>
        ${
          keyFormula
            ? `<div class="sim-card-formula">${katexToHtml(keyFormula.latex, false)}</div>`
            : ''
        }
      </div>
      <div class="sim-card-footer-clean">
        <button class="sim-card-action primary" data-launch-exp="${exp.id}" data-launch-tab="lab">Öffnen</button>
        ${
          capstone
            ? `<button class="sim-card-action" data-launch-mindmap="${exp.id}">Knoten-Pfad</button>`
            : `<button class="sim-card-action" data-launch-exp="${exp.id}" data-launch-tab="teach">Lehrmodus</button>`
        }
      </div>
    </article>
  `;
}

function renderExperimentRow(exp: ExperimentSpec): string {
  const expGrade = exp.grade ?? inferGradeFromDomain(exp.domain);
  const acc = ACCENTS[DOMAIN_ACCENTS[exp.domain]].hex;
  const keyFormula = exp.formulas[0];
  const app = isApplication(exp);
  const found = isFoundation(exp);
  const career = isCareer(exp);
  const abi = isAbiturRelevant(exp);

  return `
    <div class="sim-list-row" data-open-exp="${exp.id}" tabindex="0" role="button" aria-label="${escapeAttr(exp.shortTitle)} öffnen" style="--dom-accent:${acc};">
      <div class="sim-list-main">
        <div class="sim-list-title-row">
          ${
            app
              ? '<span class="app-dot" title="Anwendungsbeispiel"></span>'
              : abi
                ? '<span class="abi-dot" title="Abiturrelevant"></span>'
                : '<span class="ext-dot" title="Vertiefung / Grundprinzip"></span>'
          }
          <span class="sim-list-title">${renderRichMath(exp.shortTitle)}</span>
          <span class="sim-list-grade">${expGrade}</span>
          ${
            career
              ? '<span class="career-pill">Beruf / Praxis</span>'
              : found
                ? '<span class="found-pill">Grundprinzip</span>'
                : app
                  ? '<span class="app-pill">Anwendung</span>'
                  : !abi
                    ? '<span class="ext-pill">Vertiefung</span>'
                    : ''
          }
        </div>
        <span class="sim-list-sub">${cleanTopicGroupLabel(exp.topicGroup)}</span>
      </div>
      <div class="sim-list-formula">${keyFormula ? katexToHtml(keyFormula.latex, false) : ''}</div>
      <div class="sim-list-actions">
        <button class="text-link-btn" data-launch-exp="${exp.id}" data-launch-tab="lab">Simulation</button>
        <button class="text-link-btn" data-launch-exp="${exp.id}" data-launch-tab="teach">Lehrmodus</button>
      </div>
    </div>
  `;
}

export function renderTopicsLibrary(container: HTMLElement): void {
  const s = store.get();
  const grade = s.gradeFilter;
  const domain = s.domainFilter;
  const subtopic = s.subtopicFilter;
  const relFilter = s.relevanceFilter;
  const viewMode = s.libraryView;
  const q = s.librarySearch.trim().toLowerCase();

  const matchesFilter = (exp: ExperimentSpec): boolean => {
    const expGrade = exp.grade ?? inferGradeFromDomain(exp.domain);
    const app = isApplication(exp);
    const capstone = isCapstone(exp);
    const found = isFoundation(exp);
    const abi = isAbiturRelevant(exp);
    if (grade !== 'all' && expGrade !== grade) return false;
    if (relFilter === 'abi' && !abi) return false;
    if (relFilter === 'foundation' && !found) return false;
    if (relFilter === 'extension' && (abi || app || capstone || found)) return false;
    if (relFilter === 'application' && !app) return false;
    if (relFilter === 'capstone' && !capstone) return false;
    if (domain !== 'all' && exp.domain !== domain && !(capstone && exp.linkedDomains?.includes(domain))) return false;
    if (subtopic !== 'all') {
      if (subtopic === '__applications__') {
        if (!app) return false;
      } else if (exp.topicGroup !== subtopic || app) {
        return false;
      }
    }
    if (!q) return true;
    const hay = `${exp.title} ${exp.shortTitle} ${exp.topicGroup} ${capstone ? 'capstone kombi mission cross-domain' : ''} ${app ? 'anwendung anwendungsbeispiel alltag technik' : ''} ${exp.understand.summary} ${exp.experimentsList.join(' ')} ${exp.formulas.map((f) => f.name).join(' ')}`.toLowerCase();
    return hay.includes(q);
  };

  const filtered = EXPERIMENTS.filter(matchesFilter);
  const abiCount = EXPERIMENTS.filter((e) => isAbiturRelevant(e)).length;
  const foundCount = EXPERIMENTS.filter((e) => isFoundation(e)).length;
  const appCount = EXPERIMENTS.filter((e) => isApplication(e)).length;
  const capstoneCount = EXPERIMENTS.filter((e) => isCapstone(e)).length;
  const extCount = EXPERIMENTS.length - abiCount - foundCount - appCount - capstoneCount;

  // Subtopic links only when a specific physics discipline is selected
  const activeDomainItems =
    domain !== 'all'
      ? getExperimentsByDomain(domain).filter((exp) => {
          const g = exp.grade ?? inferGradeFromDomain(exp.domain);
          const app = isApplication(exp);
          const found = isFoundation(exp);
          const abi = isAbiturRelevant(exp);
          if (grade !== 'all' && g !== grade) return false;
          if (relFilter === 'abi' && !abi) return false;
          if (relFilter === 'foundation' && !found) return false;
          if (relFilter === 'extension' && (abi || app || found)) return false;
          if (relFilter === 'application' && !app) return false;
          return true;
        })
      : [];
  const activeDomainSubtopics = Array.from(
    new Set(activeDomainItems.filter((e) => !isApplication(e)).map((e) => e.topicGroup))
  );
  const activeDomainHasApps = activeDomainItems.some((e) => isApplication(e));

  const renderItemsGrid = (items: ExperimentSpec[]): string =>
    viewMode === 'list'
      ? `<div class="sim-list-wrap">${items.map(renderExperimentRow).join('')}</div>`
      : `<div class="sim-library-grid">${items.map(renderExperimentCard).join('')}</div>`;

  let bodyHtml = '';
  if (filtered.length === 0) {
    bodyHtml = `
      <div class="studio-surface library-empty-state">
        <div class="library-empty-title">Keine passenden Experimente</div>
        <button class="icon-btn" id="lib-clear-filters">Filter zurücksetzen</button>
      </div>
    `;
  } else if (q) {
    bodyHtml = renderItemsGrid(filtered);
  } else if (domain !== 'all') {
    const domMeta = DOMAINS.find((d) => d.id === domain);
    const domAcc = ACCENTS[DOMAIN_ACCENTS[domain]].hex;
    const coreItems = filtered.filter((e) => !isApplication(e));
    const appItems = filtered.filter((e) => isApplication(e));
    const groups = Array.from(new Set(coreItems.map((e) => e.topicGroup)));
    const domainBannerHtml = domMeta
      ? `
        <section class="library-domain-anatomy-hero" style="--dom-accent:${domAcc};">
          <div class="library-domain-anatomy-copy">
            <span class="anatomy-kicker">${getDomainFigCode(domain)} · FACHBEREICH</span>
            <h2>${domMeta.title}</h2>
            <p class="library-domain-anatomy-sub">${groups.map(cleanTopicGroupLabel).join(' · ')}</p>
          </div>
          <div class="iso-plate library-domain-anatomy-plate" aria-hidden="true">
            <div class="iso-plate-corners">
              <span class="iso-plate-corner" data-corner="fig">${getDomainFigCode(domain)}</span>
              <span class="iso-plate-corner" data-corner="readout">${filtered.length} SIM</span>
            </div>
            ${renderDomainAnatomySvg(domain, 'library-domain-plate-svg')}
          </div>
        </section>
      `
      : '';
    const coreHtml = groups
      .map((tg) => {
        const items = coreItems.filter((e) => e.topicGroup === tg);
        return `
          <section class="library-subgroup">
            <div class="library-subgroup-head">
              <h2>${cleanTopicGroupLabel(tg)}</h2>
              <span class="mono library-subgroup-count">${items.length}</span>
            </div>
            ${renderItemsGrid(items)}
          </section>
        `;
      })
      .join('');
    const appHtml =
      appItems.length > 0
        ? `
          <section class="library-subgroup library-app-subsection">
            <div class="library-subgroup-head">
              <div class="library-app-head-left">
                <span class="app-dot"></span>
                <h2>Anwendungsbeispiele</h2>
                <span class="library-app-sub">Technik &amp; Alltag</span>
              </div>
              <span class="mono library-subgroup-count">${appItems.length}</span>
            </div>
            ${renderItemsGrid(appItems)}
          </section>
        `
        : '';
    bodyHtml = `${domainBannerHtml}${coreHtml}${appHtml}`;
  } else {
    bodyHtml = DOMAINS.map((dom) => {
      const domExps = filtered.filter((e) => e.domain === dom.id);
      if (domExps.length === 0) return '';
      const coreExps = domExps.filter((e) => !isApplication(e));
      const appExps = domExps.filter((e) => isApplication(e));
      const acc = ACCENTS[DOMAIN_ACCENTS[dom.id]].hex;
      const subtopics = Array.from(new Set(coreExps.map((e) => e.topicGroup)));
      return `
        <section class="discipline-section" style="--dom-accent:${acc};">
          <div class="discipline-section-head">
            <div class="discipline-section-title-group">
              <div class="discipline-anatomy-icon">${renderDomainAnatomySvg(dom.id, 'discipline-anatomy-svg')}</div>
              <div>
                <h2 class="discipline-section-title">${dom.title}</h2>
                <div class="discipline-section-sub">${subtopics.map(cleanTopicGroupLabel).join(' · ')}</div>
              </div>
            </div>
            <div class="discipline-section-right">
              <span class="mono library-subgroup-count">${coreExps.length} ${coreExps.length === 1 ? 'Versuch' : 'Versuche'}${appExps.length > 0 ? ` · ${appExps.length} ${appExps.length === 1 ? 'Anwendung' : 'Anwendungen'}` : ''}</span>
              <button class="text-link-btn" data-lib-domain="${dom.id}">Nur diesen Bereich</button>
            </div>
          </div>
          ${coreExps.length > 0 ? renderItemsGrid(coreExps) : ''}
          ${
            appExps.length > 0
              ? `<div class="library-app-subsection">
                  <div class="library-app-inline-head">
                    <span class="app-dot"></span>
                    <span>Anwendungsbeispiele — ${dom.title}</span>
                    <span class="mono library-subgroup-count">${appExps.length}</span>
                  </div>
                  ${renderItemsGrid(appExps)}
                </div>`
              : ''
          }
        </section>
      `;
    }).join('');
  }

  setSafeHtml(
    container,
    `
    <div class="library-shell iso">
      <div class="library-control-frame">
        <div class="library-header">
          <div class="library-title-group">
            ${
              domain !== 'all' || relFilter !== 'all' || grade !== 'all' || q
                ? `<button class="icon-btn" id="lib-reset-domain-top" title="Zurück zu allen Fachbereichen">← Alle</button>`
                : ''
            }
            <h1>Themen</h1>
            <span class="mono library-count">${filtered.length} von ${EXPERIMENTS.length}</span>
          </div>

          <div class="library-quick-actions">
            <input class="search-input library-top-search" id="lib-search-input" type="search" placeholder="Experiment, Formel oder Thema suchen" value="${escapeAttr(s.librarySearch)}" />
            <button class="icon-btn" id="lib-open-workbench">Werkbank</button>
            <button class="icon-btn" id="lib-open-formulas">Formeln</button>
          </div>
        </div>

        <nav class="domain-tabs-bar" aria-label="Fachbereiche">
          <button class="domain-tab-btn ${domain === 'all' ? 'active' : ''}" data-lib-domain="all">
            Alle
          </button>
          ${DOMAINS.map((d) => {
            const acc = ACCENTS[DOMAIN_ACCENTS[d.id]].hex;
            return `<button class="domain-tab-btn ${domain === d.id ? 'active' : ''}" data-lib-domain="${d.id}" style="--tab-accent:${acc};">
              ${d.title}
            </button>`;
          }).join('')}
        </nav>

        <div class="library-meta-row">
          <div class="library-grade-inline" role="group" aria-label="Jahrgang">
            <span class="library-meta-label">Stufe</span>
            ${(['all', 'EF', 'Q1', 'Q2'] as const)
              .map(
                (g) =>
                  `<button class="inline-filter-btn ${grade === g ? 'active' : ''}" data-lib-grade="${g}">${
                    g === 'all' ? 'Alle' : g
                  }</button>`
              )
              .join('')}
          </div>

          <div class="library-legend-right">
            <div class="library-legend-group" role="group" aria-label="Legende und Kategorie-Filter">
              <button class="legend-abi-btn ${relFilter === 'abi' ? 'active' : ''}" data-lib-rel="abi" title="Nur abiturrelevante Themen anzeigen">
                <span class="abi-dot"></span>
                <span>Abiturrelevant (${abiCount})</span>
              </button>
              <button class="legend-abi-btn ${relFilter === 'foundation' ? 'active' : ''}" data-lib-rel="foundation" title="Interaktive Grundprinzipien &amp; Verständnis-Simulationen anzeigen">
                <span class="found-dot"></span>
                <span>Grundprinzipien (${foundCount})</span>
              </button>
              <button class="legend-abi-btn ${relFilter === 'extension' ? 'active' : ''}" data-lib-rel="extension" title="Nur Vertiefungsthemen anzeigen">
                <span class="ext-dot"></span>
                <span>Vertiefung (${extCount})</span>
              </button>
              <button class="legend-abi-btn ${relFilter === 'application' ? 'active' : ''}" data-lib-rel="application" title="Nur Anwendungsbeispiele aus Technik & Alltag anzeigen">
                <span class="app-dot"></span>
                <span>Anwendungen (${appCount})</span>
              </button>
              <button class="legend-abi-btn ${relFilter === 'capstone' ? 'active' : ''}" data-lib-rel="capstone" title="Übergreifende Komplettsimulationen aus mehreren Fachbereichen anzeigen">
                <span class="capstone-dot"></span>
                <span>Komplettsimulationen (${capstoneCount})</span>
              </button>
            </div>

            <div class="library-view-switch" role="group" aria-label="Darstellung">
              <button class="inline-filter-btn ${viewMode === 'cards' ? 'active' : ''}" data-lib-view="cards">Karten</button>
              <button class="inline-filter-btn ${viewMode === 'list' ? 'active' : ''}" data-lib-view="list">Liste</button>
            </div>
          </div>
        </div>

        ${
          activeDomainSubtopics.length > 0 && (activeDomainSubtopics.length > 1 || activeDomainHasApps)
            ? `<div class="subtopic-nav-row" aria-label="Unterthemen">
                <button class="subtopic-text-btn ${subtopic === 'all' ? 'active' : ''}" data-lib-subtopic="all">Alle</button>
                ${activeDomainSubtopics
                  .map(
                    (tg) =>
                      `<button class="subtopic-text-btn ${subtopic === tg ? 'active' : ''}" data-lib-subtopic="${escapeAttr(tg)}">${cleanTopicGroupLabel(tg)}</button>`
                  )
                  .join('')}
                ${
                  activeDomainHasApps
                    ? `<button class="subtopic-text-btn subtopic-app-btn ${subtopic === '__applications__' ? 'active' : ''}" data-lib-subtopic="__applications__"><span class="app-dot"></span> Anwendungsbeispiele</button>`
                    : ''
                }
              </div>`
            : ''
        }
      </div>

      <div class="library-content">
        ${bodyHtml}
      </div>
      ${renderLegalFooterHtml()}
    </div>
  `
  );

  const searchInp = container.querySelector('#lib-search-input') as HTMLInputElement | null;
  searchInp?.addEventListener('input', () => {
    const pos = searchInp.selectionStart ?? searchInp.value.length;
    store.update({ librarySearch: searchInp.value });
    const nextInp = container.querySelector('#lib-search-input') as HTMLInputElement | null;
    if (nextInp) {
      nextInp.focus();
      nextInp.setSelectionRange(pos, pos);
    }
  });

  container.querySelectorAll<HTMLButtonElement>('[data-lib-grade]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.update({ gradeFilter: btn.dataset.libGrade as GradeLevel | 'all' });
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-lib-rel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.libRel as RelevanceFilter;
      const cur = store.get().relevanceFilter;
      store.update({ relevanceFilter: cur === target ? 'all' : target });
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-lib-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.update({ libraryView: btn.dataset.libView as 'cards' | 'list' });
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-lib-domain]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.update({
        domainFilter: btn.dataset.libDomain as DomainId | 'all',
        subtopicFilter: 'all',
      });
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-lib-subtopic]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tg = btn.dataset.libSubtopic!;
      store.update({
        subtopicFilter: tg === 'all' || store.get().subtopicFilter === tg ? 'all' : tg,
      });
    });
  });

  container.querySelector('#lib-clear-filters')?.addEventListener('click', () => {
    store.update({
      gradeFilter: 'all',
      domainFilter: 'all',
      subtopicFilter: 'all',
      relevanceFilter: 'all',
      librarySearch: '',
    });
  });

  container.querySelector('#lib-open-workbench')?.addEventListener('click', () => {
    store.openTopicSubTab('sandbox');
  });

  container.querySelector('#lib-open-formulas')?.addEventListener('click', () => {
    store.update({ mode: 'formula', formulaScope: 'all' });
  });

  container.querySelector('#lib-reset-domain-top')?.addEventListener('click', () => {
    store.update({
      gradeFilter: 'all',
      domainFilter: 'all',
      subtopicFilter: 'all',
      relevanceFilter: 'all',
      librarySearch: '',
    });
  });

  container.querySelectorAll<HTMLElement>('[data-open-exp]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-launch-tab], [data-launch-mindmap]')) return;
      const id = el.dataset.openExp!;
      store.selectExperiment(id, undefined, 'lab');
    });
    el.addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement) !== el) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const id = el.dataset.openExp!;
        store.selectExperiment(id, undefined, 'lab');
      }
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-launch-mindmap]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.dataset.launchMindmap!;
      store.update({ mode: 'mindmap', mindmapSelectedId: id, mindmapPathway: 'all' });
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-launch-tab]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.dataset.launchExp!;
      const tab = btn.dataset.launchTab as TopicSubTab;
      store.selectExperiment(id, undefined, tab);
    });
  });
}
