import { store } from '../state/store';
import { setSafeHtml } from './domSafe';

export type LegalTabId = 'privacy' | 'imprint' | 'licenses';

const STORAGE_KEY = 'physik-lab-state-v4';

let activeTab: LegalTabId = 'privacy';
let backdropEl: HTMLElement | null = null;
let lastTriggerEl: HTMLElement | null = null;
let storageClearedMsg = false;

/**
 * Clean, restrained 1px hairline footer rendered on non-simulation pages
 * (Startseite, Themen, Formeln, Mindmap inspector). Uses event delegation via
 * `mountLegalDialog()` so every link opens the accessible Legal modal in 1 click.
 */
export function renderLegalFooterHtml(compact = false): string {
  if (compact) {
    return `
      <footer class="legal-footer legal-footer-compact" aria-label="Rechtliche Informationen">
        <button type="button" class="legal-link-btn" data-legal-tab="privacy">Datenschutz</button>
        <span class="legal-sep" aria-hidden="true">·</span>
        <button type="button" class="legal-link-btn" data-legal-tab="imprint">Hinweise &amp; Haftung</button>
        <span class="legal-sep" aria-hidden="true">·</span>
        <button type="button" class="legal-link-btn" data-legal-tab="licenses">Lizenzen &amp; Barrierefreiheit</button>
      </footer>
    `;
  }
  return `
    <footer class="legal-footer" aria-label="Rechtliche Informationen">
      <div class="legal-footer-meta">
        <span>Physik Lab · Privates, nicht-kommerzielles Bildungsprojekt</span>
        <span class="legal-sep" aria-hidden="true">·</span>
        <span>Keine Cookies · Kein Tracking · 100 % lokal im Browser</span>
      </div>
      <nav class="legal-footer-links" aria-label="Rechtliche Hinweise">
        <button type="button" class="legal-link-btn" data-legal-tab="privacy">Datenschutz (DSGVO)</button>
        <button type="button" class="legal-link-btn" data-legal-tab="imprint">Rechtliche Hinweise &amp; Haftung</button>
        <button type="button" class="legal-link-btn" data-legal-tab="licenses">Barrierefreiheit &amp; Lizenzen</button>
      </nav>
    </footer>
  `;
}

function renderTabBody(tab: LegalTabId): string {
  if (tab === 'privacy') {
    let hasLocalState = false;
    try {
      hasLocalState = Boolean(window.localStorage.getItem(STORAGE_KEY));
    } catch {
      hasLocalState = false;
    }

    return `
      <div class="legal-section">
        <h3>1. Grundsatz: Datensparsamkeit &amp; lokale Ausführung</h3>
        <p>
          Diese Webanwendung ist ein rein statisches, clientseitiges Lern- und Simulationswerkzeug.
          Alle physikalischen Berechnungen, 3D- und 2D-Darstellungen, Formelumstellungen sowie CSV-Exporte
          finden ausschließlich lokal im Browser Ihres Endgeräts statt. Es werden <strong>keine Cookies</strong>,
          <strong>kein Tracking</strong>, <strong>keine Analyse- oder Werbedienste</strong> und
          <strong>keine externen Schriftarten</strong> (insbesondere kein Abruf von Google Fonts oder fremden CDNs) eingesetzt.
        </p>
      </div>

      <div class="legal-section">
        <h3>2. Technisches Hosting &amp; Server-Logfiles (Art. 6 Abs. 1 lit. f DSGVO)</h3>
        <p>
          Die statischen Dateien dieser Website werden über eine externe Hosting-Infrastruktur
          (Cloudflare Pages / GitHub Pages) bereitgestellt. Beim Aufruf übermittelt Ihr Browser aus technischen Gründen
          Verbindungsdaten (z. B. IP-Adresse, Zeitpunkt des Abrufs, angeforderte Datei, HTTP-Statuscode, Browser- und Betriebssystemtyp)
          an den jeweiligen Hosting-Anbieter, um die Website auszuliefern und vor Missbrauch zu schützen.
          Es erfolgt keine Zusammenführung dieser Daten mit anderen Datenquellen und keine Profilbildung.
        </p>
      </div>

      <div class="legal-section">
        <h3>3. Lokale Browserspeicherung (§ 25 Abs. 2 Nr. 2 TDDDG)</h3>
        <p>
          Ausschließlich zur Speicherung Ihrer ausdrücklich gewählten Darstellungs- und Lernpräferenzen
          (Farbschema <code>Obsidian</code> / <code>Daylight</code> sowie lokal abgehakte Lernpfade)
          wird im <code>localStorage</code> Ihres Browsers der Schlüssel <code>${STORAGE_KEY}</code> gespeichert.
          Diese Angaben verlassen Ihr Endgerät nicht und können jederzeit mit einem Klick gelöscht werden:
        </p>
        <div class="legal-storage-row">
          <button type="button" class="icon-btn" id="btn-legal-clear-storage" ${!hasLocalState && !storageClearedMsg ? 'disabled' : ''}>
            Lokale Browser-Daten löschen
          </button>
          <span class="legal-storage-status" id="legal-storage-status">
            ${
              storageClearedMsg
                ? 'Alle lokal gespeicherten Einstellungen wurden gelöscht.'
                : hasLocalState
                  ? 'Aktuell gespeichert: Farbschema & lokaler Lernfortschritt.'
                  : 'Aktuell sind keine lokalen Daten gespeichert.'
            }
          </span>
        </div>
      </div>

      <div class="legal-section">
        <h3>4. Ihre Rechte nach DSGVO (Art. 15–21 &amp; Art. 77 DSGVO)</h3>
        <p>
          Sie haben im Rahmen der gesetzlichen Bestimmungen das Recht auf Auskunft, Berichtigung, Löschung,
          Einschränkung der Verarbeitung sowie Widerspruch gegen die Verarbeitung personenbezogener Daten
          und ein Beschwerderecht bei einer zuständigen Datenschutz-Aufsichtsbehörde
          (in Nordrhein-Westfalen: Landesbeauftragte für Datenschutz und Informationsfreiheit NRW).
        </p>
      </div>
    `;
  }

  if (tab === 'imprint') {
    return `
      <div class="legal-section">
        <h3>1. Einordnung des Angebots (§ 5 DDG)</h3>
        <p>
          <strong>Physik Lab</strong> ist ein rein privates, nicht-kommerzielles Bildungs- und Lernprojekt
          für den naturwissenschaftlichen Unterricht und das eigenständige Verständnis physikalischer Zusammenhänge.
          Es verfolgt keinerlei Gewinnerzielungsabsicht, enthält weder Werbung noch Affiliate-Links,
          bietet keine entgeltlichen Dienste an und betreibt keine journalistisch-redaktionelle Berichterstattung
          im Sinne des § 18 Abs. 2 MStV.
        </p>
      </div>

      <div class="legal-section">
        <h3>2. Fachliche Sorgfalt &amp; Haftungsausschluss</h3>
        <p>
          Alle Modelle, Simulationen, Herleitungen und Formeln orientieren sich an den physikalischen Standards
          der gymnasialen Oberstufe sowie an DIN 1301 (SI-Einheiten) und werden laufend geprüft.
          Dennoch dienen alle Darstellungen ausschließlich didaktischen Lehr-, Lern- und Anschauungszwecken.
          Für die vollständige Richtigkeit, Aktualität oder Eignung für reale technische, industrielle oder
          sicherheitskritische Berechnungen wird keine Gewähr und keine Haftung übernommen.
        </p>
      </div>

      <div class="legal-section">
        <h3>3. Urheberrecht &amp; Nutzungsrechte</h3>
        <p>
          Die erstellten Simulationen, Texte, Aufgaben und grafischen Darstellungen unterliegen dem deutschen Urheberrecht.
          Die unentgeltliche Nutzung im privaten Rahmen sowie im schulischen oder universitären Unterricht
          (z. B. Demonstration am Smartboard, iPad-Einsatz im Kurs oder Selbststudium) ist ausdrücklich erlaubt.
          Eine kommerzielle Weiterverwertung ohne Zustimmung ist nicht gestattet.
        </p>
      </div>
    `;
  }

  return `
    <div class="legal-section">
      <h3>1. Erklärung zur Barrierefreiheit (WCAG 2.2 AA)</h3>
      <p>
        Physik Lab wird konsequent nach den Kriterien der <strong>WCAG 2.2 Konformitätsstufe AA</strong> gestaltet:
      </p>
      <ul class="legal-list">
        <li>Vollständige Tastaturbedienbarkeit (<code>Tab</code>, <code>Alt+←</code>, <code>⌘/Strg+K</code>, <code>?</code>, <code>Leertaste</code>, <code>R</code>, <code>F</code>, <code>L</code>, <code>Esc</code>) inkl. Skip-Link zum Hauptinhalt.</li>
        <li>Kontrastgeprüfte Farbschemata (<code>Obsidian</code> dunkel &amp; <code>Daylight</code> hell, Kontrastverhältnis ≥ 4,5:1).</li>
        <li>Respektierung der Systemeinstellung <code>prefers-reduced-motion</code> (Animationen werden automatisch beruhigt/pausiert).</li>
        <li>Touch- und iPad-optimierte Bedienflächen sowie semantische ARIA-Struktur und Screenreader-Labels.</li>
      </ul>
    </div>

    <div class="legal-section">
      <h3>2. Eingesetzte Open-Source-Bibliotheken (MIT-Lizenzen)</h3>
      <p>Diese Anwendung nutzt folgende Open-Source-Software unter der jeweiligen MIT-Lizenz:</p>
      <div class="constants-table-wrap">
        <table class="constants-table">
          <thead>
            <tr><th>Bibliothek</th><th>Zweck</th><th>Lizenz &amp; Rechteinhaber</th></tr>
          </thead>
          <tbody>
            <tr>
              <td class="mono">three</td>
              <td>3D-WebGL-Darstellung</td>
              <td>MIT License · © 2010–2025 three.js authors</td>
            </tr>
            <tr>
              <td class="mono">katex</td>
              <td>Mathematischer Formelsatz</td>
              <td>MIT License · © 2013–2025 Khan Academy &amp; contributors</td>
            </tr>
            <tr>
              <td class="mono">mathlive</td>
              <td>Interaktive Formeleingabe</td>
              <td>MIT License · © 2018–2025 Arno Gourdol</td>
            </tr>
            <tr>
              <td class="mono">@cortex-js/compute-engine</td>
              <td>Symbolische Äquivalenzprüfung</td>
              <td>MIT License · © 2020–2025 Arno Gourdol</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="legal-mit-note">
        MIT-Kurzvermerk: Permission is hereby granted, free of charge, to any person obtaining a copy of the above software
        to use, copy, modify, merge, publish, and distribute copies, subject to inclusion of the above copyright notices.
        THE SOFTWARE IS PROVIDED &ldquo;AS IS&rdquo;, WITHOUT WARRANTY OF ANY KIND.
      </p>
    </div>
  `;
}

function renderModal(): void {
  if (!backdropEl) return;
  setSafeHtml(
    backdropEl,
    `
    <div class="legal-modal">
      <div class="shortcuts-head">
        <h2 id="legal-modal-title">Rechtliches, Datenschutz &amp; Lizenzen</h2>
        <button type="button" class="icon-btn" id="btn-legal-close" aria-label="Dialog schließen">×</button>
      </div>

      <div class="legal-tabbar" role="tablist" aria-label="Rechtliche Bereiche">
        <button type="button" role="tab" aria-selected="${activeTab === 'privacy'}" class="legal-tab-btn ${activeTab === 'privacy' ? 'active' : ''}" data-legal-switch="privacy">Datenschutz</button>
        <button type="button" role="tab" aria-selected="${activeTab === 'imprint'}" class="legal-tab-btn ${activeTab === 'imprint' ? 'active' : ''}" data-legal-switch="imprint">Hinweise &amp; Haftung</button>
        <button type="button" role="tab" aria-selected="${activeTab === 'licenses'}" class="legal-tab-btn ${activeTab === 'licenses' ? 'active' : ''}" data-legal-switch="licenses">Barrierefreiheit &amp; Lizenzen</button>
      </div>

      <div class="legal-modal-body" role="tabpanel">
        ${renderTabBody(activeTab)}
      </div>
    </div>
  `
  );

  backdropEl.querySelector('#btn-legal-close')?.addEventListener('click', closeLegalModal);
  backdropEl.querySelectorAll<HTMLButtonElement>('[data-legal-switch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.legalSwitch as LegalTabId;
      storageClearedMsg = false;
      renderModal();
    });
  });

  backdropEl.querySelector('#btn-legal-clear-storage')?.addEventListener('click', () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
    store.update({ completedTeachIds: [] });
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ensure clean removal after store notification
    }
    storageClearedMsg = true;
    renderModal();
  });
}

export function openLegalModal(tab: LegalTabId = 'privacy', trigger?: HTMLElement | null): void {
  if (!backdropEl) return;
  lastTriggerEl = trigger ?? (document.activeElement as HTMLElement | null);
  activeTab = tab;
  storageClearedMsg = false;
  renderModal();
  backdropEl.classList.remove('hidden');
  (backdropEl.querySelector('#btn-legal-close') as HTMLButtonElement | null)?.focus();
}

export function closeLegalModal(): void {
  if (!backdropEl || backdropEl.classList.contains('hidden')) return;
  backdropEl.classList.add('hidden');
  lastTriggerEl?.focus();
}

export function isLegalModalOpen(): boolean {
  return Boolean(backdropEl && !backdropEl.classList.contains('hidden'));
}

export function mountLegalDialog(container: HTMLElement): void {
  backdropEl = container;
  backdropEl.addEventListener('click', (e) => {
    if (e.target === backdropEl) closeLegalModal();
  });

  // Delegated click listener so every footer link on any view opens the right legal tab
  document.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-legal-tab]');
    if (!btn) return;
    const tab = (btn.dataset.legalTab as LegalTabId) || 'privacy';
    openLegalModal(tab, btn);
  });
}
