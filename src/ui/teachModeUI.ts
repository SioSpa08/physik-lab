import { EXPERIMENT_BY_ID, EXPERIMENTS } from '../physics/curriculum/catalog';
import { getConnectorsForExperiment } from '../physics/curriculum/connectors';
import { getDidacticJourney } from '../physics/curriculum/teachCurriculum';
import type { ExperimentSnapshot, ParamValues } from '../physics/simulations/types';
import { store } from '../state/store';
import { setSafeHtml } from './domSafe';
import { katexToHtml, renderRichMath } from './katexHelper';

const STAGES = ['Beispiel', 'Vorwissen', 'Warum', 'Formel', 'Aufgabe', 'Check'];

/**
 * Step-by-step Socratic Lehrmodus.
 * Never auto-jumps: reveals one physical idea at a time with full explanations and 3D camera links.
 */
export function renderTeachRightPanel(
  tabBar: HTMLElement,
  body: HTMLElement,
  snap: ExperimentSnapshot,
  onFocusCamera?: (presetId?: string, params?: ParamValues) => void
): void {
  const s = store.get();
  const spec = EXPERIMENT_BY_ID[s.experimentId];
  const lesson = spec.teachLesson;
  const journey = getDidacticJourney(spec.id);
  const missionSolved = lesson.checkMission(snap.metrics);
  const doneCount = s.completedTeachIds.length;
  const stage = Math.max(0, Math.min(5, s.teachStage));
  const sub = Math.max(1, s.teachSubStep);

  setSafeHtml(
    tabBar,
    `
    <button class="tab-btn ${s.rightTab !== 'controls' ? 'active' : ''}" data-teach-rtab="understand">Lernpfad (${doneCount}/${EXPERIMENTS.length})</button>
    <button class="tab-btn ${s.rightTab === 'controls' ? 'active' : ''}" data-teach-rtab="controls">Steuerung &amp; Graph</button>
  `
  );

  tabBar.querySelectorAll<HTMLButtonElement>('[data-teach-rtab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.update({ rightTab: btn.dataset.teachRtab as 'understand' | 'controls' });
    });
  });

  if (s.rightTab === 'controls') {
    return;
  }

  let stageHtml = '';
  let maxSubForStage = 1;

  if (stage === 0) {
    maxSubForStage = 2;
    const shownSub = Math.min(sub, maxSubForStage);
    stageHtml = `
      <div class="teach-step-card">
        <div class="card-label">Alltagsbeispiel</div>
        <h3 style="font-size:14px;font-weight:500;line-height:1.35;">${renderRichMath(journey.everydayExampleTitle)}</h3>
        <p style="font-size:12.5px;line-height:1.6;color:var(--text-primary);">${renderRichMath(journey.everydayExampleText)}</p>

        ${
          shownSub >= 2
            ? `<div class="insight-box" style="margin-top:4px;">
                <strong>Leitfrage</strong><br/>
                ${renderRichMath(journey.guidingQuestion)}
              </div>`
            : `<button class="icon-btn" id="btn-teach-reveal-sub" style="align-self:flex-start;margin-top:4px;">Leitfrage zeigen</button>`
        }
      </div>
    `;
  } else if (stage === 1) {
    maxSubForStage = Math.max(1, journey.bridges.length);
    const shownSub = Math.min(sub, maxSubForStage);
    stageHtml = `
      <div class="teach-step-card">
        <div class="card-label">Vorwissen (${shownSub}/${maxSubForStage})</div>

        <div style="display:flex;flex-direction:column;gap:8px;">
          ${journey.bridges
            .slice(0, shownSub)
            .map(
              (br) => `
              <div class="teach-bridge-box">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                  <strong style="font-size:12.5px;font-weight:500;color:var(--text-primary);">${renderRichMath(br.knownTitle)}</strong>
                  ${
                    br.knownTopicId
                      ? `<button class="chip" data-teach-jump="${br.knownTopicId}">Nachsehen</button>`
                      : ''
                  }
                </div>
                <p style="font-size:12px;color:var(--text-secondary);line-height:1.55;margin-top:4px;">${renderRichMath(br.explanation)}</p>
                <div class="teach-whats-new">
                  <strong>Neu hier:</strong> ${renderRichMath(br.whatsNew)}
                </div>
              </div>
            `
            )
            .join('')}
        </div>

        ${
          shownSub < maxSubForStage
            ? `<button class="icon-btn primary" id="btn-teach-reveal-sub" style="align-self:flex-start;">Nächste Brücke (${shownSub + 1}/${maxSubForStage})</button>`
            : journey.outlook && journey.outlook.length > 0
              ? `<div class="teach-outlook-box">
                  <div class="card-label">Ausblick: Hier wendest du das später an</div>
                  <div class="compact-link-list">
                    ${journey.outlook
                      .map(
                        (o) => `<button class="compact-link-row" data-teach-jump="${o.targetId}">
                          <span class="compact-link-target">→ ${o.title}</span>
                          <span class="compact-link-rel">${renderRichMath(o.relation)}</span>
                        </button>`
                      )
                      .join('')}
                  </div>
                </div>`
              : ''
        }
      </div>
    `;
  } else if (stage === 2) {
    maxSubForStage = Math.max(1, journey.whySteps.length);
    const shownSub = Math.min(sub, maxSubForStage);
    stageHtml = `
      <div class="teach-step-card">
        <div class="card-label">Warum passiert das? (${shownSub}/${maxSubForStage})</div>

        <div style="display:flex;flex-direction:column;gap:8px;">
          ${journey.whySteps
            .slice(0, shownSub)
            .map(
              (ws, idx) => `
              <div class="teach-why-item ${idx === shownSub - 1 ? 'current' : ''}">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <div style="font-weight:500;font-size:12.5px;">${idx + 1}. ${renderRichMath(ws.title)}</div>
                  ${
                    ws.cameraPresetId
                      ? `<button class="chip" data-teach-focus="${ws.cameraPresetId}">Im 3D zeigen</button>`
                      : ''
                  }
                </div>
                <div style="font-size:12px;color:var(--text-primary);margin-top:4px;line-height:1.5;">
                  ${renderRichMath(ws.whatHappens)}
                </div>
                <div class="teach-why-reason">
                  <strong style="color:var(--text-primary);font-weight:500;">Ursache:</strong>
                  ${renderRichMath(ws.whyItHappens)}
                </div>
              </div>
            `
            )
            .join('')}
        </div>

        ${
          shownSub < maxSubForStage
            ? `<button class="icon-btn primary" id="btn-teach-reveal-sub" style="align-self:flex-start;">Schritt ${shownSub + 1} von ${maxSubForStage}</button>`
            : `<div class="insight-box"><strong>Kernprinzip:</strong> ${renderRichMath(spec.understand.keyInsight)}</div>`
        }
      </div>
    `;
  } else if (stage === 3) {
    maxSubForStage = Math.max(1, spec.derivation.length);
    const shownSub = Math.min(sub, maxSubForStage);
    stageHtml = `
      <div class="teach-step-card">
        <div class="card-label">Herleitung (${shownSub}/${maxSubForStage})</div>

        <div style="display:flex;flex-direction:column;gap:8px;">
          ${spec.derivation
            .slice(0, shownSub)
            .map(
              (st, idx) => `
              <div class="teach-why-item ${idx === shownSub - 1 ? 'current' : ''}">
                <div style="font-weight:500;font-size:12.5px;margin-bottom:4px;">${idx + 1}. ${renderRichMath(st.title)}</div>
                <div style="font-size:12px;color:var(--text-secondary);margin-bottom:6px;line-height:1.5;">${renderRichMath(st.explanation)}</div>
                <div class="formula-box">${katexToHtml(st.latex, true)}</div>
              </div>
            `
            )
            .join('')}
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          ${
            shownSub < maxSubForStage
              ? `<button class="icon-btn primary" id="btn-teach-reveal-sub">Nächster Schritt (${shownSub + 1}/${maxSubForStage})</button>`
              : `<button class="icon-btn" id="btn-teach-open-formula">In Formeln umstellen</button>`
          }
        </div>
      </div>
    `;
  } else if (stage === 4) {
    stageHtml = `
      <div class="mission-box ${missionSolved ? 'solved' : ''}" id="teach-mission-box">
        <div class="card-label" style="color:${missionSolved ? 'var(--accent-forceEl)' : 'var(--accent-electric)'};">
          ${missionSolved ? 'Aufgabe gelöst' : 'Aufgabe im Labor'}
        </div>
        <div style="font-weight:500;font-size:13.5px;">${renderRichMath(lesson.missionTitle)}</div>
        <p style="color:var(--text-secondary);font-size:12.5px;line-height:1.5;">${renderRichMath(lesson.missionInstruction)}</p>
        <div class="formula-box mono" id="teach-mission-status" style="font-size:12px;">
          ${renderRichMath(lesson.missionProgressText(snap.metrics))}
        </div>
        <div>
          <button class="chip" id="btn-teach-hint">${s.teachShowHint ? 'Hinweis ausblenden' : 'Hinweis'}</button>
          ${
            s.teachShowHint
              ? `<div class="insight-box" style="margin-top:6px;">${renderRichMath(journey.missionHint)}</div>`
              : ''
          }
        </div>
      </div>
    `;
  } else {
    const choice = s.teachQuizChoice;
    const isCorrect = choice === lesson.quizCorrectIndex;
    const nextLinks = getConnectorsForExperiment(spec.id)
      .filter((item) => item.direction === 'out')
      .slice(0, 3);

    stageHtml = `
      <div class="teach-step-card">
        <div class="card-label">Verständnis-Check</div>
        <p style="font-weight:500;font-size:13px;line-height:1.45;">${renderRichMath(lesson.quizQuestion)}</p>
        <div style="display:flex;flex-direction:column;gap:6px;margin-top:4px;">
          ${lesson.quizChoices
            .map((ch, idx) => {
              let cls = 'quiz-option';
              if (choice !== null) {
                if (idx === lesson.quizCorrectIndex) cls += ' correct';
                else if (idx === choice) cls += ' wrong';
              }
              return `<button class="${cls}" data-quiz-choice="${idx}">${String.fromCharCode(65 + idx)}) ${renderRichMath(ch)}</button>`;
            })
            .join('')}
        </div>
        ${
          choice !== null
            ? `<div class="insight-box" style="margin-top:6px;border-left-color:${isCorrect ? 'var(--accent-forceEl)' : 'var(--accent-lorentz)'};">
                <strong>${isCorrect ? 'Richtig:' : 'Erklärung:'}</strong> ${renderRichMath(lesson.quizExplanation)}
              </div>`
            : ''
        }
      </div>

      ${
        nextLinks.length > 0
          ? `<div class="card">
              <div class="card-label">Weiterführende Themen</div>
              <div class="connector-list">
                ${nextLinks
                  .map((item) => {
                    const target = EXPERIMENT_BY_ID[item.targetId];
                    if (!target) return '';
                    return `<button class="connector-link" data-teach-jump="${target.id}">
                      <div class="connector-link-top"><span>${target.shortTitle}</span></div>
                      <div class="connector-link-sub">${renderRichMath(item.connector.relation)}</div>
                    </button>`;
                  })
                  .join('')}
              </div>
            </div>`
          : ''
      }
    `;
  }

  const expIndex = EXPERIMENTS.findIndex((e) => e.id === spec.id);
  const nextExp = EXPERIMENTS[(expIndex + 1) % EXPERIMENTS.length];

  setSafeHtml(
    body,
    `
    <div class="stage-stepper stage-stepper-6">
      ${STAGES.map(
        (label, idx) =>
          `<button class="stage-pill ${stage === idx ? 'active' : idx < stage ? 'done' : ''}" data-teach-stage="${idx}">${label}</button>`
      ).join('')}
    </div>

    ${stageHtml}

    <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;gap:8px;">
      <button class="icon-btn" id="btn-stage-prev" ${stage === 0 ? 'disabled' : ''}>Zurück</button>
      ${
        stage < 5
          ? `<button class="icon-btn primary" id="btn-stage-next">Weiter: ${STAGES[stage + 1]}</button>`
          : `<button class="icon-btn primary" id="btn-next-topic">${nextExp.shortTitle}</button>`
      }
    </div>
  `
  );

  body.querySelectorAll<HTMLButtonElement>('[data-teach-stage]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.update({
        teachStage: Number(btn.dataset.teachStage),
        teachSubStep: 1,
        teachShowHint: false,
      });
    });
  });

  body.querySelector('#btn-teach-reveal-sub')?.addEventListener('click', () => {
    store.update({ teachSubStep: sub + 1 });
  });

  body.querySelector('#btn-teach-hint')?.addEventListener('click', () => {
    store.update({ teachShowHint: !s.teachShowHint });
  });

  body.querySelector('#btn-teach-open-formula')?.addEventListener('click', () => {
    store.openTopicSubTab('formula');
  });

  body.querySelector('#btn-stage-prev')?.addEventListener('click', () => {
    store.update({ teachStage: Math.max(0, stage - 1), teachSubStep: 1, teachShowHint: false });
  });

  body.querySelector('#btn-stage-next')?.addEventListener('click', () => {
    store.update({ teachStage: Math.min(5, stage + 1), teachSubStep: 1, teachShowHint: false });
  });

  body.querySelector('#btn-next-topic')?.addEventListener('click', () => {
    store.selectExperiment(nextExp.id, undefined, 'teach');
  });

  body.querySelectorAll<HTMLButtonElement>('[data-teach-focus]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onFocusCamera?.(btn.dataset.teachFocus);
    });
  });

  body.querySelectorAll<HTMLButtonElement>('[data-teach-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.teachJump;
      if (id && EXPERIMENT_BY_ID[id]) {
        store.selectExperiment(id, undefined, 'teach');
      }
    });
  });

  body.querySelectorAll<HTMLButtonElement>('[data-quiz-choice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.quizChoice);
      store.update({ teachQuizChoice: idx });
      if (idx === lesson.quizCorrectIndex) {
        store.markTeachCompleted(spec.id);
      }
    });
  });
}

export function updateLiveTeachMission(body: HTMLElement, snap: ExperimentSnapshot): void {
  const s = store.get();
  if (s.mode !== 'teach' || s.teachStage !== 4) return;
  const spec = EXPERIMENT_BY_ID[s.experimentId];
  const box = body.querySelector('#teach-mission-box');
  const status = body.querySelector('#teach-mission-status');
  if (!box || !status) return;
  const solved = spec.teachLesson.checkMission(snap.metrics);
  box.classList.toggle('solved', solved);
  setSafeHtml(status, renderRichMath(spec.teachLesson.missionProgressText(snap.metrics)));
}
