/**
 * Precision 2D Canvas Mathematical Typography Helper.
 * Renders real lowered subscripts (`U_C`, `F_{el}`, `E_kin,max`), raised superscripts (`10^{-3}`, `v^2`),
 * and optional vector arrows cleanly on HTML5 Canvas (GraphCanvas & Stage2D) so raw underscores NEVER appear.
 */

interface MathRun {
  text: string;
  kind: 'normal' | 'sub' | 'sup';
  vector?: boolean;
}

function parseMathRuns(raw: string): MathRun[] {
  // Strip outer $ if passed in
  const s = raw.replace(/^\$|\$$/g, '');
  const runs: MathRun[] = [];
  let i = 0;

  while (i < s.length) {
    // Handle \vec{X}
    if (s.startsWith('\\vec{', i)) {
      const end = s.indexOf('}', i + 5);
      if (end !== -1) {
        runs.push({ text: s.slice(i + 5, end), kind: 'normal', vector: true });
        i = end + 1;
        continue;
      }
    }

    // Subscript `_{...}` or `_token`
    if (s[i] === '_' && i + 1 < s.length) {
      if (s[i + 1] === '{') {
        const end = s.indexOf('}', i + 2);
        if (end !== -1) {
          const inner = s.slice(i + 2, end).replace(/\\text\{([^}]*)\}/g, '$1');
          runs.push({ text: inner, kind: 'sub' });
          i = end + 1;
          continue;
        }
      } else {
        const m = s.slice(i + 1).match(/^(kin,max|el|mag|kin|pot|ind|ges|Spann|Luft|Wien|max|min|eff|res|Ph|Spule|1\/2|∥|⊥|[A-Za-z0-9,]{1,4})/);
        if (m) {
          runs.push({ text: m[1], kind: 'sub' });
          i += 1 + m[1].length;
          continue;
        }
      }
    }

    // Superscript `^{...}` or `^token`
    if (s[i] === '^' && i + 1 < s.length) {
      if (s[i + 1] === '{') {
        const end = s.indexOf('}', i + 2);
        if (end !== -1) {
          runs.push({ text: s.slice(i + 2, end), kind: 'sup' });
          i = end + 1;
          continue;
        }
      } else {
        const m = s.slice(i + 1).match(/^([+-]?\d+|[a-zA-Z])/);
        if (m) {
          runs.push({ text: m[1], kind: 'sup' });
          i += 1 + m[1].length;
          continue;
        }
      }
    }

    // Regular character run until next special token
    let j = i + 1;
    while (j < s.length && s[j] !== '_' && s[j] !== '^' && !s.startsWith('\\vec{', j)) {
      j++;
    }
    runs.push({ text: s.slice(i, j), kind: 'normal' });
    i = j;
  }

  return runs;
}

export function measureMathText(
  ctx: CanvasRenderingContext2D,
  text: string,
  baseFont: string,
  baseSizePx: number
): number {
  const runs = parseMathRuns(text);
  const subFont = baseFont.replace(/(\d+(?:\.\d+)?)px/, `${(baseSizePx * 0.74).toFixed(1)}px`);
  let total = 0;
  for (const r of runs) {
    ctx.font = r.kind === 'normal' ? baseFont : subFont;
    total += ctx.measureText(r.text).width;
  }
  ctx.font = baseFont;
  return total;
}

export function drawMathText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  baseFont: string,
  baseSizePx: number,
  align: CanvasTextAlign = 'left'
): void {
  const runs = parseMathRuns(text);
  const subFont = baseFont.replace(/(\d+(?:\.\d+)?)px/, `${(baseSizePx * 0.74).toFixed(1)}px`);
  const totalW = measureMathText(ctx, text, baseFont, baseSizePx);

  let curX = x;
  if (align === 'center') curX -= totalW * 0.5;
  else if (align === 'right' || align === 'end') curX -= totalW;

  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';

  for (const r of runs) {
    ctx.font = r.kind === 'normal' ? baseFont : subFont;
    const dy = r.kind === 'sub' ? baseSizePx * 0.28 : r.kind === 'sup' ? -baseSizePx * 0.34 : 0;
    const w = ctx.measureText(r.text).width;
    ctx.fillText(r.text, curX, y + dy);
    if (r.vector) {
      const arrowY = y - baseSizePx * 0.62;
      ctx.save();
      ctx.strokeStyle = ctx.fillStyle as string;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(curX, arrowY);
      ctx.lineTo(curX + w, arrowY);
      ctx.lineTo(curX + w - 2.5, arrowY - 2);
      ctx.moveTo(curX + w, arrowY);
      ctx.lineTo(curX + w - 2.5, arrowY + 2);
      ctx.stroke();
      ctx.restore();
    }
    curX += w;
  }

  ctx.font = baseFont;
  ctx.textAlign = prevAlign;
}
