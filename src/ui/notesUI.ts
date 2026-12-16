import { DOMAINS, EXPERIMENTS } from '../physics/curriculum/catalog';
import { inferGradeFromDomain, type DomainId, type ExperimentSpec } from '../physics/curriculum/catalogTypes';
import { store } from '../state/store';
import { setSafeHtml } from './domSafe';
import { katexToHtml, renderRichMath } from './katexHelper';

let activeDomain: DomainId | 'all' = 'all';
let searchQuery = '';
let abiturOnly = false;
let compactView = false;

const DOMAIN_TITLE_MAP: Record<string, string> = Object.fromEntries(DOMAINS.map((d) => [d.id, d.title]));

function renderNoteCard(exp: ExperimentSpec): string {
  const grade = exp.grade ?? inferGradeFromDomain(exp.domain);
  const domainLabel = (DOMAIN_TITLE_MAP[exp.domain] ?? exp.domain).toUpperCase();
  const derivHtml = exp.derivation.length
    ? `<div class="notes-block">
        <div class="notes-block-title">Herleitung in Kurzschritten</div>
        <ol class="notes-steps">
          ${exp.derivation
            .slice(0, compactView ? 2 : 3)
            .map(
              (d) =>
                `<li><strong>${renderRichMath(d.title)}:</strong> ${renderRichMath(d.explanation)}${d.latex ? `<div class="notes-latex">${katexToHtml(d.latex, false)}</div>` : ''}</li>`
            )
            .join('')}
        </ol>
      </div>`
    : '';

  const pitfallsHtml =
    !compactView && exp.abiFocus.pitfalls.length
      ? `<div class="notes-block">
        <div class="notes-block-title">Typische Klausur-Fallen</div>
        <ul class="notes-list">
          ${exp.abiFocus.pitfalls.map((p) => `<li>${renderRichMath(p)}</li>`).join('')}
        </ul>
      </div>`
      : '';

  return `<article class="notes-card">
    <header class="notes-card-head">
      <div>
        <span class="notes-grade-tag">${domainLabel} · ${grade}${exp.abiturRelevant ? ' · Abitur' : ''}</span>
        <h3 class="notes-card-title">${renderRichMath(exp.shortTitle)}</h3>
      </div>
      <button type="button" class="icon-btn notes-open-sim" data-notes-exp="${exp.id}">Simulation öffnen →</button>
    </header>
    <p class="notes-insight"><strong>Kernaussage:</strong> ${renderRichMath(exp.understand.keyInsight)}</p>
    ${compactView ? '' : `<p class="notes-summary">${renderRichMath(exp.understand.summary)}</p>`}
    ${derivHtml}
    ${pitfallsHtml}
    ${exp.abiFocus.examTip ? `<p class="notes-tip"><strong>Klausurtipp:</strong> ${renderRichMath(exp.abiFocus.examTip)}</p>` : ''}
  </article>`;
}

export function renderNotesPanel(container: HTMLElement): void {
  const q = searchQuery.trim().toLowerCase();
  const filtered = EXPERIMENTS.filter((exp) => {
    if (activeDomain !== 'all' && exp.domain !== activeDomain) return false;
    if (abiturOnly && !exp.abiturRelevant) return false;
    if (!q) return true;
    return (
      exp.title.toLowerCase().includes(q) ||
      exp.shortTitle.toLowerCase().includes(q) ||
      exp.understand.keyInsight.toLowerCase().includes(q) ||
      exp.understand.summary.toLowerCase().includes(q)
    );
  });

  const html = `<div class="notes-shell">
    <div class="notes-toolbar">
      <div class="notes-toolbar-left">
        <h2 class="section-heading">Lernzettel</h2>
        <span class="notes-count">${filtered.length} Themen</span>
      </div>
      <div class="notes-toolbar-right">
        <input type="search" class="notes-search" id="notes-search-input" placeholder="Lernzettel durchsuchen…" value="${searchQuery.replace(/"/g, '&quot;')}" aria-label="Lernzettel durchsuchen" />
        <label class="notes-abi-check"><input type="checkbox" id="notes-abi-only" ${abiturOnly ? 'checked' : ''} /><span>Abitur-relevant</span></label>
        <div class="tool-segment" role="group" aria-label="Ansichtsdichte">
          <button type="button" class="seg-btn ${compactView ? 'active' : ''}" data-notes-density="compact">Kompakt</button>
          <button type="button" class="seg-btn ${!compactView ? 'active' : ''}" data-notes-density="full">Ausführlich</button>
        </div>
        <button type="button" class="icon-btn" id="notes-print-btn">Drucken / PDF</button>
        <button type="button" class="icon-btn" id="notes-md-btn">Markdown (.md)</button>
      </div>
    </div>
    <div class="notes-domain-bar" role="group" aria-label="Fachbereich filtern">
      <button type="button" class="chip ${activeDomain === 'all' ? 'active' : ''}" data-notes-domain="all">Alle (${EXPERIMENTS.length})</button>
      ${DOMAINS.map((d) => `<button type="button" class="chip ${activeDomain === d.id ? 'active' : ''}" data-notes-domain="${d.id}">${d.title}</button>`).join('')}
    </div>
    <div class="notes-grid">
      ${filtered.map(renderNoteCard).join('')}
    </div>
  </div>`;

  setSafeHtml(container, html);

  container.querySelectorAll<HTMLButtonElement>('[data-notes-domain]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeDomain = (btn.dataset.notesDomain as DomainId | 'all') ?? 'all';
      renderNotesPanel(container);
    });
  });

  const searchEl = container.querySelector<HTMLInputElement>('#notes-search-input');
  searchEl?.addEventListener('input', () => {
    searchQuery = searchEl.value;
    renderNotesPanel(container);
    const nextInput = container.querySelector<HTMLInputElement>('#notes-search-input');
    if (nextInput) {
      nextInput.focus();
      nextInput.setSelectionRange(nextInput.value.length, nextInput.value.length);
    }
  });

  container.querySelector('#notes-print-btn')?.addEventListener('click', () => {
    window.print();
  });

  container.querySelector<HTMLInputElement>('#notes-abi-only')?.addEventListener('change', (e) => {
    abiturOnly = (e.target as HTMLInputElement).checked;
    renderNotesPanel(container);
  });

  container.querySelectorAll<HTMLButtonElement>('[data-notes-density]').forEach((btn) => {
    btn.addEventListener('click', () => {
      compactView = btn.dataset.notesDensity === 'compact';
      renderNotesPanel(container);
    });
  });

  container.querySelector('#notes-md-btn')?.addEventListener('click', () => {
    const md = filtered
      .map((e) => {
        const g = e.grade ?? inferGradeFromDomain(e.domain);
        const dTitle = DOMAIN_TITLE_MAP[e.domain] ?? e.domain;
        return `## ${e.shortTitle} (${dTitle} · ${g})\n\n**Kernaussage:** ${e.understand.keyInsight}\n\n${e.understand.summary}\n`;
      })
      .join('\n---\n\n');
    const blob = new Blob([`# Physik Lab — Lernzettel\n\n${md}`], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'physik-lab-lernzettel.md';
    a.click();
    URL.revokeObjectURL(a.href);
  });

  container.querySelectorAll<HTMLButtonElement>('[data-notes-exp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.notesExp;
      if (id) store.selectExperiment(id);
    });
  });
}
