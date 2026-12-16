import { DOMAINS, EXPERIMENTS } from '../physics/curriculum/catalog';
import type { DomainId, ExperimentSpec } from '../physics/curriculum/catalogTypes';
import { store } from '../state/store';
import { setSafeHtml } from './domSafe';
import { katexToHtml, renderRichMath } from './katexHelper';

let activeDomain: DomainId | 'all' = 'all';
let searchQuery = '';

function renderNoteCard(exp: ExperimentSpec): string {
  const derivHtml = exp.derivation.length
    ? `<div class="notes-block">
        <div class="notes-block-title">Herleitung in Kurzschritten</div>
        <ol class="notes-steps">
          ${exp.derivation
            .slice(0, 3)
            .map(
              (d) =>
                `<li><strong>${renderRichMath(d.title)}:</strong> ${renderRichMath(d.explanation)}${d.latex ? `<div class="notes-latex">${katexToHtml(d.latex, false)}</div>` : ''}</li>`
            )
            .join('')}
        </ol>
      </div>`
    : '';

  const pitfallsHtml = exp.abiFocus.pitfalls.length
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
        <span class="notes-grade-tag">${exp.grade}${exp.abiturRelevant ? ' · Abitur' : ''}</span>
        <h3 class="notes-card-title">${renderRichMath(exp.shortTitle)}</h3>
      </div>
      <button type="button" class="icon-btn notes-open-sim" data-notes-exp="${exp.id}">Simulation öffnen →</button>
    </header>
    <p class="notes-insight"><strong>Kernaussage:</strong> ${renderRichMath(exp.understand.keyInsight)}</p>
    <p class="notes-summary">${renderRichMath(exp.understand.summary)}</p>
    ${derivHtml}
    ${pitfallsHtml}
    ${exp.abiFocus.examTip ? `<p class="notes-tip"><strong>Klausurtipp:</strong> ${renderRichMath(exp.abiFocus.examTip)}</p>` : ''}
  </article>`;
}

export function renderNotesPanel(container: HTMLElement): void {
  const q = searchQuery.trim().toLowerCase();
  const filtered = EXPERIMENTS.filter((exp) => {
    if (activeDomain !== 'all' && exp.domain !== activeDomain) return false;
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
        <button type="button" class="icon-btn" id="notes-print-btn">Drucken / PDF</button>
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

  container.querySelectorAll<HTMLButtonElement>('[data-notes-exp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.notesExp;
      if (id) store.selectExperiment(id);
    });
  });
}
