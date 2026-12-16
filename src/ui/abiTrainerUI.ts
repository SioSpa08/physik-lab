import { DOMAINS } from '../physics/curriculum/catalog';
import type { DomainId } from '../physics/curriculum/catalogTypes';
import { evaluateAbiAnswer, generateAbiTask } from '../physics/trainer/abiGenerator';
import { store } from '../state/store';
import { escapeAttr, setSafeHtml } from './domSafe';
import { katexToHtml, renderRichMath } from './katexHelper';

let revealedSteps = 0;
let lastFeedback: { ok: boolean; text: string } | null = null;
let lastInput = '';
let timerActive = false;
let timerSeconds = 45 * 60;
let timerInterval: number | null = null;

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function renderAbiTrainerView(container: HTMLElement): void {
  const s = store.get();
  const task = s.abiTask;
  const solvedCount = s.completedAbiIds.length;
  const alreadySolved = s.completedAbiIds.includes(task.labPreset.experimentId);

  setSafeHtml(
    container,
    `
    <div class="abi-shell">
      <div class="abi-header-bar">
        <div>
          <h1 style="font-size:18px;font-weight:600;margin:0;">Klausur- &amp; Abitur-Trainer</h1>
          <div class="text-secondary-p" style="font-size:12px;margin-top:2px;">Parametrische Rechen-, Herleitungs- und Beurteilungsaufgaben über alle 9 Fachbereiche</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="abi-tag" id="abi-timer-readout" title="Optionaler Klausur-Timer">${formatClock(timerSeconds)}</span>
          <button class="icon-btn" id="btn-abi-timer-toggle">${timerActive ? 'Timer Pause' : 'Timer Start'}</button>
          <button class="icon-btn" id="btn-abi-timer-reset">45:00</button>
          <span class="abi-tag">${solvedCount} gelöst</span>
        </div>
      </div>

      <div class="abi-domain-tabs" role="tablist" aria-label="Fachbereich für Klausuraufgaben">
        <button class="chip ${s.abiDomainFilter === 'all' ? 'active' : ''}" data-abi-dom="all">Alle (9)</button>
        ${DOMAINS.map(
          (d) =>
            `<button class="chip ${s.abiDomainFilter === d.id ? 'active' : ''}" data-abi-dom="${d.id}">${d.code} · ${d.title}</button>`
        ).join('')}
      </div>

      <article class="abi-task-sheet">
        <div class="abi-meta-row">
          <span class="abi-tag">${task.operator}</span>
          <span class="abi-tag">${task.afb}</span>
          <span class="abi-tag">${task.be} BE</span>
          <span>${renderRichMath(task.topic)}</span>
          ${alreadySolved ? '<span class="abi-tag" style="border-color:var(--accent-forceEl);">Gelöst</span>' : ''}
        </div>

        <h2 style="font-size:16px;font-weight:600;margin:0;">${renderRichMath(task.title)}</h2>
        <div class="abi-prompt">${renderRichMath(task.prompt)}</div>

        <form class="abi-answer-bar" id="abi-answer-form">
          <label for="abi-answer-input" style="font-size:12px;font-weight:500;">Ergebnis:</label>
          <input id="abi-answer-input" class="abi-num-input" type="text" value="${escapeAttr(lastInput)}" placeholder="z. B. 4,25" autocomplete="off" />
          <span class="mono" style="font-size:12px;color:var(--text-secondary);">${escapeAttr(task.unit)}</span>
          <button type="submit" class="icon-btn primary">Prüfen</button>
          <button type="button" class="icon-btn" id="btn-abi-new">Neue Aufgabe</button>
          <button type="button" class="icon-btn" id="btn-abi-open-lab" style="margin-left:auto;">Im Labor nachbauen &amp; prüfen</button>
        </form>

        ${
          lastFeedback
            ? `<div class="abi-feedback ${lastFeedback.ok ? 'ok' : 'err'}" role="status">${renderRichMath(lastFeedback.text)}</div>`
            : ''
        }

        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px;">
          <span class="card-label" style="margin:0;">Musterlösung (${revealedSteps}/${task.solutionSteps.length} Schritte)</span>
          <div style="display:flex;gap:6px;">
            ${
              revealedSteps < task.solutionSteps.length
                ? '<button class="icon-btn" id="btn-abi-step-next">Nächster Rechenschritt</button>'
                : ''
            }
            <button class="icon-btn" id="btn-abi-step-all">${revealedSteps < task.solutionSteps.length ? 'Lösung zeigen' : 'Verbergen'}</button>
          </div>
        </div>

        ${
          revealedSteps > 0
            ? `<div class="abi-steps-list">
                ${task.solutionSteps
                  .slice(0, revealedSteps)
                  .map(
                    (st, i) => `<div class="abi-step-card">
                      <div style="font-size:11.5px;color:var(--text-secondary);margin-bottom:4px;">${i + 1}. ${renderRichMath(st.label)}</div>
                      <div>${katexToHtml(st.latex, true)}</div>
                    </div>`
                  )
                  .join('')}
              </div>`
            : ''
        }
      </article>
    </div>
  `
  );

  const rerender = () => renderAbiTrainerView(container);

  container.querySelectorAll<HTMLButtonElement>('[data-abi-dom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dom = btn.dataset.abiDom as DomainId | 'all';
      revealedSteps = 0;
      lastFeedback = null;
      lastInput = '';
      store.update({ abiDomainFilter: dom, abiTask: generateAbiTask(dom), abiShowSolution: false });
      rerender();
    });
  });

  container.querySelector('#abi-answer-form')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const inp = container.querySelector<HTMLInputElement>('#abi-answer-input');
    lastInput = inp?.value ?? '';
    const res = evaluateAbiAnswer(task, lastInput);
    lastFeedback = { ok: res.correct, text: res.feedback };
    if (res.correct) {
      store.markAbiCompleted(task.labPreset.experimentId);
    }
    rerender();
  });

  container.querySelector('#btn-abi-new')?.addEventListener('click', () => {
    revealedSteps = 0;
    lastFeedback = null;
    lastInput = '';
    store.update({ abiTask: generateAbiTask(store.get().abiDomainFilter), abiShowSolution: false });
    rerender();
  });

  container.querySelector('#btn-abi-open-lab')?.addEventListener('click', () => {
    store.selectExperiment(task.labPreset.experimentId, task.labPreset.params, 'lab');
  });

  container.querySelector('#btn-abi-step-next')?.addEventListener('click', () => {
    revealedSteps = Math.min(task.solutionSteps.length, revealedSteps + 1);
    rerender();
  });

  container.querySelector('#btn-abi-step-all')?.addEventListener('click', () => {
    revealedSteps = revealedSteps < task.solutionSteps.length ? task.solutionSteps.length : 0;
    rerender();
  });

  container.querySelector('#btn-abi-timer-toggle')?.addEventListener('click', () => {
    timerActive = !timerActive;
    if (timerActive && timerInterval === null) {
      timerInterval = window.setInterval(() => {
        if (!timerActive) return;
        timerSeconds = Math.max(0, timerSeconds - 1);
        const el = document.getElementById('abi-timer-readout');
        if (el) el.textContent = formatClock(timerSeconds);
        if (timerSeconds === 0) {
          timerActive = false;
        }
      }, 1000);
    }
    rerender();
  });

  container.querySelector('#btn-abi-timer-reset')?.addEventListener('click', () => {
    timerActive = false;
    timerSeconds = 45 * 60;
    rerender();
  });
}
