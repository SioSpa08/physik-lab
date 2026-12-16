import { renderSVG } from 'uqr';
import { EXPERIMENT_BY_ID } from '../physics/curriculum/catalog';
import { store } from '../state/store';
import { serializeAppStateToHash } from '../state/urlSync';
import { escapeAttr, setSafeHtml } from './domSafe';

let modalEl: HTMLElement | null = null;

export function closeShareQrModal(): void {
  if (modalEl) {
    modalEl.classList.add('hidden');
  }
}

export function isShareQrModalOpen(): boolean {
  return Boolean(modalEl && !modalEl.classList.contains('hidden'));
}

/**
 * Opens an accessible offline QR & Deep-Link modal (100% client-side SVG via uqr).
 * Ideal for sharing an exact simulation state to iPads or classroom Smartboards.
 */
export function openShareQrModal(): void {
  const s = store.get();
  const hash = serializeAppStateToHash(s);
  const fullUrl = `${window.location.origin}${window.location.pathname}${hash}`;
  const spec = EXPERIMENT_BY_ID[s.experimentId];
  const qrSvg = renderSVG(fullUrl, {
    ecc: 'M',
    border: 2,
    whiteColor: '#ffffff',
    blackColor: '#111317',
  });

  if (!modalEl) {
    modalEl = document.createElement('div');
    modalEl.className = 'shortcuts-backdrop';
    modalEl.setAttribute('role', 'dialog');
    modalEl.setAttribute('aria-modal', 'true');
    modalEl.setAttribute('aria-labelledby', 'qr-modal-title');
    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) closeShareQrModal();
    });
    document.body.appendChild(modalEl);
  }
  modalEl.classList.remove('hidden');

  setSafeHtml(
    modalEl,
    `
    <div class="shortcuts-modal" style="max-width:440px;">
      <div class="shortcuts-head">
        <h2 id="qr-modal-title">Teilen &amp; Offline-QR-Code</h2>
        <button class="icon-btn" id="btn-qr-close" aria-label="Schließen">×</button>
      </div>
      <div class="qr-modal-box">
        <div style="font-size:12px;color:var(--text-secondary);text-align:center;">
          ${escapeAttr(spec ? spec.shortTitle : 'Physik Lab')} · Alle aktuellen Parameter im Link codiert
        </div>
        <div class="qr-svg-wrap" id="qr-svg-host" aria-label="QR-Code für diesen Versuchsaufbau"></div>
        <input type="text" class="qr-url-field" id="qr-url-input" readonly value="${escapeAttr(fullUrl)}" />
        <div style="display:flex;gap:8px;width:100%;justify-content:center;">
          <button class="icon-btn primary" id="btn-qr-copy">Link kopieren</button>
          <button class="icon-btn" id="btn-qr-close-2">Fertig</button>
        </div>
        <div id="qr-copy-status" style="font-size:11px;color:var(--accent-forceEl);min-height:16px;" aria-live="polite"></div>
      </div>
    </div>
  `
  );

  // Inject pure SVG from uqr directly via DOMParser (trusted local library output)
  const svgHost = modalEl.querySelector('#qr-svg-host');
  if (svgHost) {
    const doc = new DOMParser().parseFromString(qrSvg, 'image/svg+xml');
    const svgNode = doc.documentElement;
    if (svgNode && svgNode.nodeName.toLowerCase() === 'svg') {
      svgHost.replaceChildren(document.importNode(svgNode, true));
    }
  }

  const copyUrl = () => {
    const status = modalEl?.querySelector('#qr-copy-status');
    const inp = modalEl?.querySelector<HTMLInputElement>('#qr-url-input');
    inp?.select();
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(fullUrl)
        .then(() => {
          if (status) status.textContent = 'Deep-Link in Zwischenablage kopiert.';
        })
        .catch(() => {
          if (status) status.textContent = 'Link markiert — bitte mit Strg/⌘+C kopieren.';
        });
    } else if (status) {
      status.textContent = 'Link markiert — bitte mit Strg/⌘+C kopieren.';
    }
  };

  modalEl.querySelector('#btn-qr-copy')?.addEventListener('click', copyUrl);
  modalEl.querySelector('#btn-qr-close')?.addEventListener('click', closeShareQrModal);
  modalEl.querySelector('#btn-qr-close-2')?.addEventListener('click', closeShareQrModal);
}
