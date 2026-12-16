import { ACCENTS } from '../design/tokens';
import type { DomainId } from '../physics/curriculum/catalogTypes';
import { renderDomainAnatomySvg } from './anatomy/domainInstruments';

const ANATOMY_CARD_EXPS: Record<string, DomainId> = {
  'ef-track': 'ef',
  'ef-lightclock': 'rel',
  'em-capacitor': 'if1',
  'wave-ripple': 'if2',
  'q-doubleslit': 'if3',
  'nuc-rutherford': 'if4',
  'th-ideal-gas': 'thermo',
  'ast-exoplanet': 'astro',
  'aero-airfoil': 'aero',
};

const E = ACCENTS.electric.hex;
const B = ACCENTS.magnetic.hex;
const L = ACCENTS.lorentz.hex;
const F = ACCENTS.forceEl.hex;
const M = ACCENTS.motion.hex;
const EL = ACCENTS.electron.hex;
const P = ACCENTS.positive.hex;
const N = ACCENTS.neutral.hex;

/**
 * Generates crisp, authentic technical blueprint SVG thumbnails for the Themen-Simulationsbibliothek.
 * Calibrated physical accent lines on matte instrument grid (zero generic placeholders).
 */
export function renderExperimentThumbnailSvg(expId: string): string {
  const anatomyDom = ANATOMY_CARD_EXPS[expId];
  if (anatomyDom) {
    return renderDomainAnatomySvg(anatomyDom, 'sim-thumb-svg sim-thumb-anatomy');
  }
  const grid = `
    <defs>
      <pattern id="g-${expId}" width="16" height="16" patternUnits="userSpaceOnUse">
        <path d="M 16 0 L 0 0 0 16" fill="none" stroke="currentColor" stroke-opacity="0.07" stroke-width="0.6"/>
      </pattern>
    </defs>
    <rect width="240" height="104" fill="url(#g-${expId})"/>
  `;

  let art = '';
  switch (expId) {
    case 'ef-fall':
      art = `
        <rect x="92" y="10" width="56" height="84" rx="4" fill="none" stroke="${B}" stroke-opacity="0.45" stroke-width="1.2"/>
        <line x1="82" y1="36" x2="158" y2="36" stroke="${L}" stroke-dasharray="3 2" stroke-width="1"/>
        <line x1="82" y1="74" x2="158" y2="74" stroke="${L}" stroke-dasharray="3 2" stroke-width="1"/>
        <circle cx="110" cy="48" r="6" fill="${N}"/>
        <path d="M 130 42 Q 138 48 130 55 Q 124 48 130 42" fill="${E}" fill-opacity="0.8"/>
        <line x1="110" y1="54" x2="110" y2="74" stroke="${M}" stroke-width="1.6"/>
        <polygon points="107,71 113,71 110,77" fill="${M}"/>
      `;
      break;
    case 'ef-track':
      art = `
        <line x1="20" y1="74" x2="210" y2="74" stroke="${N}" stroke-width="3"/>
        <rect x="64" y="54" width="38" height="18" rx="2" fill="none" stroke="${EL}" stroke-width="1.6"/>
        <line x1="102" y1="62" x2="196" y2="62" stroke="${E}" stroke-width="1.2"/>
        <circle cx="198" cy="64" r="5" fill="none" stroke="${N}" stroke-width="1.4"/>
        <line x1="203" y1="64" x2="203" y2="88" stroke="${E}" stroke-width="1.2"/>
        <rect x="197" y="86" width="12" height="10" fill="${E}" fill-opacity="0.7"/>
        <line x1="104" y1="48" x2="146" y2="48" stroke="${M}" stroke-width="1.6"/>
        <polygon points="144,45 144,51 151,48" fill="${M}"/>
      `;
      break;
    case 'ef-throw':
      art = `
        <line x1="20" y1="88" x2="220" y2="88" stroke="${N}" stroke-width="1.2"/>
        <rect x="26" y="42" width="16" height="46" fill="none" stroke="${N}" stroke-opacity="0.5"/>
        <path d="M 42 42 Q 118 14 198 88" fill="none" stroke="${EL}" stroke-width="2"/>
        <circle cx="104" cy="36" r="4.5" fill="${EL}"/>
        <line x1="104" y1="36" x2="136" y2="36" stroke="${M}" stroke-width="1.4"/>
        <line x1="104" y1="36" x2="104" y2="58" stroke="${F}" stroke-width="1.4"/>
        <line x1="104" y1="36" x2="132" y2="54" stroke="${E}" stroke-width="1.3" stroke-dasharray="3 2"/>
      `;
      break;
    case 'ef-incline':
      art = `
        <polygon points="34,88 206,88 206,24" fill="none" stroke="${N}" stroke-width="1.4"/>
        <g transform="translate(128,53) rotate(-20.4)">
          <rect x="-18" y="-12" width="36" height="12" fill="none" stroke="${EL}" stroke-width="1.6"/>
        </g>
        <line x1="128" y1="53" x2="128" y2="86" stroke="${N}" stroke-width="1.6"/>
        <line x1="128" y1="53" x2="96" y2="65" stroke="${M}" stroke-width="1.6"/>
        <line x1="128" y1="53" x2="140" y2="81" stroke="${B}" stroke-width="1.4"/>
        <line x1="128" y1="53" x2="156" y2="42" stroke="${L}" stroke-width="1.4"/>
      `;
      break;
    case 'ef-collision':
      art = `
        <line x1="20" y1="76" x2="220" y2="76" stroke="${N}" stroke-width="2.2"/>
        <rect x="44" y="54" width="38" height="20" rx="2" fill="none" stroke="${EL}" stroke-width="1.6"/>
        <rect x="148" y="50" width="44" height="24" rx="2" fill="none" stroke="${E}" stroke-width="1.6"/>
        <line x1="84" y1="64" x2="118" y2="64" stroke="${M}" stroke-width="1.8"/>
        <polygon points="116,61 116,67 123,64" fill="${M}"/>
        <line x1="146" y1="62" x2="128" y2="62" stroke="${L}" stroke-width="1.5"/>
        <polygon points="130,59 130,65 123,62" fill="${L}"/>
      `;
      break;
    case 'ef-circle-kepler':
      art = `
        <ellipse cx="122" cy="52" rx="74" ry="34" fill="none" stroke="${N}" stroke-dasharray="4 3" stroke-width="1.2"/>
        <path d="M 94 52 L 182 32 A 74 34 0 0 1 196 52 Z" fill="${B}" fill-opacity="0.18" stroke="${B}" stroke-opacity="0.5"/>
        <circle cx="94" cy="52" r="9" fill="${E}"/>
        <circle cx="182" cy="32" r="4.5" fill="${EL}"/>
        <line x1="182" y1="32" x2="160" y2="22" stroke="${M}" stroke-width="1.5"/>
        <line x1="182" y1="32" x2="132" y2="44" stroke="${F}" stroke-width="1.5"/>
      `;
      break;
    case 'ef-lightclock':
      art = `
        <line x1="26" y1="22" x2="214" y2="22" stroke="${N}" stroke-width="2.2"/>
        <line x1="26" y1="84" x2="214" y2="84" stroke="${N}" stroke-width="2.2"/>
        <polyline points="42,84 120,22 198,84" fill="none" stroke="${E}" stroke-width="1.8"/>
        <line x1="120" y1="22" x2="120" y2="84" stroke="${B}" stroke-dasharray="3 3" stroke-width="1.3"/>
        <circle cx="120" cy="22" r="4" fill="${E}"/>
        <line x1="56" y1="54" x2="102" y2="54" stroke="${M}" stroke-width="1.4"/>
      `;
      break;
    case 'em-coulomb':
      art = `
        <circle cx="76" cy="52" r="10" fill="${P}" fill-opacity="0.25" stroke="${P}" stroke-width="1.6"/>
        <circle cx="164" cy="52" r="10" fill="${EL}" fill-opacity="0.25" stroke="${EL}" stroke-width="1.6"/>
        <path d="M 86 52 L 154 52" stroke="${E}" stroke-width="1.4"/>
        <path d="M 83 44 Q 120 14 157 44" fill="none" stroke="${E}" stroke-opacity="0.7" stroke-width="1.2"/>
        <path d="M 83 60 Q 120 90 157 60" fill="none" stroke="${E}" stroke-opacity="0.7" stroke-width="1.2"/>
        <path d="M 76 42 Q 120 4 164 42" fill="none" stroke="${E}" stroke-opacity="0.4" stroke-width="1"/>
        <path d="M 76 62 Q 120 100 164 62" fill="none" stroke="${E}" stroke-opacity="0.4" stroke-width="1"/>
      `;
      break;
    case 'em-capacitor':
      art = `
        <rect x="46" y="18" width="148" height="7" fill="${P}" fill-opacity="0.65"/>
        <rect x="46" y="79" width="148" height="7" fill="${EL}" fill-opacity="0.65"/>
        <rect x="116" y="29" width="74" height="46" fill="${B}" fill-opacity="0.16" stroke="${B}" stroke-dasharray="3 2"/>
        <line x1="68" y1="28" x2="68" y2="74" stroke="${E}" stroke-width="1.4"/>
        <line x1="94" y1="28" x2="94" y2="74" stroke="${E}" stroke-width="1.4"/>
        <line x1="142" y1="28" x2="142" y2="74" stroke="${E}" stroke-width="1.4"/>
        <line x1="168" y1="28" x2="168" y2="74" stroke="${E}" stroke-width="1.4"/>
      `;
      break;
    case 'em-millikan':
      art = `
        <rect x="52" y="16" width="136" height="6" fill="${P}" fill-opacity="0.7"/>
        <rect x="52" y="82" width="136" height="6" fill="${EL}" fill-opacity="0.7"/>
        <circle cx="120" cy="52" r="7" fill="${E}" fill-opacity="0.85"/>
        <line x1="120" y1="45" x2="120" y2="26" stroke="${F}" stroke-width="1.8"/>
        <polygon points="117,29 123,29 120,22" fill="${F}"/>
        <line x1="120" y1="59" x2="120" y2="78" stroke="${N}" stroke-width="1.8"/>
        <polygon points="117,75 123,75 120,82" fill="${N}"/>
      `;
      break;
    case 'em-hall-coil':
      art = `
        <polygon points="56,36 184,36 172,68 44,68" fill="${N}" fill-opacity="0.16" stroke="${N}" stroke-width="1.3"/>
        <line x1="60" y1="52" x2="166" y2="52" stroke="${M}" stroke-dasharray="4 2" stroke-width="1.2"/>
        <path d="M 64 52 Q 110 52 134 39" fill="none" stroke="${EL}" stroke-width="1.8"/>
        <circle cx="114" cy="48" r="3.5" fill="${EL}"/>
        <line x1="114" y1="18" x2="114" y2="86" stroke="${B}" stroke-width="1.4" stroke-dasharray="3 2"/>
        <line x1="114" y1="48" x2="114" y2="32" stroke="${L}" stroke-width="1.5"/>
        <line x1="114" y1="48" x2="114" y2="64" stroke="${F}" stroke-width="1.5"/>
      `;
      break;
    case 'em-braun':
      art = `
        <path d="M 22 40 L 66 40 L 82 20 L 204 20 L 204 84 L 82 84 L 66 64 L 22 64 Z" fill="none" stroke="${B}" stroke-opacity="0.4" stroke-width="1.2"/>
        <path d="M 30 52 Q 35 46 40 52 Q 45 58 50 52" fill="none" stroke="${E}" stroke-width="1.8"/>
        <line x1="62" y1="36" x2="62" y2="48" stroke="${N}" stroke-width="2"/>
        <line x1="62" y1="56" x2="62" y2="68" stroke="${N}" stroke-width="2"/>
        <rect x="86" y="34" width="54" height="4" fill="${P}"/>
        <rect x="86" y="66" width="54" height="4" fill="${EL}"/>
        <path d="M 48 52 L 86 52 Q 114 52 140 41 L 202 27" fill="none" stroke="${EL}" stroke-width="2"/>
        <circle cx="202" cy="27" r="4.5" fill="${F}"/>
        <circle cx="202" cy="27" r="9" fill="${F}" fill-opacity="0.22"/>
      `;
      break;
    case 'em-fadenstrahl':
      art = `
        <circle cx="120" cy="52" r="40" fill="none" stroke="${B}" stroke-opacity="0.42" stroke-width="1.4"/>
        <circle cx="120" cy="52" r="24" fill="none" stroke="${EL}" stroke-width="2.1"/>
        <circle cx="120" cy="76" r="3.5" fill="${E}"/>
        <circle cx="144" cy="52" r="3.5" fill="${EL}"/>
        <line x1="144" y1="52" x2="128" y2="52" stroke="${L}" stroke-width="1.6"/>
        <line x1="144" y1="52" x2="144" y2="34" stroke="${M}" stroke-width="1.5"/>
      `;
      break;
    case 'em-cyclotron':
      art = `
        <path d="M 114 14 A 38 38 0 0 0 114 90 Z" fill="${E}" fill-opacity="0.12" stroke="${E}" stroke-width="1.4"/>
        <path d="M 126 14 A 38 38 0 0 1 126 90 Z" fill="${E}" fill-opacity="0.12" stroke="${E}" stroke-width="1.4"/>
        <path d="M 120 52 C 126 52 126 44 120 44 C 110 44 110 62 120 62 C 134 62 134 36 120 36 C 102 36 102 70 120 70 C 144 70 144 26 120 26 C 92 26 92 78 120 78 L 194 78" fill="none" stroke="${EL}" stroke-width="1.6"/>
      `;
      break;
    case 'em-rc-rl':
      art = `
        <line x1="28" y1="84" x2="212" y2="84" stroke="${N}" stroke-width="1.1"/>
        <line x1="36" y1="16" x2="36" y2="90" stroke="${N}" stroke-width="1.1"/>
        <path d="M 36 84 C 66 24 118 22 206 20" fill="none" stroke="${E}" stroke-width="2"/>
        <path d="M 36 20 C 66 80 118 82 206 84" fill="none" stroke="${M}" stroke-width="1.6" stroke-dasharray="4 2"/>
        <line x1="74" y1="20" x2="74" y2="84" stroke="${B}" stroke-dasharray="2 2" stroke-opacity="0.6"/>
      `;
      break;
    case 'em-induction':
      art = `
        <rect x="44" y="18" width="52" height="16" rx="2" fill="${L}" fill-opacity="0.25" stroke="${L}"/>
        <rect x="44" y="70" width="52" height="16" rx="2" fill="${F}" fill-opacity="0.25" stroke="${F}"/>
        <rect x="86" y="38" width="68" height="28" rx="3" fill="none" stroke="${E}" stroke-width="2"/>
        <line x1="154" y1="52" x2="196" y2="52" stroke="${M}" stroke-width="1.8"/>
        <polygon points="194,49 194,55 201,52" fill="${M}"/>
        <line x1="70" y1="36" x2="70" y2="68" stroke="${B}" stroke-width="1.4" stroke-dasharray="3 2"/>
      `;
      break;
    case 'em-transformer':
      art = `
        <rect x="52" y="16" width="136" height="72" rx="4" fill="none" stroke="${N}" stroke-width="9" stroke-opacity="0.45"/>
        <rect x="52" y="16" width="136" height="72" rx="4" fill="none" stroke="${B}" stroke-dasharray="5 3" stroke-width="1.2"/>
        <path d="M 42 32 C 62 32 62 42 42 42 C 62 42 62 52 42 52 C 62 52 62 62 42 62 C 62 62 62 72 42 72" fill="none" stroke="${E}" stroke-width="2"/>
        <path d="M 198 28 C 178 28 178 35 198 35 C 178 35 178 42 198 42 C 178 42 178 49 198 49 C 178 49 178 56 198 56 C 178 56 178 63 198 63 C 178 63 178 70 198 70 C 178 70 178 77 198 77" fill="none" stroke="${F}" stroke-width="1.8"/>
      `;
      break;
    case 'wave-pendulum':
      art = `
        <circle cx="58" cy="52" r="26" fill="none" stroke="${N}" stroke-dasharray="3 3" stroke-width="1.2"/>
        <line x1="58" y1="52" x2="78" y2="34" stroke="${E}" stroke-width="1.8"/>
        <line x1="78" y1="34" x2="112" y2="34" stroke="${E}" stroke-dasharray="2 2"/>
        <path d="M 112 34 C 132 16 148 86 170 68 C 190 50 202 22 218 46" fill="none" stroke="${M}" stroke-width="2"/>
        <circle cx="112" cy="34" r="4" fill="${M}"/>
      `;
      break;
    case 'wave-pohl':
      art = `
        <line x1="26" y1="84" x2="214" y2="84" stroke="${N}" stroke-width="1.1"/>
        <path d="M 30 80 C 78 76 102 20 120 16 C 138 20 162 76 210 82" fill="none" stroke="${E}" stroke-width="2"/>
        <path d="M 30 82 C 80 80 104 46 120 44 C 136 46 160 80 210 83" fill="none" stroke="${B}" stroke-width="1.4" stroke-dasharray="4 2"/>
        <line x1="120" y1="16" x2="120" y2="84" stroke="${L}" stroke-dasharray="3 2" stroke-width="1.2"/>
      `;
      break;
    case 'wave-oscillator':
      art = `
        <rect x="46" y="42" width="32" height="3" fill="${E}"/>
        <rect x="46" y="59" width="32" height="3" fill="${E}"/>
        <path d="M 62 42 L 62 22 L 122 22 L 122 32 C 132 32 132 42 122 42 C 132 42 132 52 122 52 C 132 52 132 62 122 62 C 132 62 132 72 122 72 L 122 82 L 62 82 L 62 62" fill="none" stroke="${B}" stroke-width="1.8"/>
        <path d="M 152 52 Q 168 20 184 52 Q 200 84 216 52" fill="none" stroke="${E}" stroke-width="1.6"/>
        <path d="M 152 52 Q 168 38 184 52 Q 200 66 216 52" fill="none" stroke="${B}" stroke-width="1.4" stroke-dasharray="3 2"/>
      `;
      break;
    case 'wave-ripple':
      art = `
        <circle cx="88" cy="52" r="14" fill="none" stroke="${B}" stroke-width="1.4"/>
        <circle cx="88" cy="52" r="28" fill="none" stroke="${B}" stroke-opacity="0.7" stroke-width="1.3"/>
        <circle cx="88" cy="52" r="42" fill="none" stroke="${B}" stroke-opacity="0.45" stroke-width="1.1"/>
        <circle cx="152" cy="52" r="14" fill="none" stroke="${E}" stroke-width="1.4"/>
        <circle cx="152" cy="52" r="28" fill="none" stroke="${E}" stroke-opacity="0.7" stroke-width="1.3"/>
        <circle cx="152" cy="52" r="42" fill="none" stroke="${E}" stroke-opacity="0.45" stroke-width="1.1"/>
      `;
      break;
    case 'wave-standing-pol':
      art = `
        <line x1="24" y1="52" x2="216" y2="52" stroke="${N}" stroke-dasharray="3 3" stroke-width="1"/>
        <path d="M 24 52 Q 56 14 88 52 Q 120 90 152 52 Q 184 14 216 52" fill="none" stroke="${M}" stroke-width="2"/>
        <path d="M 24 52 Q 56 90 88 52 Q 120 14 152 52 Q 184 90 216 52" fill="none" stroke="${M}" stroke-opacity="0.38" stroke-width="1.4"/>
        <circle cx="88" cy="52" r="3.5" fill="${L}"/>
        <circle cx="152" cy="52" r="3.5" fill="${L}"/>
      `;
      break;
    case 'wave-optics':
      art = `
        <rect x="20" y="45" width="30" height="14" rx="2" fill="none" stroke="${N}" stroke-width="1.4"/>
        <line x1="50" y1="52" x2="108" y2="52" stroke="${L}" stroke-width="2"/>
        <line x1="108" y1="18" x2="108" y2="45" stroke="${N}" stroke-width="2.4"/>
        <line x1="108" y1="49" x2="108" y2="55" stroke="${N}" stroke-width="2.4"/>
        <line x1="108" y1="59" x2="108" y2="86" stroke="${N}" stroke-width="2.4"/>
        <line x1="108" y1="47" x2="198" y2="26" stroke="${L}" stroke-opacity="0.55" stroke-width="1.1"/>
        <line x1="108" y1="52" x2="198" y2="52" stroke="${L}" stroke-opacity="0.9" stroke-width="1.5"/>
        <line x1="108" y1="57" x2="198" y2="78" stroke="${L}" stroke-opacity="0.55" stroke-width="1.1"/>
        <line x1="202" y1="14" x2="202" y2="90" stroke="${N}" stroke-width="2"/>
        <circle cx="202" cy="52" r="4" fill="${L}"/>
        <circle cx="202" cy="26" r="2.8" fill="${L}"/>
        <circle cx="202" cy="78" r="2.8" fill="${L}"/>
      `;
      break;
    case 'wave-michelson':
      art = `
        <line x1="26" y1="54" x2="192" y2="54" stroke="${L}" stroke-width="1.6"/>
        <line x1="116" y1="18" x2="116" y2="88" stroke="${E}" stroke-width="1.6"/>
        <line x1="102" y1="68" x2="130" y2="40" stroke="${B}" stroke-width="2.2"/>
        <line x1="100" y1="18" x2="132" y2="18" stroke="${N}" stroke-width="3"/>
        <line x1="192" y1="38" x2="192" y2="70" stroke="${N}" stroke-width="3"/>
        <circle cx="116" cy="88" r="7" fill="none" stroke="${L}" stroke-width="1.4"/>
      `;
      break;
    case 'wave-doppler':
      art = `
        <circle cx="96" cy="52" r="42" fill="none" stroke="${B}" stroke-opacity="0.35" stroke-width="1.2"/>
        <circle cx="112" cy="52" r="30" fill="none" stroke="${B}" stroke-opacity="0.58" stroke-width="1.3"/>
        <circle cx="128" cy="52" r="19" fill="none" stroke="${B}" stroke-opacity="0.8" stroke-width="1.4"/>
        <circle cx="144" cy="52" r="9" fill="none" stroke="${E}" stroke-width="1.6"/>
        <circle cx="150" cy="52" r="4" fill="${L}"/>
        <line x1="154" y1="52" x2="192" y2="52" stroke="${M}" stroke-width="1.6"/>
        <polygon points="190,49 190,55 197,52" fill="${M}"/>
      `;
      break;
    case 'q-photo':
      art = `
        <circle cx="122" cy="52" r="36" fill="none" stroke="${B}" stroke-opacity="0.4" stroke-width="1.3"/>
        <path d="M 96 32 Q 86 52 96 72" fill="none" stroke="${N}" stroke-width="3"/>
        <circle cx="144" cy="52" r="5" fill="none" stroke="${E}" stroke-width="2"/>
        <path d="M 32 24 L 46 30 L 42 36 L 56 42 L 52 48 L 88 52" fill="none" stroke="#8b5cf6" stroke-width="1.6"/>
        <line x1="98" y1="52" x2="134" y2="52" stroke="${EL}" stroke-dasharray="4 3" stroke-width="1.6"/>
        <circle cx="118" cy="52" r="3.2" fill="${EL}"/>
      `;
      break;
    case 'q-xray':
      art = `
        <rect x="44" y="24" width="152" height="56" rx="26" fill="none" stroke="${B}" stroke-opacity="0.4" stroke-width="1.3"/>
        <path d="M 56 52 Q 62 44 68 52" fill="none" stroke="${E}" stroke-width="1.8"/>
        <line x1="68" y1="52" x2="152" y2="52" stroke="${EL}" stroke-width="1.8"/>
        <polygon points="150,36 172,58 172,72 150,64" fill="${E}" fill-opacity="0.35" stroke="${E}"/>
        <line x1="154" y1="54" x2="132" y2="94" stroke="${B}" stroke-width="1.5"/>
        <line x1="154" y1="54" x2="154" y2="96" stroke="${B}" stroke-width="1.5"/>
        <line x1="154" y1="54" x2="176" y2="94" stroke="${B}" stroke-width="1.5"/>
      `;
      break;
    case 'q-compton':
      art = `
        <path d="M 24 52 Q 34 44 44 52 Q 54 60 64 52 Q 74 44 84 52 Q 94 60 104 52" fill="none" stroke="${B}" stroke-width="1.8"/>
        <circle cx="114" cy="52" r="5.5" fill="${EL}"/>
        <path d="M 118 48 Q 134 28 152 30 Q 170 32 190 18" fill="none" stroke="${E}" stroke-width="1.7"/>
        <line x1="118" y1="56" x2="184" y2="84" stroke="${M}" stroke-width="1.8"/>
        <polygon points="180,86 184,80 189,86" fill="${M}"/>
        <line x1="114" y1="52" x2="200" y2="52" stroke="${N}" stroke-dasharray="3 3" stroke-width="1"/>
      `;
      break;
    case 'q-bragg':
      art = `
        <circle cx="120" cy="52" r="34" fill="none" stroke="${F}" stroke-width="2.2" stroke-opacity="0.75"/>
        <circle cx="120" cy="52" r="20" fill="none" stroke="${F}" stroke-width="2.6"/>
        <circle cx="120" cy="52" r="4" fill="${F}"/>
        <line x1="76" y1="52" x2="164" y2="52" stroke="${N}" stroke-opacity="0.35" stroke-width="0.9"/>
        <line x1="120" y1="12" x2="120" y2="92" stroke="${N}" stroke-opacity="0.35" stroke-width="0.9"/>
      `;
      break;
    case 'q-doubleslit':
      art = `
        <path d="M 32 84 Q 58 82 72 64 Q 88 22 100 66 Q 112 82 120 18 Q 128 82 140 66 Q 152 22 168 64 Q 182 82 208 84" fill="none" stroke="${EL}" stroke-width="1.6"/>
        <circle cx="118" cy="34" r="2" fill="${F}"/><circle cx="122" cy="48" r="2" fill="${F}"/>
        <circle cx="120" cy="62" r="2" fill="${F}"/><circle cx="88" cy="46" r="2" fill="${F}"/>
        <circle cx="152" cy="44" r="2" fill="${F}"/><circle cx="116" cy="70" r="2" fill="${F}"/>
        <circle cx="124" cy="28" r="2" fill="${F}"/><circle cx="91" cy="60" r="2" fill="${F}"/>
      `;
      break;
    case 'q-machzehnder':
      art = `
        <polyline points="36,74 80,74 80,26 164,26 164,74 202,74" fill="none" stroke="${B}" stroke-width="1.5"/>
        <polyline points="80,74 164,74 164,16" fill="none" stroke="${E}" stroke-width="1.5"/>
        <line x1="70" y1="84" x2="90" y2="64" stroke="${N}" stroke-width="2"/>
        <line x1="154" y1="84" x2="174" y2="64" stroke="${N}" stroke-width="2"/>
        <rect x="114" y="18" width="16" height="16" rx="2" fill="${L}" fill-opacity="0.3" stroke="${L}"/>
      `;
      break;
    case 'nuc-bohr':
      art = `
        <circle cx="90" cy="52" r="5" fill="${P}"/>
        <circle cx="90" cy="52" r="16" fill="none" stroke="${N}" stroke-opacity="0.5"/>
        <circle cx="90" cy="52" r="28" fill="none" stroke="${N}" stroke-opacity="0.5"/>
        <circle cx="90" cy="52" r="40" fill="none" stroke="${N}" stroke-opacity="0.5"/>
        <circle cx="130" cy="52" r="3.5" fill="${EL}"/>
        <line x1="126" y1="52" x2="108" y2="52" stroke="${L}" stroke-width="1.6"/>
        <rect x="158" y="20" width="56" height="64" fill="#060709" stroke="${N}" stroke-opacity="0.4"/>
        <line x1="168" y1="22" x2="168" y2="82" stroke="#6366f1" stroke-width="2"/>
        <line x1="180" y1="22" x2="180" y2="82" stroke="#22d3ee" stroke-width="2"/>
        <line x1="202" y1="22" x2="202" y2="82" stroke="#ef4444" stroke-width="2.4"/>
      `;
      break;
    case 'nuc-franck-hertz':
      art = `
        <line x1="24" y1="84" x2="216" y2="84" stroke="${N}" stroke-width="1.1"/>
        <path d="M 28 84 Q 54 44 68 38 Q 76 74 82 74 Q 108 30 124 24 Q 132 68 140 68 Q 168 18 184 14 Q 194 60 206 60" fill="none" stroke="${E}" stroke-width="2"/>
        <line x1="68" y1="16" x2="68" y2="84" stroke="${B}" stroke-dasharray="3 2" stroke-opacity="0.55"/>
        <line x1="124" y1="16" x2="124" y2="84" stroke="${B}" stroke-dasharray="3 2" stroke-opacity="0.55"/>
      `;
      break;
    case 'nuc-well':
      art = `
        <polyline points="54,14 54,88 186,88 186,14" fill="none" stroke="${N}" stroke-width="2.2"/>
        <path d="M 54 66 Q 120 40 186 66" fill="none" stroke="${B}" stroke-width="1.4" stroke-opacity="0.7"/>
        <path d="M 54 42 Q 87 14 120 42 Q 153 70 186 42" fill="none" stroke="${E}" stroke-width="1.8"/>
        <path d="M 54 42 Q 87 22 120 42 Q 153 22 186 42" fill="${F}" fill-opacity="0.16" stroke="${F}" stroke-width="1.3"/>
      `;
      break;
    case 'nuc-radiation':
      art = `
        <rect x="20" y="38" width="26" height="28" fill="${N}" fill-opacity="0.4" stroke="${N}"/>
        <path d="M 46 52 Q 112 52 198 38" fill="none" stroke="${E}" stroke-width="2.2"/>
        <path d="M 46 52 Q 106 52 162 88" fill="none" stroke="${EL}" stroke-width="1.6"/>
        <line x1="46" y1="52" x2="210" y2="52" stroke="${N}" stroke-dasharray="4 3" stroke-width="1.4"/>
        <rect x="132" y="18" width="8" height="68" fill="${B}" fill-opacity="0.25" stroke="${B}"/>
      `;
      break;
    case 'nuc-decay':
      art = `
        <line x1="28" y1="84" x2="212" y2="84" stroke="${N}" stroke-width="1.1"/>
        <path d="M 32 18 C 68 48 112 72 208 82" fill="none" stroke="${L}" stroke-width="2"/>
        <line x1="82" y1="51" x2="82" y2="84" stroke="${E}" stroke-dasharray="3 2"/>
        <line x1="32" y1="51" x2="82" y2="51" stroke="${E}" stroke-dasharray="3 2"/>
        <circle cx="82" cy="51" r="3.5" fill="${E}"/>
      `;
      break;
    case 'nuc-fission':
      art = `
        <circle cx="38" cy="52" r="3.5" fill="${N}"/>
        <line x1="44" y1="52" x2="84" y2="52" stroke="${M}" stroke-width="1.6"/>
        <circle cx="100" cy="52" r="14" fill="${E}" fill-opacity="0.24" stroke="${E}" stroke-width="1.8"/>
        <line x1="114" y1="44" x2="156" y2="26" stroke="${L}" stroke-width="1.6"/>
        <line x1="114" y1="60" x2="156" y2="78" stroke="${B}" stroke-width="1.6"/>
        <circle cx="166" cy="24" r="9" fill="${L}" fill-opacity="0.3" stroke="${L}"/>
        <circle cx="166" cy="80" r="8" fill="${B}" fill-opacity="0.3" stroke="${B}"/>
        <line x1="114" y1="52" x2="196" y2="52" stroke="${N}" stroke-dasharray="3 2"/>
        <circle cx="200" cy="52" r="3" fill="${N}"/>
      `;
      break;
    case 'nuc-fusion':
      art = `
        <ellipse cx="120" cy="52" rx="68" ry="30" fill="none" stroke="#c574ff" stroke-opacity="0.55" stroke-width="8"/>
        <ellipse cx="120" cy="52" rx="68" ry="30" fill="none" stroke="${B}" stroke-width="1.3" stroke-dasharray="5 3"/>
        <circle cx="72" cy="52" r="7" fill="${P}" fill-opacity="0.7"/>
        <circle cx="168" cy="52" r="8" fill="${E}" fill-opacity="0.7"/>
        <line x1="82" y1="52" x2="108" y2="52" stroke="${M}" stroke-width="1.6"/>
        <line x1="158" y1="52" x2="132" y2="52" stroke="${M}" stroke-width="1.6"/>
        <circle cx="120" cy="52" r="6" fill="#e9d5ff"/>
      `;
      break;
    case 'ef-cavendish':
      art = `
        <line x1="120" y1="12" x2="120" y2="52" stroke="${N}" stroke-width="1.2"/>
        <line x1="68" y1="52" x2="172" y2="52" stroke="${E}" stroke-width="2"/>
        <circle cx="68" cy="52" r="6" fill="${E}"/>
        <circle cx="172" cy="52" r="6" fill="${E}"/>
        <circle cx="62" cy="76" r="13" fill="${N}" fill-opacity="0.35" stroke="${N}" stroke-width="1.4"/>
        <circle cx="178" cy="28" r="13" fill="${N}" fill-opacity="0.35" stroke="${N}" stroke-width="1.4"/>
        <polyline points="120,52 160,88 214,88" fill="none" stroke="${L}" stroke-dasharray="3 2" stroke-width="1.3"/>
      `;
      break;
    case 'ef-coriolis':
      art = `
        <circle cx="120" cy="52" r="38" fill="none" stroke="${N}" stroke-width="1.4"/>
        <line x1="120" y1="52" x2="158" y2="52" stroke="${N}" stroke-dasharray="3 2" stroke-opacity="0.5"/>
        <path d="M 120 52 Q 134 52 146 76" fill="none" stroke="${L}" stroke-width="2"/>
        <circle cx="136" cy="60" r="4" fill="${E}"/>
        <path d="M 88 26 A 36 36 0 0 1 112 16" fill="none" stroke="${M}" stroke-width="1.4"/>
      `;
      break;
    case 'rel-lorentz-muons':
      art = `
        <line x1="36" y1="86" x2="204" y2="86" stroke="${N}" stroke-width="2"/>
        <rect x="46" y="16" width="54" height="70" fill="${B}" fill-opacity="0.12" stroke="${B}" stroke-width="1.2"/>
        <rect x="140" y="54" width="54" height="32" fill="${M}" fill-opacity="0.16" stroke="${M}" stroke-width="1.2"/>
        <circle cx="73" cy="36" r="4" fill="${E}"/>
        <line x1="73" y1="40" x2="73" y2="62" stroke="${E}" stroke-width="1.5"/>
        <circle cx="167" cy="68" r="4" fill="${E}"/>
      `;
      break;
    case 'rel-minkowski':
      art = `
        <line x1="36" y1="62" x2="204" y2="62" stroke="${N}" stroke-width="1.2"/>
        <line x1="120" y1="12" x2="120" y2="94" stroke="${N}" stroke-width="1.2"/>
        <line x1="72" y1="14" x2="168" y2="94" stroke="${E}" stroke-dasharray="3 2" stroke-width="1.3"/>
        <line x1="168" y1="14" x2="72" y2="94" stroke="${E}" stroke-dasharray="3 2" stroke-width="1.3"/>
        <line x1="48" y1="82" x2="192" y2="42" stroke="${M}" stroke-width="1.7"/>
        <line x1="100" y1="92" x2="146" y2="14" stroke="${M}" stroke-width="1.7"/>
      `;
      break;
    case 'rel-energy-mass':
      art = `
        <line x1="28" y1="86" x2="212" y2="86" stroke="${N}" stroke-width="1.1"/>
        <line x1="28" y1="32" x2="212" y2="32" stroke="${E}" stroke-dasharray="4 3" stroke-width="1.2"/>
        <path d="M 28 86 Q 72 36 208 33" fill="none" stroke="${B}" stroke-width="2"/>
        <path d="M 28 86 Q 62 40 94 14" fill="none" stroke="${L}" stroke-dasharray="3 2" stroke-width="1.4"/>
      `;
      break;
    case 'em-leiterschaukel':
      art = `
        <rect x="64" y="68" width="112" height="10" fill="${P}" fill-opacity="0.65"/>
        <rect x="64" y="24" width="112" height="10" fill="${EL}" fill-opacity="0.65"/>
        <line x1="100" y1="10" x2="132" y2="54" stroke="${E}" stroke-width="1.8"/>
        <circle cx="132" cy="54" r="5" fill="${E}"/>
        <line x1="132" y1="54" x2="166" y2="54" stroke="${L}" stroke-width="1.8"/>
        <line x1="132" y1="54" x2="132" y2="80" stroke="${N}" stroke-width="1.5"/>
      `;
      break;
    case 'em-thomson-ring':
      art = `
        <rect x="111" y="18" width="18" height="70" fill="${N}" fill-opacity="0.5" stroke="${N}"/>
        <rect x="94" y="64" width="52" height="22" fill="${E}" fill-opacity="0.3" stroke="${E}" stroke-width="1.5"/>
        <ellipse cx="120" cy="36" rx="24" ry="7" fill="none" stroke="${B}" stroke-width="2.4"/>
        <line x1="154" y1="56" x2="154" y2="28" stroke="${L}" stroke-width="1.8"/>
        <polygon points="151,31 157,31 154,23" fill="${L}"/>
      `;
      break;
    case 'em-mass-spec':
      art = `
        <rect x="24" y="34" width="54" height="5" fill="${P}"/>
        <rect x="24" y="62" width="54" height="5" fill="${EL}"/>
        <line x1="20" y1="50" x2="94" y2="50" stroke="${M}" stroke-width="1.8"/>
        <path d="M 94 50 A 22 22 0 0 1 94 94" fill="none" stroke="${E}" stroke-width="1.8"/>
        <path d="M 94 50 A 30 30 0 0 1 94 102" fill="none" stroke="${L}" stroke-width="1.8"/>
      `;
      break;
    case 'wave-coupled':
      art = `
        <line x1="48" y1="16" x2="192" y2="16" stroke="${N}" stroke-width="2"/>
        <line x1="82" y1="16" x2="68" y2="76" stroke="${N}" stroke-width="1.4"/>
        <line x1="158" y1="16" x2="168" y2="76" stroke="${N}" stroke-width="1.4"/>
        <circle cx="68" cy="76" r="8" fill="${E}"/>
        <circle cx="168" cy="76" r="8" fill="${B}"/>
        <path d="M 75 46 L 88 42 L 98 50 L 110 42 L 122 50 L 134 42 L 146 50 L 162 46" fill="none" stroke="${L}" stroke-width="1.5"/>
      `;
      break;
    case 'wave-thin-film':
      art = `
        <rect x="34" y="48" width="172" height="24" fill="${B}" fill-opacity="0.16" stroke="${B}" stroke-width="1.2"/>
        <polyline points="44,16 96,48 148,16" fill="none" stroke="${E}" stroke-width="1.8"/>
        <polyline points="96,48 114,72 132,48 184,16" fill="none" stroke="${B}" stroke-width="1.6"/>
      `;
      break;
    case 'q-tunnel':
      art = `
        <rect x="102" y="20" width="36" height="68" fill="${L}" fill-opacity="0.18" stroke="${L}" stroke-width="1.3"/>
        <path d="M 22 54 Q 36 28 50 54 T 78 54 T 102 54" fill="none" stroke="${E}" stroke-width="1.8"/>
        <path d="M 102 42 Q 118 54 138 64" fill="none" stroke="${B}" stroke-dasharray="3 2" stroke-width="1.6"/>
        <path d="M 138 64 Q 152 56 166 64 T 194 64 T 218 64" fill="none" stroke="${E}" stroke-width="1.6"/>
      `;
      break;
    case 'q-stern-gerlach':
      art = `
        <polygon points="92,16 144,16 118,44" fill="${P}" fill-opacity="0.55" stroke="${P}"/>
        <rect x="92" y="64" width="52" height="18" fill="${EL}" fill-opacity="0.55" stroke="${EL}"/>
        <line x1="24" y1="54" x2="90" y2="54" stroke="${N}" stroke-width="1.6"/>
        <path d="M 90 54 Q 140 50 198 30" fill="none" stroke="${E}" stroke-width="1.8"/>
        <path d="M 90 54 Q 140 58 198 78" fill="none" stroke="${B}" stroke-width="1.8"/>
        <circle cx="198" cy="30" r="4" fill="${E}"/>
        <circle cx="198" cy="78" r="4" fill="${B}"/>
      `;
      break;
    case 'nuc-rutherford':
      art = `
        <circle cx="140" cy="52" r="7" fill="${L}"/>
        <line x1="24" y1="22" x2="212" y2="26" stroke="${N}" stroke-opacity="0.45" stroke-width="1.1"/>
        <path d="M 24 44 Q 112 44 166 14" fill="none" stroke="${E}" stroke-width="1.8"/>
        <path d="M 24 54 Q 124 54 64 88" fill="none" stroke="${L}" stroke-width="1.6"/>
      `;
      break;
    case 'nuc-laser':
      art = `
        <rect x="34" y="22" width="7" height="60" fill="${N}"/>
        <rect x="164" y="22" width="5" height="60" fill="${B}" fill-opacity="0.55"/>
        <rect x="52" y="34" width="100" height="36" rx="4" fill="${B}" fill-opacity="0.1" stroke="${N}" stroke-opacity="0.45"/>
        <line x1="41" y1="52" x2="220" y2="52" stroke="${L}" stroke-width="2.4"/>
        <circle cx="82" cy="46" r="3" fill="${E}"/>
        <circle cx="106" cy="58" r="3" fill="${E}"/>
        <circle cx="128" cy="46" r="3" fill="${E}"/>
      `;
      break;
    case 'app-crumple-zone':
      art = `
        <rect x="176" y="20" width="22" height="66" fill="${N}" fill-opacity="0.5" stroke="${N}"/>
        <rect x="44" y="42" width="84" height="30" rx="3" fill="${B}" fill-opacity="0.22" stroke="${B}" stroke-width="1.5"/>
        <path d="M 128 46 L 140 58 L 152 46 L 164 58 L 176 46" fill="none" stroke="${E}" stroke-width="2"/>
        <circle cx="108" cy="56" r="9" fill="${M}" fill-opacity="0.35" stroke="${M}" stroke-width="1.3"/>
        <line x1="36" y1="86" x2="204" y2="86" stroke="${N}" stroke-width="1.4"/>
      `;
      break;
    case 'app-gps-relativity':
      art = `
        <circle cx="120" cy="56" r="22" fill="${B}" fill-opacity="0.24" stroke="${B}" stroke-width="1.5"/>
        <ellipse cx="120" cy="56" rx="68" ry="26" fill="none" stroke="${N}" stroke-opacity="0.5" stroke-dasharray="3 2" stroke-width="1.2"/>
        <rect x="176" y="38" width="14" height="10" fill="${E}"/>
        <line x1="164" y1="43" x2="202" y2="43" stroke="${B}" stroke-width="2"/>
        <line x1="183" y1="48" x2="132" y2="50" stroke="${M}" stroke-dasharray="2 2" stroke-width="1.4"/>
      `;
      break;
    case 'app-induction-cooktop':
      art = `
        <rect x="46" y="64" width="148" height="10" fill="${B}" fill-opacity="0.2" stroke="${B}" stroke-width="1.2"/>
        <ellipse cx="120" cy="84" rx="46" ry="8" fill="none" stroke="${E}" stroke-width="2"/>
        <rect x="76" y="24" width="88" height="36" rx="3" fill="${N}" fill-opacity="0.22" stroke="${N}" stroke-width="1.5"/>
        <path d="M 94 74 Q 94 48 106 48 M 120 74 Q 120 48 132 48 M 146 74 Q 146 48 134 48" fill="none" stroke="${L}" stroke-width="1.4"/>
      `;
      break;
    case 'app-anc-headphones':
      art = `
        <path d="M 24 38 Q 42 18 60 38 T 96 38 T 132 38" fill="none" stroke="${P}" stroke-width="1.8"/>
        <path d="M 24 68 Q 42 88 60 68 T 96 68 T 132 68" fill="none" stroke="${B}" stroke-width="1.8"/>
        <rect x="136" y="24" width="12" height="56" rx="4" fill="${N}" fill-opacity="0.55" stroke="${N}"/>
        <line x1="152" y1="52" x2="218" y2="52" stroke="${M}" stroke-width="2.2"/>
      `;
      break;
    case 'app-em-wave-3d':
      art = `
        <line x1="22" y1="52" x2="218" y2="52" stroke="${N}" stroke-width="1.1"/>
        <path d="M 24 52 Q 48 14 72 52 T 120 52 T 168 52 T 216 52" fill="none" stroke="${E}" stroke-width="2"/>
        <path d="M 24 52 Q 48 76 72 52 T 120 52 T 168 52 T 216 52" fill="none" stroke="${B}" stroke-width="1.8" stroke-dasharray="3 2"/>
        <line x1="48" y1="52" x2="48" y2="33" stroke="${E}" stroke-width="1.3"/>
        <line x1="96" y1="52" x2="96" y2="71" stroke="${E}" stroke-width="1.3"/>
        <line x1="144" y1="52" x2="144" y2="33" stroke="${E}" stroke-width="1.3"/>
      `;
      break;
    case 'app-solar-led':
      art = `
        <rect x="44" y="22" width="152" height="18" fill="${B}" fill-opacity="0.2" stroke="${B}" stroke-width="1.2"/>
        <rect x="44" y="64" width="152" height="18" fill="${P}" fill-opacity="0.2" stroke="${P}" stroke-width="1.2"/>
        <line x1="120" y1="64" x2="120" y2="42" stroke="${E}" stroke-width="2"/>
        <polygon points="116,45 124,45 120,38" fill="${E}"/>
        <path d="M 142 52 Q 154 42 166 52 T 190 52" fill="none" stroke="${M}" stroke-width="1.8"/>
      `;
      break;
    case 'app-mri-pet':
      art = `
        <circle cx="120" cy="52" r="34" fill="none" stroke="${N}" stroke-width="5" stroke-dasharray="8 4"/>
        <circle cx="132" cy="46" r="4.5" fill="${P}"/>
        <line x1="88" y1="64" x2="152" y2="38" stroke="${E}" stroke-width="1.8"/>
        <line x1="106" y1="22" x2="146" y2="82" stroke="${E}" stroke-opacity="0.65" stroke-width="1.4"/>
        <circle cx="88" cy="64" r="3.5" fill="${E}"/>
        <circle cx="152" cy="38" r="3.5" fill="${E}"/>
      `;
      break;
    case 'app-ice-brake':
      art = `
        <line x1="16" y1="78" x2="224" y2="78" stroke="${N}" stroke-width="4"/>
        <rect x="44" y="24" width="152" height="24" rx="4" fill="${N}" fill-opacity="0.18" stroke="${N}" stroke-width="1.4"/>
        <rect x="64" y="54" width="112" height="14" rx="2" fill="${E}" fill-opacity="0.22" stroke="${E}" stroke-width="1.5"/>
        <ellipse cx="92" cy="78" rx="14" ry="4" fill="none" stroke="${L}" stroke-width="1.5"/>
        <ellipse cx="148" cy="78" rx="14" ry="4" fill="none" stroke="${L}" stroke-width="1.5"/>
        <line x1="162" y1="36" x2="208" y2="36" stroke="${M}" stroke-width="1.8"/>
        <polygon points="205,33 205,39 212,36" fill="${M}"/>
        <line x1="112" y1="61" x2="72" y2="61" stroke="${L}" stroke-width="1.8"/>
        <polygon points="75,58 75,64 68,61" fill="${L}"/>
      `;
      break;
    case 'app-led-diode':
      art = `
        <line x1="36" y1="68" x2="204" y2="68" stroke="${N}" stroke-width="1.5"/>
        <polygon points="94,54 94,82 126,68" fill="${E}" fill-opacity="0.24" stroke="${E}" stroke-width="1.8"/>
        <line x1="126" y1="54" x2="126" y2="82" stroke="${E}" stroke-width="2"/>
        <line x1="118" y1="46" x2="138" y2="24" stroke="${B}" stroke-width="1.8"/>
        <polygon points="134,24 140,29 141,21" fill="${B}"/>
        <line x1="136" y1="50" x2="156" y2="28" stroke="${B}" stroke-width="1.8"/>
        <polygon points="152,28 158,33 159,25" fill="${B}"/>
      `;
      break;
    case 'app-mrt-scanner':
      art = `
        <circle cx="120" cy="52" r="34" fill="none" stroke="${B}" stroke-width="4" stroke-opacity="0.65"/>
        <circle cx="120" cy="52" r="22" fill="none" stroke="${N}" stroke-width="1.2" stroke-dasharray="3 2"/>
        <ellipse cx="120" cy="36" rx="12" ry="5" fill="none" stroke="${M}" stroke-width="1.4"/>
        <line x1="120" y1="68" x2="130" y2="36" stroke="${M}" stroke-width="2"/>
        <polygon points="127,39 133,40 131,32" fill="${M}"/>
        <path d="M 30 52 Q 42 36 54 52 T 78 52" fill="none" stroke="${E}" stroke-width="1.5"/>
      `;
      break;
    case 'found-magnet':
      art = `
        <rect x="68" y="42" width="52" height="20" fill="${L}" fill-opacity="0.32" stroke="${L}" stroke-width="1.5"/>
        <rect x="120" y="42" width="52" height="20" fill="${B}" fill-opacity="0.32" stroke="${B}" stroke-width="1.5"/>
        <path d="M 74 42 C 74 10 166 10 166 42" fill="none" stroke="${B}" stroke-width="1.3"/>
        <path d="M 74 62 C 74 94 166 94 166 62" fill="none" stroke="${B}" stroke-width="1.3"/>
        <path d="M 88 42 C 88 24 152 24 152 42" fill="none" stroke="${B}" stroke-opacity="0.65" stroke-width="1.1"/>
        <path d="M 88 62 C 88 80 152 80 152 62" fill="none" stroke="${B}" stroke-opacity="0.65" stroke-width="1.1"/>
      `;
      break;
    case 'found-current':
      art = `
        <rect x="42" y="24" width="156" height="56" rx="4" fill="none" stroke="${E}" stroke-width="2"/>
        <rect x="102" y="16" width="36" height="16" fill="${N}" fill-opacity="0.22" stroke="${N}" stroke-width="1.5"/>
        <line x1="34" y1="44" x2="50" y2="44" stroke="${L}" stroke-width="2.2"/>
        <line x1="38" y1="56" x2="46" y2="56" stroke="${B}" stroke-width="2.2"/>
        <circle cx="80" cy="80" r="3.2" fill="${EL}"/>
        <circle cx="120" cy="80" r="3.2" fill="${EL}"/>
        <circle cx="160" cy="80" r="3.2" fill="${EL}"/>
      `;
      break;
    case 'found-circuit-2d':
      art = `
        <rect x="40" y="22" width="160" height="60" rx="2" fill="none" stroke="${N}" stroke-width="1.6"/>
        <circle cx="120" cy="22" r="10" fill="none" stroke="${E}" stroke-width="1.6"/>
        <line x1="113" y1="15" x2="127" y2="29" stroke="${E}" stroke-width="1.4"/>
        <line x1="127" y1="15" x2="113" y2="29" stroke="${E}" stroke-width="1.4"/>
        <circle cx="120" cy="82" r="9" fill="none" stroke="${M}" stroke-width="1.5"/>
        <circle cx="200" cy="52" r="9" fill="none" stroke="${B}" stroke-width="1.5"/>
      `;
      break;
    case 'th-ideal-gas':
      art = `
        <rect x="54" y="18" width="132" height="68" rx="3" fill="none" stroke="${N}" stroke-width="1.6"/>
        <rect x="56" y="28" width="128" height="8" fill="${B}" fill-opacity="0.35" stroke="${B}"/>
        <circle cx="84" cy="56" r="4" fill="${E}"/>
        <circle cx="118" cy="70" r="4" fill="${L}"/>
        <circle cx="148" cy="52" r="4" fill="${M}"/>
        <circle cx="162" cy="72" r="4" fill="${E}"/>
        <line x1="84" y1="56" x2="98" y2="46" stroke="${E}" stroke-width="1.3"/>
        <line x1="148" y1="52" x2="132" y2="62" stroke="${M}" stroke-width="1.3"/>
      `;
      break;
    case 'th-car-brake':
      art = `
        <circle cx="108" cy="52" r="34" fill="${L}" fill-opacity="0.16" stroke="${L}" stroke-width="2.2"/>
        <circle cx="108" cy="52" r="12" fill="none" stroke="${N}" stroke-width="2"/>
        <rect x="130" y="34" width="22" height="36" rx="3" fill="${N}" fill-opacity="0.5" stroke="${N}"/>
        <path d="M 164 78 Q 186 58 216 26" fill="none" stroke="${E}" stroke-width="1.8"/>
      `;
      break;
    case 'th-heat-pump':
      art = `
        <line x1="40" y1="84" x2="206" y2="84" stroke="${N}" stroke-width="1.2"/>
        <line x1="48" y1="16" x2="48" y2="90" stroke="${N}" stroke-width="1.2"/>
        <path d="M 76 34 Q 112 40 156 54 L 182 72 Q 134 68 92 56 Z" fill="${E}" fill-opacity="0.18" stroke="${E}" stroke-width="1.8"/>
      `;
      break;
    case 'th-greenhouse':
      art = `
        <path d="M 20 84 Q 120 68 220 84" fill="none" stroke="${M}" stroke-width="2.4"/>
        <path d="M 20 44 Q 120 26 220 44" fill="none" stroke="${B}" stroke-dasharray="4 3" stroke-width="1.5"/>
        <line x1="74" y1="14" x2="94" y2="74" stroke="${E}" stroke-width="1.8"/>
        <line x1="128" y1="74" x2="146" y2="38" stroke="${L}" stroke-width="1.6"/>
        <line x1="146" y1="38" x2="164" y2="74" stroke="${L}" stroke-dasharray="3 2" stroke-width="1.5"/>
      `;
      break;
    case 'ast-rocket':
      art = `
        <line x1="22" y1="88" x2="218" y2="88" stroke="${N}" stroke-width="1.4"/>
        <path d="M 120 14 C 130 28 130 56 128 68 L 112 68 C 110 56 110 28 120 14 Z" fill="none" stroke="${N}" stroke-width="1.6"/>
        <polygon points="112,56 102,72 112,68" fill="${B}" fill-opacity="0.5"/>
        <polygon points="128,56 138,72 128,68" fill="${B}" fill-opacity="0.5"/>
        <polygon points="115,69 125,69 120,88" fill="${E}" fill-opacity="0.8"/>
        <line x1="154" y1="72" x2="154" y2="26" stroke="${M}" stroke-width="1.6"/>
        <polygon points="151,29 157,29 154,22" fill="${M}"/>
      `;
      break;
    case 'ast-hrd':
      art = `
        <line x1="36" y1="86" x2="208" y2="86" stroke="${N}" stroke-width="1.1"/>
        <line x1="42" y1="16" x2="42" y2="90" stroke="${N}" stroke-width="1.1"/>
        <path d="M 60 22 Q 120 52 190 80" fill="none" stroke="${E}" stroke-width="4" stroke-opacity="0.35"/>
        <circle cx="72" cy="28" r="4" fill="${B}"/>
        <circle cx="122" cy="52" r="4.5" fill="${E}"/>
        <circle cx="176" cy="30" r="6" fill="${L}"/>
        <circle cx="88" cy="76" r="3" fill="${N}"/>
      `;
      break;
    case 'ast-redshift':
      art = `
        <path d="M 24 34 Q 34 18 44 34 T 64 34 T 84 34 T 104 34" fill="none" stroke="${B}" stroke-width="1.8"/>
        <path d="M 118 68 Q 138 50 158 68 T 198 68 T 222 68" fill="none" stroke="${L}" stroke-width="1.8"/>
        <line x1="104" y1="52" x2="136" y2="52" stroke="${N}" stroke-dasharray="3 2" stroke-width="1.2"/>
      `;
      break;
    case 'ast-blackhole':
      art = `
        <circle cx="120" cy="52" r="16" fill="${N}"/>
        <circle cx="120" cy="52" r="24" fill="none" stroke="${E}" stroke-width="1.4" stroke-dasharray="4 2"/>
        <path d="M 24 28 Q 120 20 216 42" fill="none" stroke="${B}" stroke-width="1.6"/>
        <path d="M 24 76 Q 120 84 216 62" fill="none" stroke="${B}" stroke-width="1.6"/>
      `;
      break;
    case 'aero-airfoil':
      art = `
        <path d="M 64 56 C 88 38 140 42 178 58 C 142 62 92 64 64 56 Z" fill="${N}" fill-opacity="0.28" stroke="${N}" stroke-width="1.6"/>
        <path d="M 20 34 Q 108 18 220 38" fill="none" stroke="${B}" stroke-width="1.3"/>
        <path d="M 20 50 Q 104 30 220 52" fill="none" stroke="${B}" stroke-width="1.4"/>
        <path d="M 20 72 Q 112 72 220 74" fill="none" stroke="${B}" stroke-opacity="0.65" stroke-width="1.2"/>
        <line x1="112" y1="50" x2="112" y2="18" stroke="${M}" stroke-width="1.8"/>
        <polygon points="109,21 115,21 112,14" fill="${M}"/>
      `;
      break;
    case 'aero-rto-brake':
      art = `
        <line x1="16" y1="78" x2="224" y2="78" stroke="${N}" stroke-width="2.2"/>
        <line x1="24" y1="78" x2="216" y2="78" stroke="${E}" stroke-dasharray="8 8" stroke-width="1"/>
        <path d="M 52 58 L 146 58 L 166 64 L 58 64 Z" fill="${N}" fill-opacity="0.25" stroke="${N}" stroke-width="1.5"/>
        <polygon points="62,58 48,40 60,40 74,58" fill="${N}" fill-opacity="0.3" stroke="${N}" stroke-width="1.2"/>
        <circle cx="116" cy="70" r="6" fill="${L}" fill-opacity="0.7"/>
        <line x1="108" y1="48" x2="64" y2="48" stroke="${L}" stroke-width="1.8"/>
        <polygon points="67,45 67,51 60,48" fill="${L}"/>
      `;
      break;
    case 'found-optics-lens':
      art = `
        <line x1="16" y1="52" x2="224" y2="52" stroke="${N}" stroke-dasharray="4 3" stroke-width="1"/>
        <path d="M 120 14 Q 134 52 120 90 Q 106 52 120 14 Z" fill="${B}" fill-opacity="0.16" stroke="${B}" stroke-width="1.6"/>
        <line x1="56" y1="52" x2="56" y2="26" stroke="${E}" stroke-width="2.2"/>
        <polyline points="56,26 120,26 196,76" fill="none" stroke="${E}" stroke-width="1.4"/>
        <polyline points="56,26 120,52 196,76" fill="none" stroke="${M}" stroke-width="1.3"/>
        <line x1="196" y1="52" x2="196" y2="76" stroke="${L}" stroke-width="2.2"/>
      `;
      break;
    case 'th-pv-process':
      art = `
        <line x1="34" y1="86" x2="212" y2="86" stroke="${N}" stroke-width="1.2"/>
        <line x1="42" y1="14" x2="42" y2="90" stroke="${N}" stroke-width="1.2"/>
        <path d="M 68 26 Q 112 58 186 70 L 186 86 L 68 86 Z" fill="${E}" fill-opacity="0.18"/>
        <path d="M 68 26 Q 112 58 186 70" fill="none" stroke="${E}" stroke-width="2.2"/>
        <path d="M 68 26 Q 102 68 186 78" fill="none" stroke="${B}" stroke-dasharray="4 2" stroke-width="1.3"/>
        <circle cx="68" cy="26" r="3.5" fill="${E}"/>
        <circle cx="186" cy="70" r="3.5" fill="${L}"/>
      `;
      break;
    case 'th-blackbody':
      art = `
        <rect x="74" y="16" width="38" height="70" fill="${B}" fill-opacity="0.12"/>
        <line x1="28" y1="86" x2="214" y2="86" stroke="${N}" stroke-width="1.2"/>
        <path d="M 36 86 C 58 84 74 18 96 20 C 122 22 152 68 210 82" fill="${E}" fill-opacity="0.15" stroke="${E}" stroke-width="2.2"/>
        <path d="M 62 12 Q 86 58 210 80" fill="none" stroke="${L}" stroke-dasharray="4 3" stroke-width="1.4"/>
      `;
      break;
    case 'ast-hohmann':
      art = `
        <circle cx="118" cy="52" r="9" fill="${E}"/>
        <circle cx="118" cy="52" r="20" fill="none" stroke="${B}" stroke-width="1.3"/>
        <circle cx="118" cy="52" r="40" fill="none" stroke="${L}" stroke-width="1.3"/>
        <path d="M 98 52 A 30 27 0 0 1 158 52" fill="none" stroke="${M}" stroke-dasharray="4 3" stroke-width="2"/>
        <circle cx="98" cy="52" r="3.5" fill="${B}"/>
        <circle cx="158" cy="52" r="3.5" fill="${L}"/>
      `;
      break;
    // --- 41 Expansion Blueprint SVG Thumbnails ---
    case 'ef-rotation':
      art = `<circle cx="120" cy="52" r="32" fill="none" stroke="${B}" stroke-dasharray="4 3"/><line x1="88" y1="52" x2="152" y2="52" stroke="${N}" stroke-width="2.2"/><circle cx="88" cy="52" r="6" fill="${E}"/><circle cx="152" cy="52" r="6" fill="${E}"/><line x1="120" y1="52" x2="120" y2="16" stroke="${M}" stroke-width="2"/><polygon points="116,18 124,18 120,10" fill="${M}"/>`;
      break;
    case 'ef-gyroscope':
      art = `<line x1="120" y1="88" x2="120" y2="54" stroke="${N}" stroke-width="2"/><line x1="120" y1="54" x2="168" y2="36" stroke="${N}" stroke-width="2"/><ellipse cx="154" cy="41" rx="8" ry="22" transform="rotate(-20 154 41)" fill="none" stroke="${E}" stroke-width="2.4"/><ellipse cx="120" cy="36" rx="50" ry="12" fill="none" stroke="${B}" stroke-dasharray="4 3"/>`;
      break;
    case 'ef-looping':
      art = `<path d="M 28 20 Q 68 84 118 84 L 210 84" fill="none" stroke="${N}" stroke-width="2"/><circle cx="128" cy="56" r="28" fill="none" stroke="${M}" stroke-width="2.2"/><circle cx="128" cy="28" r="5" fill="${E}"/><line x1="24" y1="20" x2="210" y2="20" stroke="${E}" stroke-dasharray="3 3"/>`;
      break;
    case 'ef-grav-potential':
      art = `<path d="M 30 22 Q 108 26 114 86 M 210 22 Q 132 26 126 86" fill="none" stroke="${B}" stroke-width="2"/><ellipse cx="120" cy="22" rx="90" ry="10" fill="none" stroke="${E}" stroke-dasharray="4 3"/><circle cx="120" cy="76" r="7" fill="${E}"/>`;
      break;
    case 'em-kirchhoff':
      art = `<rect x="44" y="22" width="152" height="60" fill="none" stroke="${N}" stroke-width="1.4"/><line x1="120" y1="22" x2="120" y2="82" stroke="${E}" stroke-width="1.8"/><rect x="112" y="32" width="16" height="16" fill="none" stroke="${E}" stroke-width="1.6"/><rect x="112" y="56" width="16" height="16" fill="none" stroke="${B}" stroke-width="1.6"/><line x1="120" y1="52" x2="196" y2="52" stroke="${M}" stroke-width="1.8"/>`;
      break;
    case 'em-rlc-ac':
      art = `<path d="M 24 52 Q 46 18 68 52 T 112 52 T 156 52" fill="none" stroke="${E}" stroke-width="2"/><path d="M 34 52 Q 56 26 78 52 T 122 52 T 166 52" fill="none" stroke="${M}" stroke-width="1.6"/><circle cx="196" cy="52" r="22" fill="none" stroke="${B}" stroke-dasharray="3 2"/><line x1="196" y1="52" x2="214" y2="38" stroke="${L}" stroke-width="2"/>`;
      break;
    case 'em-bldc-motor':
      art = `<circle cx="120" cy="52" r="36" fill="none" stroke="${N}" stroke-width="2.2"/><circle cx="120" cy="52" r="18" fill="none" stroke="${B}" stroke-width="2"/><line x1="120" y1="52" x2="148" y2="34" stroke="${L}" stroke-width="2.4"/><circle cx="120" cy="18" r="4" fill="${E}"/><circle cx="150" cy="68" r="4" fill="${B}"/><circle cx="90" cy="68" r="4" fill="${M}"/>`;
      break;
    case 'em-electron-microscope':
      art = `<rect x="92" y="42" width="16" height="20" fill="${E}" fill-opacity="0.4" stroke="${E}"/><rect x="132" y="42" width="16" height="20" fill="${E}" fill-opacity="0.4" stroke="${E}"/><path d="M 120 12 Q 96 46 120 88 Q 144 46 120 12" fill="none" stroke="${EL}" stroke-width="1.8"/><line x1="90" y1="88" x2="150" y2="88" stroke="${M}" stroke-width="2.4"/>`;
      break;
    case 'em-superconductor':
      art = `<rect x="76" y="68" width="88" height="16" rx="3" fill="${N}" fill-opacity="0.4" stroke="${B}" stroke-width="1.8"/><rect x="98" y="34" width="44" height="14" fill="${L}" fill-opacity="0.7" stroke="${L}"/><path d="M 52 52 Q 70 64 70 86 M 188 52 Q 170 64 170 86" fill="none" stroke="${B}" stroke-width="1.6"/>`;
      break;
    case 'wave-fourier':
      art = `<polyline points="24,68 48,68 48,28 84,28 84,68 120,68 120,28 156,28 156,68" fill="none" stroke="${E}" stroke-width="2"/><rect x="174" y="30" width="8" height="52" fill="${E}"/><rect x="190" y="54" width="8" height="28" fill="${B}"/><rect x="206" y="64" width="8" height="18" fill="${M}"/>`;
      break;
    case 'wave-fiber-optics':
      art = `<rect x="52" y="32" width="168" height="40" fill="${B}" fill-opacity="0.12" stroke="${B}" stroke-width="1.5"/><polyline points="20,66 52,52 92,32 132,72 172,32 212,72" fill="none" stroke="${E}" stroke-width="2.2"/>`;
      break;
    case 'wave-optical-instruments':
      art = `<circle cx="96" cy="52" r="22" fill="${E}" fill-opacity="0.18" stroke="${E}" stroke-width="1.4"/><circle cx="96" cy="52" r="7" fill="${E}"/><circle cx="144" cy="52" r="22" fill="${B}" fill-opacity="0.18" stroke="${B}" stroke-width="1.4"/><circle cx="144" cy="52" r="7" fill="${B}"/>`;
      break;
    case 'wave-brewster':
      art = `<rect x="44" y="60" width="152" height="30" fill="${B}" fill-opacity="0.15" stroke="${B}"/><polyline points="42,16 120,60 198,16" fill="none" stroke="${E}" stroke-width="2"/><line x1="120" y1="60" x2="152" y2="90" stroke="${M}" stroke-width="2"/><line x1="120" y1="14" x2="120" y2="60" stroke="${N}" stroke-dasharray="3 3"/>`;
      break;
    case 'nuc-cloud-chamber':
      art = `<circle cx="120" cy="52" r="40" fill="none" stroke="${N}" stroke-width="1.4"/><line x1="82" y1="52" x2="108" y2="52" stroke="${E}" stroke-dasharray="3 2"/><path d="M 108 52 Q 134 26 148 44 Q 152 54 140 52" fill="none" stroke="${B}" stroke-width="2"/><path d="M 108 52 Q 134 78 148 60 Q 152 50 140 52" fill="none" stroke="${L}" stroke-width="2"/>`;
      break;
    case 'nuc-standard-model':
      art = `<line x1="32" y1="62" x2="106" y2="62" stroke="${B}" stroke-width="2.2"/><line x1="106" y1="62" x2="206" y2="74" stroke="${M}" stroke-width="2.2"/><path d="M 106 62 Q 124 44 142 36" fill="none" stroke="${E}" stroke-dasharray="4 2" stroke-width="2.2"/><line x1="142" y1="36" x2="206" y2="20" stroke="${EL}" stroke-width="2"/><line x1="142" y1="36" x2="206" y2="48" stroke="${L}" stroke-width="2"/>`;
      break;
    case 'q-stm':
      art = `<polygon points="108,16 132,16 120,44" fill="${N}"/><line x1="120" y1="44" x2="120" y2="68" stroke="${EL}" stroke-dasharray="3 2" stroke-width="2.2"/><circle cx="72" cy="78" r="10" fill="${E}" fill-opacity="0.7"/><circle cx="104" cy="78" r="10" fill="${E}" fill-opacity="0.7"/><circle cx="136" cy="78" r="10" fill="${E}" fill-opacity="0.7"/><circle cx="168" cy="78" r="10" fill="${E}" fill-opacity="0.7"/>`;
      break;
    case 'q-bb84':
      art = `<line x1="36" y1="52" x2="204" y2="52" stroke="${N}" stroke-dasharray="4 3"/><text x="64" y="42" fill="${B}" font-size="16" font-family="monospace">+</text><text x="114" y="42" fill="${L}" font-size="16" font-family="monospace">×</text><text x="164" y="42" fill="${M}" font-size="16" font-family="monospace">+</text><circle cx="68" cy="52" r="4" fill="${E}"/><circle cx="120" cy="52" r="4" fill="${L}"/><circle cx="170" cy="52" r="4" fill="${M}"/>`;
      break;
    case 'nuc-spectroscopy':
      art = `<rect x="30" y="34" width="180" height="36" fill="#0b0d12" stroke="${N}"/><line x1="56" y1="34" x2="56" y2="70" stroke="#7B68EE" stroke-width="2.4"/><line x1="88" y1="34" x2="88" y2="70" stroke="${B}" stroke-width="2.4"/><line x1="138" y1="34" x2="138" y2="70" stroke="${E}" stroke-width="2.4"/><line x1="184" y1="34" x2="184" y2="70" stroke="${L}" stroke-width="2.8"/>`;
      break;
    case 'th-entropy':
      art = `<rect x="40" y="20" width="160" height="64" fill="none" stroke="${N}" stroke-width="1.6"/><line x1="120" y1="20" x2="120" y2="42" stroke="${E}" stroke-width="2"/><line x1="120" y1="62" x2="120" y2="84" stroke="${E}" stroke-width="2"/><circle cx="64" cy="40" r="4" fill="${B}"/><circle cx="88" cy="64" r="4" fill="${B}"/><circle cx="152" cy="36" r="4" fill="${L}"/><circle cx="176" cy="62" r="4" fill="${L}"/>`;
      break;
    case 'th-phase-diagram':
      art = `<line x1="40" y1="86" x2="206" y2="86" stroke="${N}"/><line x1="40" y1="16" x2="40" y2="86" stroke="${N}"/><path d="M 48 84 L 96 58 L 184 26 M 96 58 L 88 18" fill="none" stroke="${B}" stroke-width="2"/><circle cx="96" cy="58" r="4" fill="${E}"/><circle cx="144" cy="46" r="5" fill="${L}"/>`;
      break;
    case 'th-heat-transfer':
      art = `<rect x="76" y="22" width="48" height="62" fill="${L}" fill-opacity="0.24" stroke="${L}"/><rect x="124" y="22" width="32" height="62" fill="${E}" fill-opacity="0.24" stroke="${E}"/><polyline points="30,28 76,28 124,42 156,74 210,74" fill="none" stroke="#ffffff" stroke-width="2.2"/>`;
      break;
    case 'ast-exoplanet':
      art = `<circle cx="120" cy="42" r="22" fill="${E}" fill-opacity="0.8"/><circle cx="106" cy="42" r="5" fill="#121418"/><polyline points="36,78 96,78 106,90 134,90 144,78 204,78" fill="none" stroke="${B}" stroke-width="2"/>`;
      break;
    case 'ast-swingby-lagrange':
      art = `<circle cx="120" cy="44" r="14" fill="${E}"/><path d="M 32 76 Q 112 72 132 54 Q 154 34 206 18" fill="none" stroke="${M}" stroke-width="2.2"/><circle cx="164" cy="36" r="4" fill="${L}"/>`;
      break;
    case 'ast-tides-roche':
      art = `<ellipse cx="82" cy="52" rx="28" ry="18" fill="${B}" fill-opacity="0.22" stroke="${B}"/><circle cx="82" cy="52" r="14" fill="${B}"/><path d="M 140 20 A 56 56 0 0 1 140 84" fill="none" stroke="${L}" stroke-dasharray="4 3"/><circle cx="176" cy="52" r="8" fill="${N}"/>`;
      break;
    case 'aero-ground-effect':
      art = `<line x1="24" y1="86" x2="216" y2="86" stroke="${N}" stroke-width="1.6"/><line x1="56" y1="54" x2="184" y2="54" stroke="${E}" stroke-width="3"/><circle cx="56" cy="54" r="12" fill="none" stroke="${B}" stroke-dasharray="4 2"/><circle cx="184" cy="54" r="12" fill="none" stroke="${L}" stroke-dasharray="4 2"/>`;
      break;
    case 'aero-supersonic':
      art = `<polygon points="82,52 132,26 132,78" fill="${N}"/><polyline points="204,16 82,52 204,88" fill="none" stroke="${E}" stroke-width="2.2"/><polyline points="208,30 132,52 208,74" fill="none" stroke="${B}" stroke-width="1.4"/>`;
      break;
    case 'aero-flight-stability':
      art = `<ellipse cx="120" cy="52" rx="70" ry="12" fill="none" stroke="${N}" stroke-width="2"/><circle cx="102" cy="52" r="5" fill="${E}"/><circle cx="130" cy="52" r="5" fill="${B}"/><line x1="102" y1="52" x2="102" y2="84" stroke="${E}" stroke-width="2"/><line x1="130" y1="52" x2="130" y2="20" stroke="${M}" stroke-width="2"/>`;
      break;
    case 'aero-turbofan':
      art = `<rect x="52" y="24" width="136" height="56" rx="14" fill="none" stroke="${N}" stroke-width="2"/><rect x="74" y="38" width="40" height="28" fill="${B}" fill-opacity="0.3"/><rect x="114" y="38" width="38" height="28" fill="${L}" fill-opacity="0.45"/><line x1="164" y1="52" x2="216" y2="52" stroke="${E}" stroke-width="2.4"/>`;
      break;
    case 'fluid-venturi':
      art = `<path d="M 28 42 L 86 42 Q 120 56 154 42 L 212 42 M 28 84 L 86 84 Q 120 70 154 84 L 212 84" fill="none" stroke="${B}" stroke-width="2.2"/><rect x="58" y="14" width="10" height="28" fill="${B}" fill-opacity="0.5"/><rect x="115" y="34" width="10" height="16" fill="${E}" fill-opacity="0.7"/>`;
      break;
    case 'fluid-reynolds':
      art = `<circle cx="88" cy="52" r="18" fill="${N}"/><path d="M 24 34 Q 88 20 132 34 Q 160 44 184 30 T 216 38" fill="none" stroke="${B}" stroke-width="1.8"/><path d="M 24 70 Q 88 84 132 70 Q 160 60 184 74 T 216 66" fill="none" stroke="${L}" stroke-width="1.8"/>`;
      break;
    case 'fluid-archimedes':
      art = `<rect x="26" y="42" width="188" height="48" fill="${B}" fill-opacity="0.2" stroke="${B}"/><rect x="94" y="26" width="52" height="40" fill="${E}" fill-opacity="0.5" stroke="${E}"/><line x1="112" y1="46" x2="112" y2="14" stroke="${B}" stroke-width="2"/><line x1="128" y1="46" x2="128" y2="82" stroke="${L}" stroke-width="2"/>`;
      break;
    case 'fluid-magnus':
      art = `<circle cx="92" cy="52" r="18" fill="${N}"/><path d="M 24 52 Q 112 48 212 18" fill="none" stroke="${L}" stroke-width="2.2"/><line x1="92" y1="52" x2="92" y2="18" stroke="${E}" stroke-width="2.2"/>`;
      break;
    case 'elec-pn-diode':
      art = `<rect x="44" y="26" width="56" height="52" fill="${P}" fill-opacity="0.22" stroke="${P}"/><rect x="100" y="26" width="38" height="52" fill="${E}" fill-opacity="0.28" stroke="${E}"/><rect x="138" y="26" width="58" height="52" fill="${EL}" fill-opacity="0.22" stroke="${EL}"/>`;
      break;
    case 'elec-transistor':
      art = `<path d="M 88 24 L 128 24 A 28 28 0 0 1 128 80 L 88 80 Z" fill="none" stroke="${E}" stroke-width="2.2"/><circle cx="162" cy="52" r="6" fill="none" stroke="${E}" stroke-width="2"/><line x1="42" y1="38" x2="88" y2="38" stroke="${M}" stroke-width="2"/><line x1="42" y1="66" x2="88" y2="66" stroke="${B}" stroke-width="2"/><line x1="168" y1="52" x2="206" y2="52" stroke="${L}" stroke-width="2"/>`;
      break;
    case 'elec-nyquist':
      art = `<path d="M 24 52 Q 48 16 72 52 T 120 52 T 168 52 T 216 52" fill="none" stroke="${B}" stroke-width="1.6"/><path d="M 24 52 Q 120 14 216 52" fill="none" stroke="${L}" stroke-width="2.2"/><circle cx="24" cy="52" r="3.5" fill="${E}"/><circle cx="96" cy="24" r="3.5" fill="${E}"/><circle cx="168" cy="36" r="3.5" fill="${E}"/>`;
      break;
    case 'elec-pid':
      art = `<line x1="28" y1="36" x2="212" y2="36" stroke="${E}" stroke-dasharray="4 3"/><path d="M 28 84 C 60 84 68 18 92 24 C 112 28 122 44 146 35 C 166 36 188 36 212 36" fill="none" stroke="${M}" stroke-width="2.4"/>`;
      break;
    case 'cap-ligo':
      art = `<polyline points="54,20 54,82 126,82" fill="none" stroke="${L}" stroke-width="2.2"/><path d="M 134 52 Q 150 38 162 52 T 182 52 T 196 26 T 206 78 T 216 52" fill="none" stroke="${E}" stroke-width="2"/>`;
      break;
    case 'cap-aurora':
      art = `<circle cx="120" cy="56" r="22" fill="${B}" fill-opacity="0.7"/><ellipse cx="120" cy="34" rx="14" ry="5" fill="none" stroke="${M}" stroke-width="2.4"/><path d="M 120 34 C 46 12 46 98 120 78 C 194 98 194 12 120 34" fill="none" stroke="${B}" stroke-opacity="0.7" stroke-width="1.4"/>`;
      break;
    case 'cap-reentry':
      art = `<path d="M 28 20 Q 120 30 206 84" fill="none" stroke="${M}" stroke-width="2.4"/><rect x="130" y="64" width="76" height="24" fill="${L}" fill-opacity="0.22"/><circle cx="122" cy="46" r="6" fill="${E}"/>`;
      break;
    case 'cap-cern-detector':
      art = `<circle cx="120" cy="52" r="40" fill="none" stroke="${M}" stroke-width="1.6"/><circle cx="120" cy="52" r="28" fill="none" stroke="${L}" stroke-width="1.6"/><circle cx="120" cy="52" r="16" fill="none" stroke="${E}" stroke-width="1.6"/><path d="M 120 52 Q 138 36 158 24" fill="none" stroke="${B}" stroke-width="2.4"/>`;
      break;
    case 'cap-ev-powertrain':
      art = `<path d="M 52 56 L 64 42 L 106 38 L 136 48 L 154 54 L 154 66 L 48 66 Z" fill="none" stroke="${E}" stroke-width="1.8"/><circle cx="72" cy="68" r="7" fill="none" stroke="${N}" stroke-width="1.8"/><circle cx="134" cy="68" r="7" fill="none" stroke="${N}" stroke-width="1.8"/><rect x="172" y="28" width="22" height="44" rx="3" fill="${M}" fill-opacity="0.2" stroke="${M}"/><path d="M 172 48 Q 162 60 152 54" fill="none" stroke="${M}" stroke-width="2"/>`;
      break;
    case 'cap-highspeed-train':
      art = `<line x1="16" y1="22" x2="224" y2="22" stroke="${N}" stroke-opacity="0.5"/><line x1="16" y1="78" x2="224" y2="78" stroke="${N}" stroke-width="2"/><path d="M 24 72 L 24 44 L 184 44 Q 214 48 220 72 Z" fill="none" stroke="${E}" stroke-width="2"/><line x1="26" y1="63" x2="214" y2="63" stroke="${L}" stroke-width="2.4"/><polyline points="78,44 92,34 84,22" fill="none" stroke="${E}" stroke-width="1.8"/>`;
      break;
    case 'cap-car-highway':
      art = `<path d="M 28 84 A 110 110 0 0 1 212 84" fill="none" stroke="${N}" stroke-width="14" stroke-opacity="0.3"/><rect x="102" y="34" width="36" height="16" rx="4" fill="${E}" fill-opacity="0.4" stroke="${E}" stroke-width="1.8"/><line x1="120" y1="50" x2="120" y2="82" stroke="${B}" stroke-width="2"/><polygon points="116,80 124,80 120,88" fill="${B}"/>`;
      break;
    case 'cap-powergrid':
      art = `<line x1="20" y1="84" x2="220" y2="84" stroke="${N}" stroke-opacity="0.4"/><polyline points="62,84 72,30 82,84" fill="none" stroke="${N}" stroke-width="1.6"/><polyline points="152,84 162,30 172,84" fill="none" stroke="${N}" stroke-width="1.6"/><path d="M 32 46 Q 72 34 117 48 T 208 42" fill="none" stroke="${E}" stroke-width="2.2"/><rect x="184" y="54" width="24" height="30" fill="${B}" fill-opacity="0.3" stroke="${B}"/>`;
      break;
    case 'cap-rocket-orbit':
      art = `<path d="M 24 88 A 140 140 0 0 1 216 88" fill="none" stroke="${B}" stroke-width="2"/><path d="M 48 80 Q 82 28 194 24" fill="none" stroke="${E}" stroke-width="2.2"/><circle cx="194" cy="24" r="5" fill="${M}"/>`;
      break;
    case 'cap-wind-turbine':
      art = `<line x1="120" y1="90" x2="120" y2="46" stroke="${N}" stroke-width="2.6"/><circle cx="120" cy="46" r="5" fill="${E}"/><line x1="120" y1="46" x2="120" y2="14" stroke="${M}" stroke-width="2.4"/><line x1="120" y1="46" x2="148" y2="62" stroke="${M}" stroke-width="2.4"/><line x1="120" y1="46" x2="92" y2="62" stroke="${M}" stroke-width="2.4"/>`;
      break;
    case 'cap-climate-albedo':
      art = `<circle cx="96" cy="52" r="28" fill="${B}" fill-opacity="0.25" stroke="${B}" stroke-width="1.8"/><path d="M 76 32 Q 96 38 116 32" fill="none" stroke="#ffffff" stroke-width="3"/><polyline points="142,76 164,66 184,52 212,24" fill="none" stroke="${L}" stroke-width="2.2"/>`;
      break;
    case 'cap-medical-imaging':
      art = `<ellipse cx="120" cy="52" rx="52" ry="34" fill="none" stroke="${B}" stroke-width="1.8"/><circle cx="120" cy="64" r="9" fill="${E}" fill-opacity="0.7"/><ellipse cx="96" cy="48" rx="14" ry="18" fill="${N}" fill-opacity="0.25"/><ellipse cx="144" cy="48" rx="14" ry="18" fill="${N}" fill-opacity="0.25"/><line x1="56" y1="52" x2="184" y2="52" stroke="${M}" stroke-width="1.6"/>`;
      break;
    case 'found-forces-3d':
      art = `<line x1="54" y1="74" x2="152" y2="74" stroke="${E}" stroke-width="2.2"/><line x1="54" y1="74" x2="98" y2="24" stroke="${B}" stroke-width="2.2"/><line x1="98" y1="24" x2="196" y2="24" stroke="${N}" stroke-dasharray="3 3"/><line x1="152" y1="74" x2="196" y2="24" stroke="${N}" stroke-dasharray="3 3"/><line x1="54" y1="74" x2="196" y2="24" stroke="${L}" stroke-width="2.6"/>`;
      break;
    case 'found-lever-torque':
      art = `<polygon points="120,56 106,84 134,84" fill="${N}" fill-opacity="0.6"/><line x1="36" y1="54" x2="204" y2="54" stroke="${B}" stroke-width="3"/><rect x="52" y="34" width="22" height="18" fill="${E}"/><rect x="156" y="28" width="28" height="24" fill="${L}"/>`;
      break;
    case 'found-energy-skate':
      art = `<path d="M 38 22 Q 120 116 202 22" fill="none" stroke="${E}" stroke-width="2.4"/><circle cx="76" cy="56" r="8" fill="${M}"/><rect x="166" y="54" width="12" height="34" fill="${B}"/><rect x="184" y="66" width="12" height="22" fill="${M}"/>`;
      break;
    case 'found-wave-basics':
      art = `<path d="M 24 52 Q 48 20 72 52 T 120 52 T 168 52 T 216 52" fill="none" stroke="${B}" stroke-width="2"/><circle cx="72" cy="52" r="5" fill="${L}"/><circle cx="120" cy="52" r="6" fill="${L}"/><circle cx="168" cy="52" r="5" fill="${L}"/>`;
      break;
    case 'found-heat-conduction':
      art = `<rect x="28" y="32" width="26" height="40" fill="${L}" fill-opacity="0.7"/><rect x="186" y="32" width="26" height="40" fill="${B}" fill-opacity="0.7"/><rect x="54" y="42" width="132" height="20" fill="none" stroke="${N}" stroke-width="1.6"/><circle cx="76" cy="52" r="4.5" fill="${L}"/><circle cx="106" cy="52" r="4.5" fill="${E}"/><circle cx="136" cy="52" r="4.5" fill="${E}"/><circle cx="166" cy="52" r="4.5" fill="${B}"/>`;
      break;
    case 'found-ohm-water':
      art = `<rect x="30" y="24" width="76" height="56" fill="none" stroke="${B}" stroke-width="3"/><rect x="134" y="24" width="76" height="56" fill="none" stroke="${E}" stroke-width="2"/><rect x="96" y="42" width="18" height="20" fill="${L}"/><rect x="202" y="42" width="16" height="20" fill="${L}"/>`;
      break;
    default:
      art = `
        <circle cx="120" cy="52" r="24" fill="none" stroke="${B}" stroke-width="1.6"/>
        <line x1="60" y1="52" x2="180" y2="52" stroke="${E}" stroke-width="1.4"/>
      `;
      break;
  }

  const animKind = classifyThumbAnim(expId);
  return `<svg class="sim-thumb-svg thumb-kind-${animKind}" viewBox="0 0 240 104" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${grid}<g class="thumb-motion">${art}</g></svg>`;
}

function classifyThumbAnim(expId: string): 'wave' | 'orbit' | 'beam' | 'fall' | 'pulse' {
  if (
    expId.startsWith('wave-') ||
    expId === 'app-anc-headphones' ||
    expId === 'app-em-wave-3d' ||
    expId === 'q-doubleslit' ||
    expId === 'q-machzehnder' ||
    expId === 'q-tunnel' ||
    expId === 'nuc-well' ||
    expId === 'ast-redshift' ||
    expId === 'em-rlc-ac' ||
    expId === 'elec-nyquist' ||
    expId === 'cap-ligo' ||
    expId === 'found-wave-basics'
  ) {
    return 'wave';
  }
  if (
    expId === 'ef-circle-kepler' ||
    expId === 'ef-rotation' ||
    expId === 'ef-gyroscope' ||
    expId === 'ef-looping' ||
    expId === 'ef-grav-potential' ||
    expId === 'em-bldc-motor' ||
    expId === 'ast-exoplanet' ||
    expId === 'ast-swingby-lagrange' ||
    expId === 'ast-tides-roche' ||
    expId === 'cap-aurora' ||
    expId === 'cap-cern-detector' ||
    expId === 'ef-coriolis' ||
    expId === 'ef-cavendish' ||
    expId === 'em-fadenstrahl' ||
    expId === 'em-cyclotron' ||
    expId === 'em-induction' ||
    expId === 'nuc-bohr' ||
    expId === 'app-mri-pet' ||
    expId === 'app-mrt-scanner' ||
    expId === 'ast-blackhole' ||
    expId === 'ast-hohmann' ||
    expId === 'th-car-brake'
  ) {
    return 'orbit';
  }
  if (
    expId === 'ef-fall' ||
    expId === 'ef-throw' ||
    expId === 'ef-incline' ||
    expId === 'ef-track' ||
    expId === 'ef-collision' ||
    expId === 'ast-rocket' ||
    expId === 'aero-airfoil' ||
    expId === 'aero-rto-brake' ||
    expId === 'app-ice-brake' ||
    expId === 'app-crumple-zone' ||
    expId === 'cap-highspeed-train' ||
    expId === 'cap-car-highway' ||
    expId === 'cap-rocket-orbit' ||
    expId === 'found-energy-skate'
  ) {
    return 'fall';
  }
  if (
    expId === 'nuc-fission' ||
    expId === 'nuc-fusion' ||
    expId === 'nuc-decay' ||
    expId === 'nuc-laser' ||
    expId === 'nuc-franckhertz' ||
    expId === 'th-ideal-gas' ||
    expId === 'th-pv-process' ||
    expId === 'th-blackbody' ||
    expId === 'th-heat-pump' ||
    expId === 'th-greenhouse' ||
    expId === 'ast-hrd' ||
    expId === 'app-induction-cooktop' ||
    expId === 'app-solar-led' ||
    expId === 'app-led-diode'
  ) {
    return 'pulse';
  }
  return 'beam';
}
