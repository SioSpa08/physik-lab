import { ACCENTS } from '../design/tokens';
import { ALL_FORMULAS, DOMAINS, EXPERIMENT_BY_ID, EXPERIMENTS, getExperimentsByDomain } from '../physics/curriculum/catalog';
import {
  inferGradeFromDomain,
  isAbiturRelevant,
  isApplication,
  isCareer,
  isFoundation,
  type DomainId,
} from '../physics/curriculum/catalogTypes';
import { DOMAIN_ACCENTS } from '../physics/curriculum/connectors';
import { store } from '../state/store';
import { renderLegalFooterHtml } from './legalUI';
import { renderDomainAnatomySvg } from './anatomy/domainInstruments';
import { escapeAttr, setSafeHtml } from './domSafe';
import { HOME_SHOWCASE_SLIDES } from './homeCarousel';
import { animateCarouselSlide, animateEntrance } from './motionChoreography';

/** Subtle 1px drafting-style physics motif per discipline (no gradients, no glow). */
export function renderDomainMotifSvg(domain: DomainId, accentHex: string): string {
  switch (domain) {
    case 'ef':
      return `<svg class="domain-motif-svg" viewBox="0 0 88 40" fill="none" aria-hidden="true">
        <line x1="6" y1="34" x2="82" y2="34" stroke="currentColor" stroke-opacity="0.22" stroke-width="1"/>
        <path d="M 10 34 Q 40 2 76 34" stroke="${accentHex}" stroke-width="1.4"/>
        <line x1="25" y1="20" x2="43" y2="11" stroke="currentColor" stroke-opacity="0.55" stroke-width="1" stroke-dasharray="2 2"/>
        <circle cx="25" cy="20" r="2.4" fill="${accentHex}"/>
        <circle cx="62" cy="14" r="6.5" stroke="currentColor" stroke-opacity="0.28" stroke-width="1"/>
        <circle cx="62" cy="14" r="1.5" fill="currentColor" fill-opacity="0.6"/>
      </svg>`;
    case 'rel':
      return `<svg class="domain-motif-svg" viewBox="0 0 88 40" fill="none" aria-hidden="true">
        <line x1="44" y1="4" x2="44" y2="36" stroke="currentColor" stroke-opacity="0.3" stroke-width="1"/>
        <line x1="12" y1="34" x2="76" y2="34" stroke="currentColor" stroke-opacity="0.3" stroke-width="1"/>
        <line x1="44" y1="34" x2="18" y2="8" stroke="${accentHex}" stroke-opacity="0.55" stroke-width="1.1" stroke-dasharray="2.5 2"/>
        <line x1="44" y1="34" x2="70" y2="8" stroke="${accentHex}" stroke-opacity="0.55" stroke-width="1.1" stroke-dasharray="2.5 2"/>
        <path d="M 44 34 Q 50 20 58 8" stroke="${accentHex}" stroke-width="1.5"/>
        <circle cx="51" cy="20" r="2.2" fill="${accentHex}"/>
      </svg>`;
    case 'if1':
      return `<svg class="domain-motif-svg" viewBox="0 0 88 40" fill="none" aria-hidden="true">
        <line x1="16" y1="8" x2="54" y2="8" stroke="currentColor" stroke-opacity="0.65" stroke-width="1.6"/>
        <line x1="16" y1="32" x2="54" y2="32" stroke="currentColor" stroke-opacity="0.65" stroke-width="1.6"/>
        <line x1="24" y1="11" x2="24" y2="29" stroke="${accentHex}" stroke-opacity="0.65" stroke-width="1"/>
        <line x1="35" y1="11" x2="35" y2="29" stroke="${accentHex}" stroke-opacity="0.65" stroke-width="1"/>
        <line x1="46" y1="11" x2="46" y2="29" stroke="${accentHex}" stroke-opacity="0.65" stroke-width="1"/>
        <path d="M 6 22 L 22 22 Q 48 22 76 11" stroke="currentColor" stroke-opacity="0.85" stroke-width="1.25"/>
        <circle cx="76" cy="11" r="2.2" fill="${accentHex}"/>
      </svg>`;
    case 'if2':
      return `<svg class="domain-motif-svg" viewBox="0 0 88 40" fill="none" aria-hidden="true">
        <line x1="6" y1="20" x2="82" y2="20" stroke="currentColor" stroke-opacity="0.22" stroke-width="1"/>
        <path d="M 6 20 Q 15 4 24 20 T 42 20 T 60 20 T 78 20" stroke="${accentHex}" stroke-width="1.4"/>
        <path d="M 6 20 Q 15 36 24 20 T 42 20 T 60 20 T 78 20" stroke="currentColor" stroke-opacity="0.32" stroke-width="1" stroke-dasharray="2 2"/>
      </svg>`;
    case 'if3':
      return `<svg class="domain-motif-svg" viewBox="0 0 88 40" fill="none" aria-hidden="true">
        <line x1="36" y1="5" x2="36" y2="14" stroke="currentColor" stroke-opacity="0.65" stroke-width="1.6"/>
        <line x1="36" y1="18" x2="36" y2="22" stroke="currentColor" stroke-opacity="0.65" stroke-width="1.6"/>
        <line x1="36" y1="26" x2="36" y2="35" stroke="currentColor" stroke-opacity="0.65" stroke-width="1.6"/>
        <path d="M 8 20 Q 14 13 20 20 T 32 20" stroke="${accentHex}" stroke-width="1.35"/>
        <path d="M 68 6 C 72 11 72 13 78 16 C 72 18 72 22 80 20 C 72 18 72 22 78 24 C 72 27 72 29 68 34" stroke="${accentHex}" stroke-opacity="0.8" stroke-width="1.2"/>
        <circle cx="52" cy="14" r="1.4" fill="${accentHex}"/>
        <circle cx="58" cy="20" r="1.4" fill="${accentHex}"/>
        <circle cx="52" cy="26" r="1.4" fill="${accentHex}"/>
      </svg>`;
    case 'if4':
      return `<svg class="domain-motif-svg" viewBox="0 0 88 40" fill="none" aria-hidden="true">
        <circle cx="44" cy="20" r="3" fill="${accentHex}"/>
        <circle cx="44" cy="20" r="9" stroke="currentColor" stroke-opacity="0.35" stroke-width="1"/>
        <circle cx="44" cy="20" r="16" stroke="currentColor" stroke-opacity="0.52" stroke-width="1"/>
        <circle cx="60" cy="20" r="2.2" fill="currentColor" fill-opacity="0.85"/>
        <line x1="59" y1="18" x2="53" y2="14" stroke="${accentHex}" stroke-width="1.2"/>
        <path d="M 62 11 Q 68 8 74 11 T 84 11" stroke="${accentHex}" stroke-width="1.2"/>
      </svg>`;
    case 'thermo':
      return `<svg class="domain-motif-svg" viewBox="0 0 88 40" fill="none" aria-hidden="true">
        <rect x="14" y="8" width="22" height="26" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.2"/>
        <line x1="14" y1="17" x2="36" y2="17" stroke="${accentHex}" stroke-width="1.6"/>
        <circle cx="20" cy="24" r="1.5" fill="${accentHex}"/>
        <circle cx="29" cy="27" r="1.5" fill="${accentHex}"/>
        <circle cx="24" cy="30" r="1.5" fill="currentColor" fill-opacity="0.65"/>
        <path d="M 48 32 Q 58 10 80 12" stroke="${accentHex}" stroke-width="1.4"/>
        <line x1="48" y1="32" x2="80" y2="32" stroke="currentColor" stroke-opacity="0.25" stroke-width="1"/>
      </svg>`;
    case 'astro':
      return `<svg class="domain-motif-svg" viewBox="0 0 88 40" fill="none" aria-hidden="true">
        <ellipse cx="44" cy="20" rx="30" ry="12" transform="rotate(-14 44 20)" stroke="currentColor" stroke-opacity="0.38" stroke-width="1"/>
        <circle cx="44" cy="20" r="5" fill="${accentHex}"/>
        <circle cx="69" cy="14" r="2.2" fill="currentColor" fill-opacity="0.85"/>
        <path d="M 10 30 Q 24 22 36 22" stroke="${accentHex}" stroke-opacity="0.7" stroke-width="1.2" stroke-dasharray="2 2"/>
      </svg>`;
    case 'aero':
      return `<svg class="domain-motif-svg" viewBox="0 0 88 40" fill="none" aria-hidden="true">
        <path d="M 18 24 C 24 14, 52 14, 74 22 C 54 25, 28 28, 18 24 Z" stroke="currentColor" stroke-opacity="0.8" stroke-width="1.35"/>
        <path d="M 6 12 Q 36 6 82 14" stroke="${accentHex}" stroke-width="1.2"/>
        <path d="M 6 31 Q 38 30 82 28" stroke="currentColor" stroke-opacity="0.35" stroke-width="1"/>
        <line x1="40" y1="18" x2="40" y2="5" stroke="${accentHex}" stroke-width="1.3"/>
      </svg>`;
  }
}

let homeSearchQuery = '';
let stopHeroAnim: (() => void) | null = null;
let activeSlideIdx = 0;
let carouselPaused = false;
let carouselTimerId: number | null = null;
let lastHomeEntranceMs = 0;

function clearCarouselTimer(): void {
  if (carouselTimerId !== null) {
    window.clearInterval(carouselTimerId);
    carouselTimerId = null;
  }
}

export function renderHomeView(container: HTMLElement): void {
  if (stopHeroAnim) {
    stopHeroAnim();
    stopHeroAnim = null;
  }
  clearCarouselTimer();
  const q = homeSearchQuery.trim().toLowerCase();
  const slide = HOME_SHOWCASE_SLIDES[activeSlideIdx] ?? HOME_SHOWCASE_SLIDES[0];

  const quickMatches = q
    ? EXPERIMENTS.filter((exp) => {
        const hay = `${exp.title} ${exp.shortTitle} ${exp.topicGroup} ${isApplication(exp) ? 'anwendung anwendungsbeispiel' : ''} ${exp.understand.summary} ${exp.experimentsList.join(' ')} ${exp.formulas.map((f) => f.name).join(' ')}`.toLowerCase();
        return hay.includes(q);
      })
    : [];

  setSafeHtml(
    container,
    `
    <div class="home-shell iso">
      <div class="home-phi-sheet">
        <section class="home-hero-anatomy">
          <div class="home-hero-major">
            <div class="home-hero-copy">
              <h1>Physik Lab</h1>
              <p class="home-lead">Simulationen, Formeln und Zusammenhänge.</p>
            </div>
            <div class="home-hero-bottom">
              <div class="home-quick-actions">
                <input id="home-search-input" class="search-input home-search-input" type="search" placeholder="Experiment oder Formel suchen" value="${escapeAttr(homeSearchQuery)}" />
                <button class="icon-btn primary" id="home-open-topics">Themen (${EXPERIMENTS.length})</button>
                <button class="icon-btn" id="home-open-formulas">Formeln (${ALL_FORMULAS.length})</button>
                <button class="icon-btn" id="home-open-mindmap">Mindmap</button>
                <button class="icon-btn" id="home-open-abi">Klausur</button>
                <button class="icon-btn" id="home-open-sandbox">Werkbank</button>
              </div>
              <div class="home-hero-metrics" aria-label="Umfang">
                <span>${DOMAINS.length} Fachbereiche</span>
                <span>${EXPERIMENTS.length} Simulationen</span>
                <span>${ALL_FORMULAS.length} Formeln</span>
                <span>100 % lokal</span>
              </div>
            </div>
          </div>

          <div class="home-showcase-carousel" id="home-showcase-carousel" aria-roledescription="Karussell" aria-label="Ausgewählte Instrumente">
            <div class="iso-plate home-hero-plate" id="home-hero-plate" tabindex="0" role="button" aria-label="${escapeAttr(slide.title)} im Labor öffnen">
              <div class="iso-plate-corners" aria-hidden="true">
                <span class="iso-plate-corner" data-corner="fig" id="hero-slide-code">FIG ${slide.indexCode}</span>
                <span class="iso-plate-corner" data-corner="title" id="hero-slide-cat">${escapeAttr(slide.category)}</span>
                <span class="iso-plate-corner" data-corner="hint" id="hero-slide-title">${escapeAttr(slide.title)}</span>
                <span class="iso-plate-corner" data-corner="readout" id="hero-iso-readout">${escapeAttr(slide.initialReadout)}</span>
              </div>
              <div class="home-carousel-stage" id="home-carousel-stage">
                ${slide.renderSvg()}
              </div>
            </div>
            <div class="carousel-bar">
              <div class="carousel-tabs" role="tablist" aria-label="Vorschau wählen">
                ${HOME_SHOWCASE_SLIDES.map(
                  (sl, idx) =>
                    `<button class="carousel-index-btn ${idx === activeSlideIdx ? 'active' : ''}" role="tab" aria-selected="${idx === activeSlideIdx ? 'true' : 'false'}" data-carousel-idx="${idx}" title="${escapeAttr(sl.title)}">${sl.indexCode}</button>`
                ).join('')}
              </div>
              <div class="carousel-nav-group">
                <button class="carousel-nav-btn" id="carousel-prev" aria-label="Vorheriges Instrument" title="Vorheriges (←)">‹</button>
                <button class="carousel-nav-btn" id="carousel-toggle-play" aria-label="${carouselPaused ? 'Auto-Wechsel starten' : 'Auto-Wechsel pausieren'}" title="${carouselPaused ? 'Fortsetzen' : 'Pausieren'}">${carouselPaused ? '▶' : '❚❚'}</button>
                <button class="carousel-nav-btn" id="carousel-next" aria-label="Nächstes Instrument" title="Nächstes (→)">›</button>
                <button class="text-link-btn carousel-open-btn" id="carousel-open-exp">Im Labor →</button>
              </div>
            </div>
          </div>
        </section>

        ${
          q
            ? `<section class="home-search-results">
                <div class="section-heading-row">
                  <h2 class="section-heading">Treffer (${quickMatches.length})</h2>
                  <button class="text-link-btn" id="home-search-open-grid">In Themen öffnen</button>
                </div>
                ${
                  quickMatches.length === 0
                    ? `<div class="home-empty-hint">Keine passenden Experimente gefunden.</div>`
                    : `<div class="home-search-grid">
                        ${quickMatches
                          .slice(0, 12)
                          .map((exp) => {
                            const acc = ACCENTS[DOMAIN_ACCENTS[exp.domain]].hex;
                            const app = isApplication(exp);
                            const found = isFoundation(exp);
                            const career = isCareer(exp);
                            const abi = isAbiturRelevant(exp);
                            const grade = exp.grade ?? inferGradeFromDomain(exp.domain);
                            return `<button class="home-search-row" data-home-exp="${exp.id}" style="--row-accent:${acc};">
                              <span class="home-search-title">${exp.shortTitle}</span>
                              <span class="home-search-meta">
                                ${
                                  career
                                    ? '<span class="career-pill">Beruf / Praxis</span>'
                                    : found
                                      ? '<span class="found-pill">Grundprinzip</span>'
                                      : app
                                        ? '<span class="app-pill">Anwendung</span>'
                                        : abi
                                          ? '<span class="abi-dot" title="Abiturrelevant"></span>'
                                          : '<span class="ext-pill">Vertiefung</span>'
                                }
                                <span>${grade}</span>
                              </span>
                            </button>`;
                          })
                          .join('')}
                      </div>`
                }
              </section>`
            : ''
        }

        <section class="home-domains-band">
          <div class="home-band-bar">
            <h2 class="section-heading">Fachbereiche</h2>
            <button class="text-link-btn" id="home-grid-all">Alle ${EXPERIMENTS.length}</button>
          </div>
          <div class="home-domain-grid-calm">
            ${DOMAINS.map((dom) => {
              const list = getExperimentsByDomain(dom.id);
              const coreCnt = list.filter((e) => !isApplication(e)).length;
              const appCnt = list.length - coreCnt;
              const accentHex = ACCENTS[DOMAIN_ACCENTS[dom.id]].hex;
              return `<article class="domain-card-calm domain-card-anatomy" data-home-domain-card="${dom.id}" tabindex="0" role="button" aria-label="${dom.title}: ${list.length} Simulationen öffnen" style="--dom-accent:${accentHex};">
                <div class="domain-anatomy-stage">
                  ${renderDomainAnatomySvg(dom.id)}
                </div>
                <div class="domain-card-calm-body">
                  <div class="domain-card-calm-main">
                    <h3 class="domain-card-calm-title">${dom.title}</h3>
                    <span class="domain-panel-code">${coreCnt} ${coreCnt === 1 ? 'Versuch' : 'Versuche'}${appCnt > 0 ? ` · ${appCnt} ${appCnt === 1 ? 'Anwendung' : 'Anwendungen'}` : ''}</span>
                  </div>
                </div>
                <div class="domain-card-calm-foot">
                  <button class="text-link-btn" data-home-domain="${dom.id}">Übersicht</button>
                  <button class="text-link-btn" data-home-mindmap-dom="${dom.id}">Mindmap</button>
                </div>
              </article>`;
            }).join('')}
          </div>
        </section>
      </div>
      ${renderLegalFooterHtml()}
    </div>
  `
  );

  const carouselWrap = container.querySelector('#home-showcase-carousel') as HTMLElement | null;
  const heroPlate = container.querySelector('#home-hero-plate') as HTMLElement | null;
  const stageEl = container.querySelector('#home-carousel-stage') as HTMLElement | null;
  let carouselHovered = false;

  const mountActiveSlide = (direction: -1 | 1 = 1, animate = false) => {
    if (!heroPlate || !stageEl) return;
    if (stopHeroAnim) {
      stopHeroAnim();
      stopHeroAnim = null;
    }
    const cur = HOME_SHOWCASE_SLIDES[activeSlideIdx] ?? HOME_SHOWCASE_SLIDES[0];
    setSafeHtml(stageEl, cur.renderSvg());
    const codeEl = container.querySelector('#hero-slide-code');
    const catEl = container.querySelector('#hero-slide-cat');
    const titleEl = container.querySelector('#hero-slide-title');
    const readoutEl = container.querySelector('#hero-iso-readout');
    if (codeEl) codeEl.textContent = `FIG ${cur.indexCode}`;
    if (catEl) catEl.textContent = cur.category;
    if (titleEl) titleEl.textContent = cur.title;
    if (readoutEl) readoutEl.textContent = cur.initialReadout;
    heroPlate.setAttribute('aria-label', `${cur.title} im Labor öffnen`);
    container.querySelectorAll<HTMLButtonElement>('[data-carousel-idx]').forEach((b) => {
      const isAct = Number(b.dataset.carouselIdx) === activeSlideIdx;
      b.classList.toggle('active', isAct);
      b.setAttribute('aria-selected', isAct ? 'true' : 'false');
    });
    if (animate) animateCarouselSlide(stageEl, direction);
    stopHeroAnim = cur.mountAnim(heroPlate);
  };

  const goSlide = (nextIdx: number, direction: -1 | 1) => {
    const n = HOME_SHOWCASE_SLIDES.length;
    activeSlideIdx = ((nextIdx % n) + n) % n;
    mountActiveSlide(direction, true);
  };

  if (heroPlate) {
    stopHeroAnim = slide.mountAnim(heroPlate);
    heroPlate.addEventListener('click', () => {
      const cur = HOME_SHOWCASE_SLIDES[activeSlideIdx] ?? HOME_SHOWCASE_SLIDES[0];
      store.selectExperiment(cur.experimentId, undefined, 'lab');
    });
    heroPlate.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const cur = HOME_SHOWCASE_SLIDES[activeSlideIdx] ?? HOME_SHOWCASE_SLIDES[0];
        store.selectExperiment(cur.experimentId, undefined, 'lab');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goSlide(activeSlideIdx + 1, 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goSlide(activeSlideIdx - 1, -1);
      }
    });
  }

  carouselWrap?.addEventListener('pointerenter', () => {
    carouselHovered = true;
  });
  carouselWrap?.addEventListener('pointerleave', () => {
    carouselHovered = false;
  });

  container.querySelector('#carousel-prev')?.addEventListener('click', () => goSlide(activeSlideIdx - 1, -1));
  container.querySelector('#carousel-next')?.addEventListener('click', () => goSlide(activeSlideIdx + 1, 1));
  container.querySelector('#carousel-open-exp')?.addEventListener('click', () => {
    const cur = HOME_SHOWCASE_SLIDES[activeSlideIdx] ?? HOME_SHOWCASE_SLIDES[0];
    store.selectExperiment(cur.experimentId, undefined, 'lab');
  });
  const playToggle = container.querySelector('#carousel-toggle-play') as HTMLButtonElement | null;
  playToggle?.addEventListener('click', () => {
    carouselPaused = !carouselPaused;
    playToggle.textContent = carouselPaused ? '▶' : '❚❚';
    playToggle.setAttribute('aria-label', carouselPaused ? 'Auto-Wechsel starten' : 'Auto-Wechsel pausieren');
  });
  container.querySelectorAll<HTMLButtonElement>('[data-carousel-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.carouselIdx);
      if (Number.isFinite(idx) && idx !== activeSlideIdx) {
        goSlide(idx, idx > activeSlideIdx ? 1 : -1);
      }
    });
  });

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  if (!reduced) {
    carouselTimerId = window.setInterval(() => {
      if (!carouselWrap?.isConnected) {
        clearCarouselTimer();
        return;
      }
      if (!carouselPaused && !carouselHovered && !document.hidden) {
        goSlide(activeSlideIdx + 1, 1);
      }
    }, 6800);
  }

  // Calm GSAP progressive entrance on fresh Home render (never while typing search)
  const nowMs = performance.now();
  if (!q && nowMs - lastHomeEntranceMs > 1200) {
    lastHomeEntranceMs = nowMs;
    animateEntrance(container.querySelectorAll('.domain-card-anatomy'), { y: 8, duration: 0.3, stagger: 0.03 });
  }

  const searchInp = container.querySelector('#home-search-input') as HTMLInputElement | null;
  searchInp?.addEventListener('input', () => {
    const pos = searchInp.selectionStart ?? searchInp.value.length;
    homeSearchQuery = searchInp.value;
    renderHomeView(container);
    const nextInp = container.querySelector('#home-search-input') as HTMLInputElement | null;
    if (nextInp) {
      nextInp.focus();
      nextInp.setSelectionRange(pos, pos);
    }
  });
  searchInp?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && homeSearchQuery.trim()) {
      store.update({
        mode: 'topics',
        domainFilter: 'all',
        subtopicFilter: 'all',
        gradeFilter: 'all',
        librarySearch: homeSearchQuery.trim(),
      });
    }
  });

  container.querySelector('#home-search-open-grid')?.addEventListener('click', () => {
    store.update({
      mode: 'topics',
      domainFilter: 'all',
      subtopicFilter: 'all',
      gradeFilter: 'all',
      librarySearch: homeSearchQuery.trim(),
    });
  });

  container.querySelector('#home-open-topics')?.addEventListener('click', () => {
    store.update({ mode: 'topics', domainFilter: 'all', subtopicFilter: 'all', gradeFilter: 'all' });
  });
  container.querySelector('#home-grid-all')?.addEventListener('click', () => {
    store.update({ mode: 'topics', domainFilter: 'all', subtopicFilter: 'all', gradeFilter: 'all' });
  });
  container.querySelector('#home-open-mindmap')?.addEventListener('click', () => {
    store.update({ mode: 'mindmap' });
  });
  container.querySelector('#home-open-formulas')?.addEventListener('click', () => {
    store.update({ mode: 'formula', formulaScope: 'all', formulaTab: 'explain' });
  });
  container.querySelector('#home-open-abi')?.addEventListener('click', () => {
    store.update({ mode: 'abi' });
  });
  container.querySelector('#home-open-sandbox')?.addEventListener('click', () => {
    store.openTopicSubTab('sandbox');
  });

  container.querySelectorAll<HTMLButtonElement>('[data-home-exp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.homeExp!;
      if (EXPERIMENT_BY_ID[id]) {
        store.selectExperiment(id, undefined, 'lab');
      }
    });
  });

  const openDomain = (domId: DomainId) => {
    store.update({
      mode: 'topics',
      domainFilter: domId,
      subtopicFilter: 'all',
      gradeFilter: 'all',
      librarySearch: '',
    });
  };

  container.querySelectorAll<HTMLElement>('[data-home-domain-card]').forEach((card) => {
    card.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      openDomain(card.dataset.homeDomainCard as DomainId);
    });
    card.addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement) !== card) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openDomain(card.dataset.homeDomainCard as DomainId);
      }
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-home-domain]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openDomain(btn.dataset.homeDomain as DomainId);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-home-mindmap-dom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const domId = btn.dataset.homeMindmapDom as DomainId;
      const firstExp = getExperimentsByDomain(domId)[0];
      store.update({
        mode: 'mindmap',
        mindmapSelectedId: firstExp?.id ?? 'em-braun',
        mindmapPathway: 'all',
      });
    });
  });
}
