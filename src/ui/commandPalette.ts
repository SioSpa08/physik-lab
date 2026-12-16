import { NATURAL_CONSTANTS } from '../physics/constants';
import { ALL_FORMULAS, EXPERIMENTS } from '../physics/curriculum/catalog';
import { store, type AppMode } from '../state/store';
import { setSafeHtml } from './domSafe';

interface CmdItem {
  title: string;
  tag: string;
  keywords: string;
  run: () => void;
}

function buildIndex(): CmdItem[] {
  const items: CmdItem[] = [
    { title: 'Startseite', tag: 'Ansicht', keywords: 'start home uebersicht', run: () => store.update({ mode: 'home' }) },
    { title: `Themen (${EXPERIMENTS.length})`, tag: 'Ansicht', keywords: 'themen grid bibliothek jahrgang ef q1 q2', run: () => store.update({ mode: 'topics' }) },
    { title: 'Mindmap', tag: 'Ansicht', keywords: 'mindmap konnektoren graph vernetzung', run: () => store.update({ mode: 'mindmap' }) },
    { title: 'Klausur- & Abitur-Trainer', tag: 'Training', keywords: 'klausur abitur aufgaben trainer ueben pruefung', run: () => store.update({ mode: 'abi' }) },
    { title: 'Werkbank', tag: 'Werkzeug', keywords: 'werkbank sandbox schaltplan steckbrett messgeraete', run: () => store.openTopicSubTab('sandbox') },
    { title: 'Formeln', tag: 'Werkzeug', keywords: 'formel umstellen wtr rechner konstanten', run: () => store.update({ mode: 'formula', formulaScope: 'all' }) },
    { title: 'Lehrmodus', tag: 'Werkzeug', keywords: 'lehrmodus lernen kurs', run: () => store.openTopicSubTab('teach') },
  ];

  for (const exp of EXPERIMENTS) {
    items.push({
      title: exp.title,
      tag: exp.topicGroup,
      keywords: `${exp.title} ${exp.shortTitle} ${exp.topicGroup} ${exp.id === 'em-braun' ? 'braunsche röhre crt' : ''} ${exp.experimentsList.join(' ')}`,
      run: () => {
        store.selectExperiment(exp.id);
        const curMode: AppMode = store.get().mode;
        store.update({ mode: curMode === 'teach' ? 'teach' : 'lab' });
      },
    });
  }

  for (const f of ALL_FORMULAS) {
    items.push({
      title: f.name,
      tag: 'Formel',
      keywords: `${f.name} ${f.latex}`,
      run: () =>
        store.update({
          mode: 'formula',
          selectedFormulaId: f.id,
          selectedSolveVar: f.variables[1]?.symbol ?? f.variables[0]?.symbol ?? '',
        }),
    });
  }

  for (const c of NATURAL_CONSTANTS) {
    items.push({
      title: `${c.symbol} ${c.name} (${c.displayValue} ${c.unit})`,
      tag: 'Konstante',
      keywords: `${c.symbol} ${c.name} ${c.domain}`,
      run: () => store.update({ mode: 'formula' }),
    });
  }

  return items;
}

export function mountCommandPalette(backdrop: HTMLElement): () => void {
  const allItems = buildIndex();
  let query = '';
  let selectedIdx = 0;

  const render = () => {
    const open = store.get().cmdOpen;
    backdrop.classList.toggle('hidden', !open);
    if (!open) return;

    const q = query.trim().toLowerCase();
    const matches = allItems
      .filter((it) => !q || it.title.toLowerCase().includes(q) || it.keywords.toLowerCase().includes(q))
      .slice(0, 14);
    selectedIdx = Math.min(selectedIdx, Math.max(0, matches.length - 1));

    const resultsEl = backdrop.querySelector('.cmd-results');
    if (resultsEl) {
      setSafeHtml(
        resultsEl,
        matches
          .map(
            (m, idx) => `<button class="cmd-row ${idx === selectedIdx ? 'selected' : ''}" data-cmd-idx="${idx}">
            <span>${m.title}</span>
            <span class="cmd-tag">${m.tag}</span>
          </button>`
          )
          .join('')
      );

      resultsEl.querySelectorAll<HTMLButtonElement>('[data-cmd-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = matches[Number(btn.dataset.cmdIdx)];
          if (item) {
            store.update({ cmdOpen: false });
            item.run();
          }
        });
      });
    }
  };

  setSafeHtml(
    backdrop,
    `
    <div class="cmd-modal">
      <input id="cmd-input" class="cmd-input" type="text" placeholder="Suchen" />
      <div class="cmd-results"></div>
    </div>
  `
  );

  const input = backdrop.querySelector('#cmd-input') as HTMLInputElement;

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) store.update({ cmdOpen: false });
  });

  input.addEventListener('input', () => {
    query = input.value;
    selectedIdx = 0;
    render();
  });

  input.addEventListener('keydown', (e) => {
    const q = query.trim().toLowerCase();
    const matches = allItems
      .filter((it) => !q || it.title.toLowerCase().includes(q) || it.keywords.toLowerCase().includes(q))
      .slice(0, 14);

    if (e.key === 'Escape') {
      store.update({ cmdOpen: false });
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectedIdx = Math.min(matches.length - 1, selectedIdx + 1);
      render();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectedIdx = Math.max(0, selectedIdx - 1);
      render();
    } else if (e.key === 'Enter' && matches[selectedIdx]) {
      e.preventDefault();
      store.update({ cmdOpen: false });
      matches[selectedIdx].run();
    }
  });

  const onGlobalKey = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      const next = !store.get().cmdOpen;
      store.update({ cmdOpen: next });
      if (next) {
        query = '';
        input.value = '';
        selectedIdx = 0;
        render();
        setTimeout(() => input.focus(), 10);
      }
    }
  };
  window.addEventListener('keydown', onGlobalKey);

  const unsub = store.subscribe((st, changed) => {
    if (changed.has('cmdOpen')) {
      render();
      if (st.cmdOpen) {
        query = '';
        input.value = '';
        setTimeout(() => input.focus(), 10);
      }
    }
  });

  return () => {
    window.removeEventListener('keydown', onGlobalKey);
    unsub();
  };
}
