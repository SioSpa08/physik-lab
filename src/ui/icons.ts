/**
 * Uniform 1.5px-stroke technical SVG icons for Physik Lab UI controls.
 * Strictly decorative (aria-hidden="true"), crisp at 14px, zero glow or emoji clutter.
 */

function svg(body: string, size = 14): string {
  return `<svg class="nav-svg-icon" width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export const ICONS = {
  back: svg('<path d="M10.5 3.5L6 8l4.5 4.5"/><path d="M13 8H6"/>'),
  prev: svg('<path d="M10 3.5L5.5 8 10 12.5"/>'),
  next: svg('<path d="M6 3.5L10.5 8 6 12.5"/>'),
  home: svg('<path d="M2.5 7.5L8 2.5l5.5 5"/><path d="M4 6.5v6.5h3V9.5h2V13h3V6.5"/>'),
  topics: svg('<rect x="2.2" y="2.2" width="4.6" height="4.6" rx="0.8"/><rect x="9.2" y="2.2" width="4.6" height="4.6" rx="0.8"/><rect x="2.2" y="9.2" width="4.6" height="4.6" rx="0.8"/><rect x="9.2" y="9.2" width="4.6" height="4.6" rx="0.8"/>'),
  formula: svg('<path d="M12.5 3.5H4.2L8.8 8l-4.6 4.5h8.3"/>'),
  mindmap: svg('<circle cx="8" cy="8" r="2"/><circle cx="3" cy="4" r="1.4"/><circle cx="13" cy="4.5" r="1.4"/><circle cx="3.5" cy="12.5" r="1.4"/><circle cx="12.5" cy="12" r="1.4"/><path d="M4.2 5L6.5 6.8M11.8 5.4L9.6 6.9M4.7 11.4L6.6 9.4M11.3 11L9.5 9.3"/>'),
  search: svg('<circle cx="7" cy="7" r="4.5"/><path d="M10.4 10.4L13.8 13.8"/>'),
  moon: svg('<path d="M12.8 9.8A5.2 5.2 0 0 1 6.2 3.2a5.4 5.4 0 1 0 6.6 6.6z"/>'),
  sun: svg('<circle cx="8" cy="8" r="2.6"/><path d="M8 1.8v1.6M8 12.6v1.6M1.8 8h1.6M12.6 8h1.6M3.6 3.6l1.1 1.1M11.3 11.3l1.1 1.1M12.4 3.6l-1.1 1.1M4.7 11.3l-1.1 1.1"/>'),
  list: svg('<path d="M3 4.5h10M3 8h10M3 11.5h7"/>'),
  play: svg('<path d="M4.5 3.2L12.5 8l-8 4.8V3.2z" fill="currentColor" stroke="none"/>'),
  pause: svg('<rect x="4" y="3.2" width="2.6" height="9.6" rx="0.5" fill="currentColor" stroke="none"/><rect x="9.4" y="3.2" width="2.6" height="9.6" rx="0.5" fill="currentColor" stroke="none"/>'),
  reset: svg('<path d="M3.2 7.8a4.8 4.8 0 1 1 1.2 3.4"/><path d="M3.2 4.2v3.6h3.6"/>'),
  layers: svg('<path d="M8 2.5L2.2 5.7 8 8.9l5.8-3.2L8 2.5z"/><path d="M2.2 8.6L8 11.8l5.8-3.2"/><path d="M2.2 11.4L8 14.5l5.8-3.1"/>'),
  focus: svg('<path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/>'),
  keyboard: svg('<rect x="1.8" y="3.8" width="12.4" height="8.4" rx="1.2"/><path d="M4.5 6.8h1M7.5 6.8h1M10.5 6.8h1M5.2 9.6h5.6"/>'),
  exam: svg('<rect x="3" y="2.2" width="10" height="11.6" rx="1.2"/><path d="M5.5 5.5h5M5.5 8.2h5M5.5 10.9h3.2"/>'),
  share: svg('<rect x="2.2" y="2.2" width="4.4" height="4.4" rx="0.6"/><rect x="9.4" y="2.2" width="4.4" height="4.4" rx="0.6"/><rect x="2.2" y="9.4" width="4.4" height="4.4" rx="0.6"/><path d="M9.6 9.6h1.6v1.6M12.2 12.2h1.6v1.6M9.6 13.8h1.6"/>'),
  export: svg('<path d="M8 2.6v7.4M5.2 7.2L8 10l2.8-2.8"/><path d="M3 11.4v1.8h10v-1.8"/>'),
} as const;
