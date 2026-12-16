import katex from 'katex';
import { setSafeHtml } from './domSafe';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function katexToHtml(tex: string, displayMode = false): string {
  try {
    return katex.renderToString(tex, {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  } catch {
    return `<code>${escapeHtml(tex)}</code>`;
  }
}

export function renderKatex(container: HTMLElement, tex: string, displayMode = false): void {
  setSafeHtml(container, katexToHtml(tex, displayMode));
}

/**
 * Converts any remaining legacy plain-text physics symbols (e.g., `√(2·e·U_B/m_e)`, `U_B`, `F_el`, `E_kin,max`)
 * in a non-LaTeX segment into proper KaTeX HTML so raw underscores or raw `√(...)` never appear in the UI.
 */
function renderPlainSegmentWithAutoMath(segment: string): string {
  const placeholders: string[] = [];
  const stash = (tex: string): string => {
    const idx = placeholders.length;
    placeholders.push(katexToHtml(tex, false));
    return `@@KM${idx}@@`;
  };

  let s = segment;

  // 1. Legacy raw roots like √(2·e·U_B / m_e) or √(1 − v²/c²) or √(m/D)
  s = s.replace(/√\(([^)]+)\)/g, (_m, inner: string) => {
    const cleaned = inner
      .replace(/·/g, ' \\cdot ')
      .replace(/−/g, '-')
      .replace(/²/g, '^2')
      .replace(/³/g, '^3')
      .replace(/₀/g, '_0')
      .replace(/₁/g, '_1')
      .replace(/₂/g, '_2')
      .replace(/ε/g, '\\varepsilon')
      .replace(/μ/g, '\\mu')
      .replace(/λ/g, '\\lambda')
      .replace(/β/g, '\\beta')
      .replace(/η/g, '\\eta')
      .replace(/ρ/g, '\\rho')
      .replace(/([A-Za-z\\]+)_(kin,max|ges|Spann|Luft|Wien|Schweben|Sink|Steig|jetzt|max|min|eff|res|vor|nach|el|mag|kin|pot|ind|rel|Ph|Zyk|Öl|B|P|y|H|C|L|G|R|N|A|W|K|M|Z|e|p|n|r|x|y|0|1|2|1\/2)/g, (_mm, base, sub) => {
        if (sub.length > 1 && !/^\d+$/.test(sub)) return `${base}_{\\text{${sub}}}`;
        return `${base}_{${sub}}`;
      });
    const fracMatch = cleaned.match(/^([^/]+)\/([^/]+)$/);
    if (fracMatch) {
      return stash(`\\sqrt{\\frac{${fracMatch[1].trim()}}{${fracMatch[2].trim()}}}`);
    }
    return stash(`\\sqrt{${cleaned}}`);
  });

  // 2. Legacy plain underscored physics variables (e.g., F_el, U_B, Ω_P, χ_mag, h_Schwebe, M_☉, T_Brennkammer)
  s = s.replace(
    /(Δ?[A-Za-zεμλρτωφΦαβγθχηΩΔ])_(kin,max|1\/2|☉|⊕|∞|∥|⊥|[A-Za-z0-9ÄÖÜäöüß,]{1,14})/g,
    (_m, rawBase: string, rawSub: string) => {
      const greekMap: Record<string, string> = {
        ε: '\\varepsilon',
        μ: '\\mu',
        λ: '\\lambda',
        ρ: '\\rho',
        τ: '\\tau',
        ω: '\\omega',
        φ: '\\varphi',
        Φ: '\\Phi',
        α: '\\alpha',
        β: '\\beta',
        γ: '\\gamma',
        θ: '\\theta',
        χ: '\\chi',
        η: '\\eta',
        Ω: '\\Omega',
        Δ: '\\Delta ',
      };
      let base = rawBase;
      if (base.startsWith('Δ') && base.length > 1) {
        base = `\\Delta ${greekMap[base[1]] ?? base[1]}`;
      } else {
        base = greekMap[base] ?? base;
      }

      if (rawSub === '∥') return stash(`${base}_{\\parallel}`);
      if (rawSub === '⊥') return stash(`${base}_{\\perp}`);
      if (rawSub === '☉') return stash(`${base}_{\\odot}`);
      if (rawSub === '⊕') return stash(`${base}_{\\oplus}`);
      if (rawSub === '∞') return stash(`${base}_{\\infty}`);
      if (rawSub === '1/2') return stash(`${base}_{1/2}`);
      if (rawSub === 'kin,max') return stash(`${base}_{\\text{kin},\\max}`);
      if (rawSub === 'gesamt') return stash(`${base}_{\\text{ges}}`);

      const subTex = /^[0-9]+$/.test(rawSub) ? rawSub : `\\text{${rawSub}}`;
      return stash(`${base}_{${subTex}}`);
    }
  );

  // 3. Scientific powers like 10⁻¹⁹ or 10⁷ when written with Unicode superscripts
  s = s.replace(/10([⁻⁺⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (_m, sup: string) => {
    const map: Record<string, string> = {
      '⁻': '-',
      '⁺': '+',
      '⁰': '0',
      '¹': '1',
      '²': '2',
      '³': '3',
      '⁴': '4',
      '⁵': '5',
      '⁶': '6',
      '⁷': '7',
      '⁸': '8',
      '⁹': '9',
    };
    const exp = [...sup].map((c) => map[c] ?? c).join('');
    return stash(`10^{${exp}}`);
  });

  // 3b. Caret scientific notation like 10^-3 or 10^4
  s = s.replace(/10\^(-?\d+)/g, (_m, exp: string) => stash(`10^{${exp}}`));

  // 3c. Unicode subscript variables like v₀, h₀, m₁, R₂
  s = s.replace(/([A-Za-z])([₀₁₂₃₄₅₆₇₈₉])([xy]?)/g, (_m, base: string, sub: string, tail: string) => {
    const subMap: Record<string, string> = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9' };
    return stash(`${base}_{${subMap[sub] ?? sub}${tail}}`);
  });

  // 4. Inline compound SI units -> crisp KaTeX fractions (zero plain "km/h", "m/s²", "kg/m³"!)
  const INLINE_UNIT_TEX: Record<string, string> = {
    'km/h': '\\frac{\\text{km}}{\\text{h}}',
    'm/s²': '\\frac{\\text{m}}{\\text{s}^2}',
    'm/s³': '\\frac{\\text{m}}{\\text{s}^3}',
    'm/s': '\\frac{\\text{m}}{\\text{s}}',
    'km/s': '\\frac{\\text{km}}{\\text{s}}',
    'cm/s': '\\frac{\\text{cm}}{\\text{s}}',
    'mm/s': '\\frac{\\text{mm}}{\\text{s}}',
    'µm/s': '\\frac{\\mu\\text{m}}{\\text{s}}',
    'kg/m³': '\\frac{\\text{kg}}{\\text{m}^3}',
    'kg/m': '\\frac{\\text{kg}}{\\text{m}}',
    'kg/s': '\\frac{\\text{kg}}{\\text{s}}',
    'W/m²': '\\frac{\\text{W}}{\\text{m}^2}',
    'kW/m²': '\\frac{\\text{kW}}{\\text{m}^2}',
    'N/m': '\\frac{\\text{N}}{\\text{m}}',
    'V/m': '\\frac{\\text{V}}{\\text{m}}',
    'kV/m': '\\frac{\\text{kV}}{\\text{m}}',
    'T/m': '\\frac{\\text{T}}{\\text{m}}',
    'C/kg': '\\frac{\\text{C}}{\\text{kg}}',
    'rad/s²': '\\frac{\\text{rad}}{\\text{s}^2}',
    'rad/s': '\\frac{\\text{rad}}{\\text{s}}',
    'GeV/c': '\\frac{\\text{GeV}}{c}',
    'MeV/c': '\\frac{\\text{MeV}}{c}',
    'g/(kN·s)': '\\frac{\\text{g}}{\\text{kN}\\cdot\\text{s}}',
    'g/kNs': '\\frac{\\text{g}}{\\text{kN}\\cdot\\text{s}}',
    'kWh/100 km': '\\frac{\\text{kWh}}{100\\,\\text{km}}',
    'ft/min': '\\frac{\\text{ft}}{\\text{min}}',
    's²/AE³': '\\frac{\\text{s}^2}{\\text{AE}^3}',
    'AE/s': '\\frac{\\text{AE}}{\\text{s}}',
    'J/(kg·K)': '\\frac{\\text{J}}{\\text{kg}\\cdot\\text{K}}',
    'W/(m·K)': '\\frac{\\text{W}}{\\text{m}\\cdot\\text{K}}',
    'W/(m²·K)': '\\frac{\\text{W}}{\\text{m}^2\\cdot\\text{K}}',
    'N/(A·m)': '\\frac{\\text{N}}{\\text{A}\\cdot\\text{m}}',
    'm³/(kg·s²)': '\\frac{\\text{m}^3}{\\text{kg}\\cdot\\text{s}^2}',
  };
  s = s.replace(
    /(^|[\s([,=])(kWh\/100\s*km|m³\/\(kg·s²\)|W\/\(m²·K\)|W\/\(m·K\)|J\/\(kg·K\)|g\/\(kN·s\)|N\/\(A·m\)|s²\/AE³|rad\/s²|rad\/s|kg\/m³|kW\/m²|GeV\/c|MeV\/c|ft\/min|g\/kNs|m\/s³|m\/s²|km\/h|km\/s|cm\/s|mm\/s|µm\/s|kg\/m|kg\/s|W\/m²|kV\/m|C\/kg|AE\/s|m\/s|N\/m|V\/m|T\/m)(?=$|[\s.,;:)\]·!?])/g,
    (_m, lead: string, rawUnit: string) => {
      const norm = rawUnit.replace(/\s+/g, ' ');
      const tex = INLINE_UNIT_TEX[norm];
      return tex ? `${lead}${stash(tex)}` : `${lead}${rawUnit}`;
    }
  );

  // 5. Unicode-subscripted physics variables like v₀, h₀, m₁, m₂, V₁, V₂, R₁, R₂, L₀, t₀ -> KaTeX
  const subDigitMap: Record<string, string> = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4' };
  s = s.replace(
    /(^|[\s([,=·−+-])([A-Za-zαβγλμρτωΦΩ])([₀₁₂₃₄]+)(?=$|[\s.,;:)\]·=<>+\-−×/!?])/g,
    (_m, lead: string, sym: string, digits: string) => {
      const greekMap: Record<string, string> = {
        α: '\\alpha', β: '\\beta', γ: '\\gamma', λ: '\\lambda', μ: '\\mu',
        ρ: '\\rho', τ: '\\tau', ω: '\\omega', Φ: '\\Phi', Ω: '\\Omega',
      };
      const base = greekMap[sym] ?? sym;
      const sub = [...digits].map((d) => subDigitMap[d] ?? d).join('');
      return `${lead}${stash(`${base}_{${sub}}`)}`;
    }
  );

  // 6. Standalone Delta physics quantities (Δt, ΔE, ΔL, Δs, Δv, Δx, Δp, ΔT, ΔU, Δα, Δz, ΔF) -> KaTeX
  s = s.replace(
    /(^|[\s([,=·−+-])Δ([A-Za-zαβγλΦφθ])(?=$|[\s.,;:)\]·=<>+\-−×/!?])/g,
    (_m, lead: string, sym: string) => {
      const greekMap: Record<string, string> = {
        α: '\\alpha', β: '\\beta', γ: '\\gamma', λ: '\\lambda', Φ: '\\Phi', φ: '\\varphi', θ: '\\theta',
      };
      return `${lead}${stash(`\\Delta ${greekMap[sym] ?? sym}`)}`;
    }
  );

  // 7. Standalone negative/squared unit powers like min⁻¹, nm⁻¹, s⁻¹ -> KaTeX
  s = s.replace(
    /(^|[\s([,])(min|nm|cm|mm|m|s|K)([⁻]?[¹²³])(?=$|[\s.,;:)\]·!?])/g,
    (_m, lead: string, u: string, sup: string) => {
      const mSup: Record<string, string> = { '⁻': '-', '¹': '1', '²': '2', '³': '3' };
      const exp = [...sup].map((c) => mSup[c] ?? c).join('');
      return `${lead}${stash(`\\text{${u}}^{${exp}}`)}`;
    }
  );

  // Escape remaining plain text, then restore KaTeX HTML placeholders
  let escaped = escapeHtml(s);
  escaped = escaped.replace(/@@KM(\d+)@@/g, (_m, idxStr: string) => {
    return placeholders[Number(idxStr)] ?? '';
  });
  return escaped;
}

/**
 * Renders prose containing `$...$` (inline LaTeX) and `$$...$$` (display LaTeX)
 * into clean HTML with KaTeX — and catches any stray plain physics subscripts/roots.
 */
export function renderRichMath(text: string): string {
  if (!text) return '';
  const tokens: Array<{ type: 'text' | 'inline' | 'display'; value: string }> = [];
  const rx = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = rx.exec(text)) !== null) {
    if (match.index > lastIdx) {
      tokens.push({ type: 'text', value: text.slice(lastIdx, match.index) });
    }
    if (match[1] !== undefined) {
      tokens.push({ type: 'display', value: match[1].trim() });
    } else if (match[2] !== undefined) {
      tokens.push({ type: 'inline', value: match[2].trim() });
    }
    lastIdx = rx.lastIndex;
  }
  if (lastIdx < text.length) {
    tokens.push({ type: 'text', value: text.slice(lastIdx) });
  }

  return tokens
    .map((tok) => {
      if (tok.type === 'display') return katexToHtml(tok.value, true);
      if (tok.type === 'inline') return katexToHtml(tok.value, false);
      return renderPlainSegmentWithAutoMath(tok.value);
    })
    .join('');
}

/**
 * Formats a physical value in German scientific notation (`a,bc · 10^n`) suitable for
 * scientific calculators (WTR), returning both KaTeX LaTeX and HTML.
 */
export function formatScientificGerman(
  val: number,
  sigFigs = 3
): { latex: string; html: string; plain: string } {
  if (!Number.isFinite(val)) {
    return { latex: '\\text{—}', html: '—', plain: '—' };
  }
  if (val === 0) {
    return { latex: '0', html: katexToHtml('0'), plain: '0' };
  }
  const abs = Math.abs(val);
  if (abs >= 0.01 && abs < 10000) {
    const str = Number(val.toPrecision(sigFigs)).toString().replace('.', ',');
    const latex = str.replace(',', '{,}');
    return { latex, html: katexToHtml(latex), plain: str };
  }
  const exp = Math.floor(Math.log10(abs));
  const mant = val / Math.pow(10, exp);
  const mantStr = mant.toFixed(Math.max(0, sigFigs - 1)).replace('.', ',');
  const latex = `${mantStr.replace(',', '{,}')} \\cdot 10^{${exp}}`;
  return {
    latex,
    html: katexToHtml(latex),
    plain: `${mantStr} · 10^${exp}`,
  };
}
