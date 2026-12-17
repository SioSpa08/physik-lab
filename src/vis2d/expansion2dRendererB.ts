import { ACCENTS } from '../design/tokens';
import type { Expansion2DSpec } from '../physics/simulations/expansionTypes';
import { drawMathText } from './canvasMath';
import { renderExpansion2DA } from './expansion2dRendererA';
import { renderExpansion2DC } from './expansion2dRendererC';

type GpuFluidMod = typeof import('./gpuFluid2d');
let gpuFluidB: GpuFluidMod | null = null;
let gpuFluidBLoading = false;

function getGpuFluidB(): GpuFluidMod | null {
  if (gpuFluidB) return gpuFluidB;
  if (!gpuFluidBLoading) {
    gpuFluidBLoading = true;
    void import('./gpuFluid2d').then((m) => {
      gpuFluidB = m;
    });
  }
  return null;
}
import {
  drawEnergySankeyPanel,
  drawFlowStreamlines,
  drawOscilloscopePanel,
  drawSpectrometerBar,
  drawSwissCard,
  drawVecArrow,
  MONO_SM,
  MONO_XS,
  type Palette,
} from './instruments2d';

export function renderExpansion2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: Expansion2DSpec,
  t: Palette
): void {
  if (renderExpansion2DA(ctx, w, h, spec, t)) return;
  if (renderExpansion2DC(ctx, w, h, spec, t)) return;

  const x0 = 24;
  const y0 = 78;
  const iw = Math.max(200, w - 48);
  const ih = Math.max(120, h - 128);

  switch (spec.variant) {
    case 'exoplanet2d': {
      const d = spec.exoplanet2d;
      if (!d) return;
      const topH = ih * 0.5;
      // Top: Transit Light Curve
      drawSwissCard(ctx, x0, y0, iw, topH - 6, t, ACCENTS.electric.hex);
      ctx.fillStyle = t.textPrimary;
      drawMathText(
        ctx,
        `Transit-Lichtkurve (ΔF/F = ${(d.transitDepthPpm / 10000).toFixed(2).replace('.', ',')} % · i = ${d.inclinationDeg}°)`,
        x0 + 12,
        y0 + 18,
        MONO_SM,
        10,
        'left'
      );
      const padL = 44;
      const gw = iw - padL - 20;
      const gh = topH - 42;
      const minFlux = Math.min(99.2, ...d.lightCurve.map((p) => p[1])) - 0.1;
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      d.lightCurve.forEach(([ph, flux], idx) => {
        const px = x0 + padL + ph * gw;
        const py = y0 + 28 + ((100.1 - flux) / Math.max(0.5, 100.1 - minFlux)) * gh;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      // Live phase cursor
      const curX = x0 + padL + d.phase * gw;
      ctx.strokeStyle = ACCENTS.lorentz.hex;
      ctx.beginPath();
      ctx.moveTo(curX, y0 + 26);
      ctx.lineTo(curX, y0 + topH - 12);
      ctx.stroke();

      // Bottom: Doppler Radial Velocity Curve via Oscilloscope Instrument!
      drawOscilloscopePanel(ctx, x0, y0 + topH + 2, iw, ih - topH - 2, t, {
        title: `Doppler-Radialgeschwindigkeit v_rad (K = ${d.rvAmpMs.toFixed(1).replace('.', ',')} m/s)`,
        ch1Label: 'v_rad(Phase)',
        ch1Color: ACCENTS.lorentz.hex,
        ch1Sample: (u) => Math.sin((u - 0.5) * 2 * Math.PI),
        sampleDots: [{ u: d.phase, v: Math.sin((d.phase - 0.5) * 2 * Math.PI), color: ACCENTS.electric.hex }],
      });
      return;
    }

    case 'swingbyLagrange': {
      const d = spec.swingbyLagrange;
      if (!d) return;
      drawSwissCard(ctx, x0, y0, iw, ih, t, ACCENTS.magnetic.hex);
      const cx = x0 + iw * 0.5;
      const cy = y0 + ih * 0.54;
      if (d.mode === 'swingby') {
        // Planet (Jupiter) moving upward/right + hyperbolic spacecraft flyby trajectory!
        ctx.fillStyle = ACCENTS.electric.hex;
        ctx.beginPath();
        ctx.arc(cx, cy - 18, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = t.textPrimary;
        drawMathText(ctx, 'Jupiter (v_P)', cx, cy - 48, MONO_XS, 9.5, 'center');
        drawVecArrow(ctx, cx + 26, cy - 18, cx + 82, cy - 18, ACCENTS.electric.hex, 2.2);

        // Hyperbolic trajectory
        ctx.strokeStyle = ACCENTS.motion.hex;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        d.trajPts.forEach(([tx, ty], i) => {
          const px = cx + tx * (iw * 0.44);
          const py = cy + ty * (ih * 0.42);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();

        // Moving spacecraft probe dot along trajectory
        const idx = Math.floor(((d.time * 0.35) % 1) * (d.trajPts.length - 1));
        const pt = d.trajPts[idx] ?? [0, 0];
        ctx.fillStyle = ACCENTS.lorentz.hex;
        ctx.beginPath();
        ctx.arc(cx + pt[0] * (iw * 0.44), cy + pt[1] * (ih * 0.42), 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = t.textPrimary;
        drawMathText(
          ctx,
          `${d.frame === 'sun' ? 'Sonnensystem' : 'Planetensystem'}: v_ein = ${d.vInKms.toFixed(1).replace('.', ',')} km/s → v_aus = ${d.vOutKms.toFixed(1).replace('.', ',')} km/s`,
          x0 + 14,
          y0 + 20,
          MONO_SM,
          10,
          'left'
        );
      } else {
        // Rotating Sun-Earth Lagrange Points L1..L5 with Roche contours
        const rOrb = Math.min(iw * 0.32, ih * 0.36);
        ctx.strokeStyle = t.borderStrong;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(cx, cy, rOrb, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // Sun & Earth
        ctx.fillStyle = ACCENTS.electric.hex;
        ctx.beginPath();
        ctx.arc(cx, cy, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = ACCENTS.magnetic.hex;
        ctx.beginPath();
        ctx.arc(cx + rOrb, cy, 9, 0, Math.PI * 2);
        ctx.fill();
        const lPts: Array<[1 | 2 | 3 | 4 | 5, number, number, string]> = [
          [1, cx + rOrb * 0.78, cy, 'L1'],
          [2, cx + rOrb * 1.22, cy, 'L2 (JWST)'],
          [3, cx - rOrb, cy, 'L3'],
          [4, cx + rOrb * 0.5, cy - rOrb * 0.866, 'L4 (stabil)'],
          [5, cx + rOrb * 0.5, cy + rOrb * 0.866, 'L5 (stabil)'],
        ];
        for (const [id, lx, ly, lab] of lPts) {
          const active = d.selectedL === id;
          ctx.fillStyle = active ? ACCENTS.motion.hex : ACCENTS.lorentz.hex;
          ctx.beginPath();
          ctx.arc(lx, ly, active ? 7 : 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = active ? ACCENTS.motion.hex : t.textSecondary;
          drawMathText(ctx, lab, lx, ly - 10, MONO_XS, 9.5, 'center');
        }
        ctx.fillStyle = t.textPrimary;
        drawMathText(ctx, `Lagrange-System Sonne–Erde (Aktiver Punkt: L${d.selectedL})`, x0 + 14, y0 + 20, MONO_SM, 10, 'left');
      }
      return;
    }

    case 'tidesRoche': {
      const d = spec.tidesRoche;
      if (!d) return;
      drawSwissCard(ctx, x0, y0, iw, ih, t, d.disrupted ? ACCENTS.lorentz.hex : ACCENTS.magnetic.hex);
      const px = x0 + iw * 0.24;
      const cy = y0 + ih * 0.54;
      const rP = Math.min(iw * 0.08, ih * 0.16);
      const pxPerRe = (iw * 0.62) / 8.0;

      // Roche limit dashed arc!
      ctx.strokeStyle = ACCENTS.lorentz.hex;
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, cy, d.rocheRe * pxPerRe, -0.7, 0.7);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = ACCENTS.lorentz.hex;
      drawMathText(ctx, `Roche-Grenze (${d.rocheRe.toFixed(2).replace('.', ',')} R_P)`, px + d.rocheRe * pxPerRe + 6, cy - 48, MONO_XS, 9.5, 'left');

      // Planet with symmetrical tidal bulges on near & far sides!
      ctx.fillStyle = 'rgba(76, 168, 224, 0.28)';
      ctx.beginPath();
      ctx.ellipse(px, cy, rP * (1.18 + Math.min(0.35, 0.9 / d.distRe)), rP * 0.95, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ACCENTS.magnetic.hex;
      ctx.beginPath();
      ctx.arc(px, cy, rP, 0, Math.PI * 2);
      ctx.fill();

      // Differential tidal acceleration arrows on Planet (outward on near & far, inward at poles!)
      drawVecArrow(ctx, px + rP, cy, px + rP + 26, cy, ACCENTS.electric.hex, 2);
      drawVecArrow(ctx, px - rP, cy, px - rP - 26, cy, ACCENTS.electric.hex, 2);
      drawVecArrow(ctx, px, cy - rP - 18, px, cy - rP - 2, ACCENTS.electric.hex, 1.6);
      drawVecArrow(ctx, px, cy + rP + 18, px, cy + rP + 2, ACCENTS.electric.hex, 1.6);

      // Moon (intact OR shattered into planetary ring fragments!)
      const mx = px + d.distRe * pxPerRe;
      if (d.disrupted) {
        for (let k = -9; k <= 9; k++) {
          const ang = k * 0.09 + d.time * 0.4;
          const fx = px + Math.cos(ang) * d.distRe * pxPerRe;
          const fy = cy + Math.sin(ang) * d.distRe * pxPerRe * 0.72;
          ctx.fillStyle = k % 2 === 0 ? ACCENTS.electric.hex : ACCENTS.lorentz.hex;
          ctx.beginPath();
          ctx.arc(fx, fy, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = ACCENTS.lorentz.hex;
        drawMathText(ctx, 'Mond zerrissen → Ringsystem!', mx, cy + 36, MONO_SM, 10, 'center');
      } else {
        ctx.fillStyle = t.textSecondary;
        ctx.beginPath();
        ctx.ellipse(mx, cy, 17, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = t.textPrimary;
        drawMathText(ctx, `Mond (d = ${d.distRe.toFixed(1).replace('.', ',')} R_P)`, mx, cy + 28, MONO_XS, 9.5, 'center');
      }
      return;
    }

    case 'supersonic': {
      const d = spec.supersonic;
      if (!d) return;
      drawSwissCard(ctx, x0, y0, iw, ih, t, d.regime === 'supersonic' ? ACCENTS.electric.hex : ACCENTS.magnetic.hex);
      const cx = x0 + iw * 0.34;
      const cy = y0 + ih * 0.52;

      // Background Schlieren streamlines (Instrument 4!)
      drawFlowStreamlines(ctx, x0 + 8, y0 + 26, iw - 16, ih - 34, {
        rows: 9,
        time: d.time,
        speedScale: d.mach * 1.4,
        color: ACCENTS.magnetic.hex,
        deflectY: (u, rowNorm) => (u > 0.32 ? Math.sign(rowNorm || 1) * Math.exp(-Math.pow((u - 0.4) * 5, 2)) * 14 : 0),
        turbulence: d.regime === 'transonic' ? 0.55 : 0.15,
      });

      // Mach shock cones when M >= 1!
      if (d.mach >= 1.0) {
        const muRad = (d.machAngleDeg * Math.PI) / 180;
        const coneLen = iw * 0.56;
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(cx - 28, cy);
        ctx.lineTo(cx - 28 + Math.cos(muRad) * coneLen, cy - Math.sin(muRad) * coneLen);
        ctx.moveTo(cx - 28, cy);
        ctx.lineTo(cx - 28 + Math.cos(muRad) * coneLen, cy + Math.sin(muRad) * coneLen);
        ctx.stroke();
        // Secondary trailing shock wave
        ctx.strokeStyle = ACCENTS.electric.hex;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx + 42, cy);
        ctx.lineTo(cx + 42 + Math.cos(muRad) * coneLen * 0.78, cy - Math.sin(muRad) * coneLen * 0.78);
        ctx.moveTo(cx + 42, cy);
        ctx.lineTo(cx + 42 + Math.cos(muRad) * coneLen * 0.78, cy + Math.sin(muRad) * coneLen * 0.78);
        ctx.stroke();
        ctx.restore();
      }

      // Wing planform silhouette (Straight / Swept / Delta)
      ctx.fillStyle = t.textPrimary;
      ctx.beginPath();
      if (d.wingType === 'delta') {
        ctx.moveTo(cx - 28, cy);
        ctx.lineTo(cx + 42, cy - 48);
        ctx.lineTo(cx + 42, cy + 48);
      } else if (d.wingType === 'swept') {
        ctx.moveTo(cx - 24, cy - 6);
        ctx.lineTo(cx + 34, cy - 56);
        ctx.lineTo(cx + 48, cy - 50);
        ctx.lineTo(cx + 12, cy);
        ctx.lineTo(cx + 48, cy + 50);
        ctx.lineTo(cx + 34, cy + 56);
        ctx.lineTo(cx - 24, cy + 6);
      } else {
        ctx.rect(cx - 12, cy - 58, 28, 116);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = t.textPrimary;
      drawMathText(
        ctx,
        `Schlieren-Kanal: M = ${d.mach.toFixed(2).replace('.', ',')} · ${d.mach > 1 ? `Mach-Kegel μ = ${d.machAngleDeg.toFixed(1).replace('.', ',')}°` : 'Unterschall (kein Kegel)'} · c_W = ${d.cdWave.toFixed(3).replace('.', ',')}`,
        x0 + 14,
        y0 + 20,
        MONO_SM,
        10,
        'left'
      );
      return;
    }

    case 'flightStability': {
      const d = spec.flightStability;
      if (!d) return;
      drawSwissCard(ctx, x0, y0, iw, ih, t, d.stable ? ACCENTS.motion.hex : ACCENTS.lorentz.hex);
      const cx = x0 + iw * 0.5;
      const cy = y0 + ih * 0.52;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((-d.pitchDeg * Math.PI) / 180);

      // Fuselage side profile + Wing + Horizontal Stabilizer
      ctx.fillStyle = t.borderStrong;
      ctx.beginPath();
      ctx.ellipse(0, 0, iw * 0.3, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      // Wing chord reference bar
      const chordW = iw * 0.22;
      const wingX0 = -chordW * 0.45;
      ctx.fillStyle = ACCENTS.magnetic.hex;
      ctx.fillRect(wingX0, -6, chordW, 12);
      // Tailplane (trimmed!)
      ctx.fillStyle = ACCENTS.electric.hex;
      ctx.fillRect(iw * 0.22, -4 + d.trimDeg * 0.4, 34, 6);

      // CG marker (draggable!) & Neutral Point NP marker!
      const cgX = wingX0 + (d.cgPctMac / 100) * chordW;
      const npX = wingX0 + (d.npPctMac / 100) * chordW;
      drawVecArrow(ctx, cgX, 0, cgX, 58, ACCENTS.neutral.hex, 2.4);
      drawVecArrow(ctx, npX, 0, npX, -58, ACCENTS.motion.hex, 2.4);
      ctx.fillStyle = ACCENTS.electric.hex;
      ctx.beginPath();
      ctx.arc(cgX, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ACCENTS.magnetic.hex;
      ctx.beginPath();
      ctx.arc(npX, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ACCENTS.electric.hex;
      drawMathText(ctx, `CG (${d.cgPctMac}%)`, cgX, 72, MONO_XS, 9.5, 'center');
      ctx.fillStyle = ACCENTS.magnetic.hex;
      drawMathText(ctx, `NP (${d.npPctMac}%)`, npX, -64, MONO_XS, 9.5, 'center');
      ctx.restore();

      ctx.fillStyle = t.textPrimary;
      drawMathText(
        ctx,
        `Stabilitätsmaß SM = NP − CG = ${d.staticMarginPct >= 0 ? '+' : ''}${d.staticMarginPct.toFixed(0)} % MAC · θ = ${d.pitchDeg.toFixed(1).replace('.', ',')}°`,
        x0 + 14,
        y0 + 20,
        MONO_SM,
        10,
        'left'
      );
      return;
    }

    case 'turbofanTs': {
      const d = spec.turbofanTs;
      if (!d) return;
      const plateW = iw * 0.65;
      const rightX = x0 + plateW + 8;
      const rightW = iw - plateW - 8;

      const eType = d.engineType ?? 'turbofan';
      const eTitleMap: Record<string, string> = {
        turbofan: 'FIG · TURBOFAN-PRÜFKAMMER (MANTELSTROM)',
        turbojet: 'FIG · TURBOJET-PRÜFKAMMER (EINSTROM + NACHBRENNER)',
        turboprop: 'FIG · TURBOPROP-PRÜFKAMMER (PROPELLER-TURBINE)',
        ramjet: 'FIG · RAMJET-PRÜFKAMMER (STAUSTRAHL OHNE SCHAUFELN)',
        scramjet: 'FIG · SCRAMJET-PRÜFKAMMER (ÜBERSCHALL-VERBRENNUNG)',
      };
      // Left 65%: Interactive Anatomy Engine Cutaway inside Air Test-Chamber (Luftkammer)
      drawSwissCard(ctx, x0, y0, plateW, ih, t, ACCENTS.electric.hex);
      ctx.fillStyle = t.textMuted;
      drawMathText(ctx, eTitleMap[eType] ?? eTitleMap.turbofan, x0 + 12, y0 + 16, MONO_XS, 8.2, 'left');
      drawMathText(
        ctx,
        `F = ${d.thrustKn.toFixed(0)} kN · BPR = ${d.bypassRatio.toFixed(1).replace('.', ',')}:1`,
        x0 + plateW - 12,
        y0 + 16,
        MONO_XS,
        8.5,
        'right'
      );

      const cx0 = x0 + 22;
      const cw = plateW - 44;
      const cy = y0 + ih * 0.45;
      const chH = ih * 0.30;

      // Air Test-Chamber outer borosilicate walls + mm calibration ticks
      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(cx0, cy - chH, cw, chH * 2);
      ctx.strokeStyle = t.borderHairline;
      ctx.lineWidth = 0.8;
      for (let i = 1; i < 24; i++) {
        const tx = cx0 + (i / 24) * cw;
        const tickLen = i % 4 === 0 ? 5 : 2.5;
        ctx.beginPath();
        ctx.moveTo(tx, cy - chH);
        ctx.lineTo(tx, cy - chH + tickLen);
        ctx.moveTo(tx, cy + chH);
        ctx.lineTo(tx, cy + chH - tickLen);
        ctx.stroke();
      }

      // Dynamic nacelle & core geometry driven by bypassRatio & throttlePct
      const engX0 = cx0 + cw * 0.14;
      const engW = cw * 0.66;
      const outerH = chH * (0.48 + Math.min(0.38, d.bypassRatio * 0.031));
      const coreH = chH * 0.25;
      const fanAng = d.fanAngle ?? 0;

      // Calm, readable intake & bypass streamlines (never obscuring geometry)
      const phase = ((fanAng * 12) % 28);
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = ACCENTS.magnetic.hex;
      ctx.lineWidth = 1.05;
      ctx.setLineDash([6, 7]);
      ctx.lineDashOffset = -phase;
      for (const frac of [-0.72, -0.45, 0.45, 0.72]) {
        const sy = cy + outerH * frac;
        ctx.beginPath();
        ctx.moveTo(cx0 + 4, sy);
        ctx.lineTo(engX0 + engW * 0.92, sy);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();

      if (eType === 'ramjet' || eType === 'scramjet') {
        // Supersonic Ramjet / Scramjet: outer duct + spike/wedge cone (no rotating compressor/turbine!)
        ctx.fillStyle = t.bgElevated;
        ctx.strokeStyle = t.borderStrong;
        ctx.lineWidth = 1.2;
        ctx.fillRect(engX0, cy - coreH * 1.25, engW * 0.85, coreH * 0.35);
        ctx.strokeRect(engX0, cy - coreH * 1.25, engW * 0.85, coreH * 0.35);
        ctx.fillRect(engX0, cy + coreH * 0.9, engW * 0.85, coreH * 0.35);
        ctx.strokeRect(engX0, cy + coreH * 0.9, engW * 0.85, coreH * 0.35);
        // Inlet shock spike / wedge
        ctx.fillStyle = ACCENTS.magnetic.hex;
        ctx.beginPath();
        ctx.moveTo(engX0 - 16, cy);
        ctx.lineTo(engX0 + engW * 0.25, cy - (eType === 'scramjet' ? coreH * 0.55 : coreH * 0.45));
        ctx.lineTo(engX0 + engW * 0.25, cy + (eType === 'scramjet' ? 0 : coreH * 0.45));
        ctx.closePath();
        ctx.fill();
      } else {
        // Nacelle outer cowl (Turbofan wide bypass, Turbojet/Turboprop slim core)
        if (eType === 'turbofan') {
          ctx.fillStyle = t.bgElevated;
          ctx.strokeStyle = t.borderStrong;
          ctx.lineWidth = 1.2;
          ctx.fillRect(engX0, cy - outerH, engW * 0.78, outerH - coreH * 1.15);
          ctx.strokeRect(engX0, cy - outerH, engW * 0.78, outerH - coreH * 1.15);
          ctx.fillRect(engX0, cy + coreH * 1.15, engW * 0.78, outerH - coreH * 1.15);
          ctx.strokeRect(engX0, cy + coreH * 1.15, engW * 0.78, outerH - coreH * 1.15);
        }

        // Rotating Front Fan (Turbofan) or Large External Propeller (Turboprop)
        const fanX = engX0 + engW * 0.08;
        ctx.strokeStyle = t.textPrimary;
        ctx.lineWidth = eType === 'turboprop' ? 2.2 : 1.6;
        const bladeSpan = eType === 'turboprop' ? chH * 0.92 : outerH * 0.25;
        for (let b = -3; b <= 3; b++) {
          const yOff = (eType === 'turboprop' ? (b / 3) * bladeSpan : b * bladeSpan) + Math.sin(fanAng + b) * 3;
          ctx.beginPath();
          ctx.moveTo(fanX - 3, cy + yOff);
          ctx.lineTo(fanX + 4, cy + yOff * 0.92);
          ctx.stroke();
        }
      }

      const fanX = engX0 + engW * 0.08;
      // Multi-stage Compressor (blue-steel ramp) — skipped for Ramjet/Scramjet
      const compX = engX0 + engW * 0.22;
      const compW = engW * 0.24;
      if (eType !== 'ramjet' && eType !== 'scramjet') {
        ctx.fillStyle = ACCENTS.magnetic.hex;
        ctx.globalAlpha = 0.22;
        ctx.fillRect(compX, cy - coreH, compW, coreH * 2);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = ACCENTS.magnetic.hex;
        ctx.strokeRect(compX, cy - coreH, compW, coreH * 2);
      }

      // Annular Combustor with dynamic incandescent flame core
      const combX = engX0 + engW * 0.48;
      const combW = engW * 0.16;
      const flameAlpha = 0.25 + (d.throttlePct / 100) * 0.55;
      ctx.fillStyle = ACCENTS.electric.hex;
      ctx.globalAlpha = flameAlpha;
      ctx.fillRect(combX, cy - coreH * 0.85, combW, coreH * 1.7);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = ACCENTS.lorentz.hex;
      ctx.strokeRect(combX, cy - coreH * 0.85, combW, coreH * 1.7);

      // Turbine + Core Exhaust Nozzle & Plume
      const turbX = engX0 + engW * 0.66;
      const turbW = engW * 0.16;
      ctx.fillStyle = t.bgElevated;
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.fillRect(turbX, cy - coreH * 0.75, turbW, coreH * 1.5);
      ctx.strokeRect(turbX, cy - coreH * 0.75, turbW, coreH * 1.5);

      const plumeLen = cw * (0.08 + (d.throttlePct / 100) * 0.12);
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 2.0;
      ctx.setLineDash([7, 4]);
      ctx.lineDashOffset = -phase * 1.4;
      ctx.beginPath();
      ctx.moveTo(turbX + turbW, cy);
      ctx.lineTo(turbX + turbW + plumeLen, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Active Station Bracket & Live Station Readout
      const activeIdx = d.activeStage ?? 3;
      const stations = [
        { name: '1 Einlauf', x: engX0, val: `v₀ = ${d.vInMs.toFixed(0)} m/s` },
        { name: '2 Fan / Bypass', x: fanX, val: `ṁ_B = ${(d.mBypass ?? 0).toFixed(0)} kg/s` },
        { name: '3 Verdichter', x: compX + compW * 0.5, val: `OPR ${d.pressureRatio.toFixed(0)}:1` },
        { name: '4 Brennkammer', x: combX + combW * 0.5, val: `T₃ = ${d.tCombK.toFixed(0)} K` },
        { name: '5 Turbine', x: turbX + turbW * 0.5, val: `ṁ_K = ${(d.mCore ?? 0).toFixed(0)} kg/s` },
        { name: '6 Düse', x: turbX + turbW + 8, val: `v_a = ${(d.vCoreExit ?? d.vExitMs).toFixed(0)} m/s` },
      ];
      const st = stations[activeIdx] ?? stations[3];
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(st.x, cy - chH - 4);
      ctx.lineTo(st.x, cy + chH + 4);
      ctx.stroke();
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `${st.name} · ${st.val}`, x0 + 12, y0 + ih - 24, MONO_XS, 8.5, 'left');

      // Interactive Throttle Rail
      const railX = x0 + plateW * 0.48;
      const railW = plateW * 0.48 - 12;
      const railY = y0 + ih - 14;
      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(railX, railY);
      ctx.lineTo(railX + railW, railY);
      ctx.stroke();
      const knobX = railX + ((d.throttlePct - 20) / 80) * railW;
      ctx.fillStyle = ACCENTS.electric.hex;
      ctx.fillRect(knobX - 4, railY - 5, 8, 10);
      ctx.fillStyle = t.textMuted;
      drawMathText(ctx, `Schub ${d.throttlePct.toFixed(0)} %`, railX - 6, railY + 3, MONO_XS, 8, 'right');

      // Right 35%: Compact Joule-Brayton T-s Diagram (top) + Telemetry (bottom)
      const topH = ih * 0.52 - 4;
      drawSwissCard(ctx, rightX, y0, rightW, topH, t, ACCENTS.electric.hex);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, 'Joule-Brayton T-s', rightX + 10, y0 + 16, MONO_XS, 9, 'left');
      const gx = rightX + 26;
      const gy = y0 + topH - 18;
      const gw = rightW - 42;
      const gh = topH - 42;
      const p1 = [gx + gw * 0.1, gy - gh * 0.1];
      const p2 = [gx + gw * 0.24, gy - gh * (0.28 + (d.pressureRatio / 45) * 0.22)];
      const p3 = [gx + gw * 0.78, gy - gh * (0.45 + ((d.tCombK - 900) / 1000) * 0.48)];
      const p4 = [gx + gw * 0.88, gy - gh * 0.32];
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.fillStyle = 'rgba(229, 160, 36, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.lineTo(p3[0], p3[1]);
      ctx.lineTo(p4[0], p4[1]);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      drawEnergySankeyPanel(ctx, rightX, y0 + topH + 8, rightW, ih - topH - 8, t, {
        title: 'Schub- & Verbrauchsbilanz',
        totalLabel: `BPR ${d.bypassRatio.toFixed(1).replace('.', ',')}:1`,
        items: [
          { label: 'Gesamtschub F', value: d.thrustKn, max: 320, unit: 'kN', accent: 'motion' },
          { label: 'Verdichtung OPR', value: d.pressureRatio, max: 45, unit: ':1', accent: 'magnetic' },
          { label: 'Abgastempo v_eff', value: d.vExitMs, max: 650, unit: 'm/s', accent: 'electric' },
          { label: 'Verbrauch TSFC', value: d.tsfc, max: 30, unit: 'g/kNs', accent: 'lorentz' },
        ],
      });
      return;
    }

    case 'venturi': {
      const d = spec.venturi;
      if (!d) return;
      drawSwissCard(ctx, x0, y0, iw, ih, t, d.cavitation ? ACCENTS.lorentz.hex : ACCENTS.magnetic.hex);
      const pipeCy = y0 + ih * 0.68;
      const r1 = ih * 0.22;
      const r2 = Math.max(14, r1 * (d.d2Cm / d.d1Cm));
      const px0 = x0 + 26;
      const px1 = x0 + iw - 26;
      const midX = (px0 + px1) * 0.5;
      const neckHalf = iw * 0.14;

      // Live WebGL2 GPU Navier-Stokes Venturi flow + pressure field
      const gfVent = getGpuFluidB();
      const gpuVent = gfVent
        ? gfVent.renderGpuFluid2D({
            obstacle: {
              kind: 'venturi',
              r1Norm: 0.44,
              r2Norm: Math.max(0.12, 0.44 * (d.d2Cm / d.d1Cm)),
            },
            flowSpeed: Math.max(0.45, Math.min(1.8, d.v2Ms * 0.25)),
            vorticity: d.cavitation ? 14 : 4.5,
            lightTheme: !['#0C0B09', '#090A0C', '#0A0A0B'].includes(t.bgCanvas.toUpperCase()),
            simKey: 'fluid-venturi',
          })
        : null;
      if (gpuVent) {
        ctx.save();
        ctx.drawImage(gpuVent, px0, pipeCy - r1, px1 - px0, r1 * 2);
        ctx.restore();
      }

      // Animated water streamlines squeezing through the Venturi throat (Instrument 4!)
      drawFlowStreamlines(ctx, px0, pipeCy - r1, px1 - px0, r1 * 2, {
        rows: gpuVent ? 5 : 7,
        time: d.time,
        speedScale: Math.min(4, d.v2Ms * 0.55),
        color: ACCENTS.magnetic.hex,
        deflectY: (u, rowNorm) => {
          const squeeze = Math.exp(-Math.pow((u - 0.5) * 4.2, 2));
          return -rowNorm * (r1 - r2) * squeeze * 0.85;
        },
      });

      // Pipe upper & lower contour walls
      ctx.strokeStyle = t.textPrimary;
      ctx.lineWidth = 2.6;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(px0, pipeCy + s * r1);
        ctx.lineTo(midX - neckHalf * 1.4, pipeCy + s * r1);
        ctx.bezierCurveTo(midX - neckHalf, pipeCy + s * r1, midX - neckHalf * 0.7, pipeCy + s * r2, midX, pipeCy + s * r2);
        ctx.bezierCurveTo(midX + neckHalf * 0.7, pipeCy + s * r2, midX + neckHalf, pipeCy + s * r1, midX + neckHalf * 1.4, pipeCy + s * r1);
        ctx.lineTo(px1, pipeCy + s * r1);
        ctx.stroke();
      }

      // Two vertical Pitot/Piezometer pressure columns showing static pressure head h ~ p/(ρg)!
      const drawTube = (tx: number, topBaseY: number, pKpa: number, label: string, color: string) => {
        const maxTubeH = ih * 0.44;
        const fillH = Math.max(6, (pKpa / 250) * maxTubeH);
        ctx.strokeStyle = t.borderStrong;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(tx - 12, topBaseY - maxTubeH, 24, maxTubeH);
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.65;
        ctx.fillRect(tx - 10, topBaseY - fillH, 20, fillH);
        ctx.globalAlpha = 1;
        ctx.fillStyle = t.textPrimary;
        drawMathText(ctx, `${label}: ${pKpa.toFixed(1).replace('.', ',')} kPa`, tx, topBaseY - maxTubeH - 6, MONO_XS, 9.5, 'center');
      };
      drawTube(px0 + iw * 0.16, pipeCy - r1, d.p1Kpa, 'p₁', ACCENTS.magnetic.hex);
      drawTube(midX, pipeCy - r2, d.p2Kpa, 'p₂', d.cavitation ? ACCENTS.lorentz.hex : ACCENTS.electric.hex);
      return;
    }

    case 'reynolds': {
      const d = spec.reynolds;
      if (!d) return;
      drawSwissCard(ctx, x0, y0, iw, ih, t, d.turbulent ? ACCENTS.lorentz.hex : ACCENTS.motion.hex);
      const cx = x0 + iw * 0.34;
      const cy = y0 + ih * 0.52;
      const gfRey = getGpuFluidB();
      const gpuRey = gfRey
        ? gfRey.renderGpuFluid2D({
            obstacle: {
              kind: 'cylinder',
              cxNorm: 0.36,
              cyNorm: 0.5,
              radiusNorm: 0.08,
              shape: d.shape === 'plate' ? 'plate' : d.shape === 'airfoil' ? 'airfoil' : 'cylinder',
            },
            flowSpeed: Math.max(0.45, Math.min(1.85, 0.5 + d.vMs * 0.06)),
            vorticity: d.turbulent ? (d.shape === 'plate' ? 24 : 18) : 3.0,
            lightTheme: !['#0C0B09', '#090A0C', '#0A0A0B'].includes(t.bgCanvas.toUpperCase()),
            simKey: `fluid-reynolds-${d.shape}`,
          })
        : null;
      if (gpuRey) {
        ctx.save();
        ctx.drawImage(gpuRey, x0 + 8, y0 + 26, iw - 16, ih - 32);
        ctx.restore();
      } else {
        drawFlowStreamlines(ctx, x0 + 10, y0 + 26, iw - 20, ih - 34, {
          rows: 11,
          time: d.time,
          speedScale: Math.min(4.5, 0.5 + d.vMs * 0.12),
          color: d.turbulent ? ACCENTS.lorentz.hex : ACCENTS.magnetic.hex,
          deflectY: (u, rowNorm) => {
            const near = Math.exp(-Math.pow((u - 0.36) * 6.5, 2));
            const mag = d.shape === 'airfoil' ? 14 : d.shape === 'plate' ? 40 : 28;
            return Math.sign(rowNorm || 1) * near * mag * (1 - Math.abs(rowNorm) * 0.5);
          },
          turbulence: d.turbulent ? (d.shape === 'airfoil' ? 0.18 : d.shape === 'plate' ? 0.95 : 0.62) : 0,
        });
      }

      // Draw Obstacle Shape
      ctx.fillStyle = t.textPrimary;
      ctx.beginPath();
      if (d.shape === 'sphere' || d.shape === 'cylinder') {
        ctx.arc(cx, cy, 28, 0, Math.PI * 2);
      } else if (d.shape === 'plate') {
        ctx.rect(cx - 5, cy - 42, 10, 84);
      } else {
        ctx.moveTo(cx - 34, cy);
        ctx.quadraticCurveTo(cx - 24, cy - 22, cx + 48, cy);
        ctx.quadraticCurveTo(cx - 24, cy + 22, cx - 34, cy);
      }
      ctx.fill();
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Re = ${d.reNumber.toExponential(1)} · c_W = ${d.cw.toFixed(3).replace('.', ',')} · F_W = ${d.dragN.toFixed(2).replace('.', ',')} N`, x0 + 14, y0 + 20, MONO_SM, 10, 'left');
      return;
    }

    case 'archimedes': {
      const d = spec.archimedes;
      if (!d) return;
      drawSwissCard(ctx, x0, y0, iw, ih, t, ACCENTS.magnetic.hex);
      const tankX = x0 + 12;
      const tankW = iw - 24;
      const waterY = y0 + ih * 0.25;
      const tankBot = y0 + ih - 10;
      const waterH = tankBot - waterY;

      // Subtle sky reflection strip above surface
      const gSky = ctx.createLinearGradient(0, y0 + 26, 0, waterY);
      gSky.addColorStop(0, 'rgba(76, 168, 224, 0.03)');
      gSky.addColorStop(1, 'rgba(76, 168, 224, 0.12)');
      ctx.fillStyle = gSky;
      ctx.fillRect(tankX, y0 + 26, tankW, Math.max(0, waterY - (y0 + 26)));

      // Animated sinusoidal water body with ocean depth gradient
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(tankX, tankBot);
      ctx.lineTo(tankX, waterY);
      const splashAmp = 1 + Math.min(2.6, (d.splashEnergy ?? 0) * 2.2);
      const waveSteps = 48;
      const cxBase = x0 + iw * 0.44;
      const bodyCx = cxBase + Math.max(-iw * 0.28, Math.min(iw * 0.28, (d.xOffsetM ?? 0) * (tankW / 8.8)));
      const waveYAt = (wx: number, u: number) => {
        const distFromBody = Math.abs(wx - bodyCx) / Math.max(40, tankW * 0.32);
        const ripple = (d.splashEnergy ?? 0) * 6.5 * Math.cos(distFromBody * 10 - d.time * 7.5) * Math.exp(-distFromBody * 1.4);
        return (
          waterY +
          Math.sin(u * 14 + d.time * 2.6) * (2.8 * Math.min(1.5, splashAmp)) +
          Math.cos(u * 23 - d.time * 1.9) * 1.6 +
          ripple
        );
      };
      for (let i = 0; i <= waveSteps; i++) {
        const u = i / waveSteps;
        const wx = tankX + u * tankW;
        ctx.lineTo(wx, waveYAt(wx, u));
      }
      ctx.lineTo(tankX + tankW, tankBot);
      ctx.closePath();
      const gW = ctx.createLinearGradient(0, waterY, 0, tankBot);
      gW.addColorStop(0, 'rgba(76, 168, 224, 0.34)');
      gW.addColorStop(0.5, 'rgba(34, 96, 158, 0.46)');
      gW.addColorStop(1, 'rgba(14, 38, 76, 0.68)');
      ctx.fillStyle = gW;
      ctx.fill();
      ctx.clip();

      // Diagonal underwater light rays (caustics) gently swaying with surface waves
      for (let r = 0; r < 6; r++) {
        const rx = tankX + tankW * (0.1 + r * 0.16) + Math.sin(d.time * 0.9 + r) * 16;
        const rayG = ctx.createLinearGradient(rx, waterY, rx + 50, waterY + waterH * 0.85);
        rayG.addColorStop(0, 'rgba(170, 226, 255, 0.14)');
        rayG.addColorStop(1, 'rgba(170, 226, 255, 0.0)');
        ctx.fillStyle = rayG;
        ctx.beginPath();
        ctx.moveTo(rx - 14, waterY);
        ctx.lineTo(rx + 18, waterY);
        ctx.lineTo(rx + 74, waterY + waterH * 0.88);
        ctx.lineTo(rx + 26, waterY + waterH * 0.88);
        ctx.closePath();
        ctx.fill();
      }

      // Depth pressure strata & right-side hydrostat ruler (10 m ≈ +1 bar)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 6]);
      for (let m = 15; m <= 60; m += 15) {
        const sy = waterY + (m / 62) * (waterH - 14);
        ctx.beginPath();
        ctx.moveTo(tankX, sy);
        ctx.lineTo(tankX + tankW, sy);
        ctx.stroke();
        const pBar = 1.013 + (d.fluidDensity * 9.81 * m) / 1e5;
        ctx.fillStyle = 'rgba(215, 232, 248, 0.65)';
        drawMathText(ctx, `${m} m · ${pBar.toFixed(1).replace('.', ',')} bar`, tankX + tankW - 10, sy - 4, MONO_XS, 8.5, 'right');
      }
      ctx.setLineDash([]);

      // Rising ambient bubbles & ballast exhaust bubbles
      const cx = bodyCx;
      const pxPerM = Math.max(46, Math.min(72, waterH / 3.4));
      const bodyY =
        d.mode === 'submarine'
          ? waterY + 26 + (d.depthM / 60) * (waterH - 54)
          : Math.max(y0 + 38, Math.min(tankBot - 32, waterY - (d.ySurfaceM ?? -(d.submergedFrac - 0.5)) * pxPerM));
      const tiltRad = d.tiltRad ?? 0;
      const bubbleCount = d.mode === 'submarine' && d.ballastPct < 45 ? 16 : 9;
      for (let b = 0; b < bubbleCount; b++) {
        const phase = (d.time * (0.28 + (b % 4) * 0.07) + b * 0.19) % 1;
        const bx =
          d.mode === 'submarine' && b < 8
            ? cx - 32 + b * 9 + Math.sin(d.time * 4 + b) * 5
            : tankX + ((b * 97) % Math.max(40, tankW - 40)) + 20 + Math.sin(d.time * 2 + b) * 6;
        const by =
          d.mode === 'submarine' && b < 8
            ? bodyY - phase * Math.max(18, bodyY - waterY)
            : tankBot - phase * waterH;
        const br = 2 + (b % 3) * 1.2;
        ctx.strokeStyle = 'rgba(210, 240, 255, 0.55)';
        ctx.fillStyle = 'rgba(210, 240, 255, 0.18)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Crisp specular surface wave highlight
      ctx.strokeStyle = ACCENTS.magnetic.hex;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i <= waveSteps; i++) {
        const u = i / waveSteps;
        const wx = tankX + u * tankW;
        const wy = waveYAt(wx, u);
        if (i === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();

      // Detailed Submarine OR Graduated Floating Block (rotated by live Box2D angle!)
      ctx.save();
      ctx.translate(cx, bodyY);
      ctx.rotate(-tiltRad);
      if (d.mode === 'submarine') {
        // Aft tail stabilizer & spinning propeller blades
        ctx.fillStyle = '#364152';
        ctx.beginPath();
        ctx.moveTo(-72, 0);
        ctx.lineTo(-92, -16);
        ctx.lineTo(-82, 0);
        ctx.lineTo(-92, 16);
        ctx.closePath();
        ctx.fill();
        const propH = 5 + Math.abs(Math.sin(d.time * 14)) * 12;
        ctx.strokeStyle = ACCENTS.electric.hex;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-95, -propH);
        ctx.lineTo(-95, propH);
        ctx.stroke();

        // Conning tower (Turm) & periscope
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(-10, -42, 32, 24, [6, 6, 0, 0]);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(8, -42);
        ctx.lineTo(8, -54);
        ctx.lineTo(16, -54);
        ctx.stroke();

        // Main pressure hull
        const hullG = ctx.createLinearGradient(0, -24, 0, 24);
        hullG.addColorStop(0, '#64748b');
        hullG.addColorStop(0.45, '#475569');
        hullG.addColorStop(1, '#1e293b');
        ctx.fillStyle = hullG;
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, 84, 24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Cutaway ballast tanks
        const btX = -44;
        const btY = -11;
        const btW = 88;
        const btH = 22;
        ctx.fillStyle = 'rgba(12, 20, 32, 0.72)';
        ctx.fillRect(btX, btY, btW, btH);
        const fillH = (d.ballastPct / 100) * btH;
        ctx.fillStyle = 'rgba(76, 168, 224, 0.88)';
        ctx.fillRect(btX + 1, btY + btH - fillH, btW - 2, fillH);
        ctx.strokeStyle = 'rgba(180, 220, 255, 0.55)';
        ctx.lineWidth = 1;
        ctx.strokeRect(btX, btY, btW, btH);
        ctx.fillStyle = '#ffffff';
        drawMathText(ctx, `Ballast ${d.ballastPct.toFixed(0)} %`, 0, 4, MONO_XS, 8.5, 'center');

        for (const pxOff of [54, 66]) {
          ctx.fillStyle = ACCENTS.electric.hex;
          ctx.beginPath();
          ctx.arc(pxOff, -3, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const blkW = pxPerM * 1.2;
        const blkH = pxPerM * 1.0;
        const blkG = ctx.createLinearGradient(-blkW * 0.5, -blkH * 0.5, blkW * 0.5, blkH * 0.5);
        blkG.addColorStop(0, '#f0b84c');
        blkG.addColorStop(1, '#b87414');
        ctx.fillStyle = blkG;
        ctx.strokeStyle = '#fff1d0';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-blkW * 0.5, -blkH * 0.5, blkW, blkH, 4);
        ctx.fill();
        ctx.stroke();
        // Draft graduation ticks on block side
        ctx.strokeStyle = 'rgba(17, 20, 24, 0.45)';
        ctx.lineWidth = 1;
        for (let tick = 1; tick <= 3; tick++) {
          const ty = -blkH * 0.5 + (tick / 4) * blkH;
          ctx.beginPath();
          ctx.moveTo(-blkW * 0.5, ty);
          ctx.lineTo(-blkW * 0.5 + 8, ty);
          ctx.stroke();
        }
        ctx.fillStyle = '#111418';
        drawMathText(ctx, `${d.bodyDensity.toFixed(0)} kg/m³`, 0, 4, MONO_XS, 9, 'center');
      }
      ctx.restore();

      // Center of gravity G & live shifted Center of Buoyancy B + vertical force vectors
      const bShiftPx = (d.buoyancyOffsetX ?? 0) * pxPerM;
      const bx = cx + bShiftPx;
      const vScale = Math.min(64, 18 + (d.fBuoyKn / Math.max(1, d.fWeightKn)) * 34);
      drawVecArrow(ctx, bx - 16, bodyY + 6, bx - 16, bodyY + 6 - vScale, ACCENTS.magnetic.hex, 2.6);
      drawVecArrow(ctx, cx + 16, bodyY, cx + 16, bodyY + 48, ACCENTS.lorentz.hex, 2.6);
      // G & B center markers
      ctx.fillStyle = ACCENTS.lorentz.hex;
      ctx.beginPath();
      ctx.arc(cx, bodyY, 3.2, 0, Math.PI * 2);
      ctx.fill();
      if (d.submergedFrac > 0.04) {
        ctx.fillStyle = ACCENTS.magnetic.hex;
        ctx.beginPath();
        ctx.arc(bx, bodyY + 8, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = ACCENTS.magnetic.hex;
      drawMathText(ctx, `F_A = ${d.fBuoyKn.toFixed(1).replace('.', ',')} kN`, bx - 24, bodyY - vScale, MONO_XS, 9.5, 'right');
      ctx.fillStyle = ACCENTS.lorentz.hex;
      drawMathText(ctx, `F_G = ${d.fWeightKn.toFixed(1).replace('.', ',')} kN`, cx + 24, bodyY + 52, MONO_XS, 9.5, 'left');

      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Tiefe h = ${d.depthM.toFixed(1).replace('.', ',')} m · Neigung ${((tiltRad * 180) / Math.PI).toFixed(1).replace('.', ',')}° → p = ${d.hydroPressBar.toFixed(2).replace('.', ',')} bar`, x0 + 14, y0 + 20, MONO_SM, 10, 'left');
      return;
    }

    case 'magnus2d': {
      const d = spec.magnus2d;
      if (!d) return;
      drawSwissCard(ctx, x0, y0, iw, ih, t, ACCENTS.lorentz.hex);
      const cx = x0 + iw * 0.45;
      const cy = y0 + ih * 0.52;
      drawFlowStreamlines(ctx, x0 + 10, y0 + 26, iw - 20, ih - 34, {
        rows: 9,
        time: d.time,
        speedScale: 2.2,
        color: ACCENTS.magnetic.hex,
        deflectY: (u, rowNorm) => {
          const pull = (d.spinRpm / 1800) * 32 * Math.exp(-Math.pow((u - 0.55) * 3, 2));
          return Math.sign(rowNorm || 1) * 18 * Math.exp(-Math.pow((u - 0.45) * 6, 2)) - pull;
        },
      });
      ctx.fillStyle = t.textPrimary;
      ctx.beginPath();
      ctx.arc(cx, cy, 28, 0, Math.PI * 2);
      ctx.fill();
      drawVecArrow(ctx, cx, cy, cx, cy + (d.fMagnusN >= 0 ? -64 : 64), ACCENTS.lorentz.hex, 2.8);
      ctx.fillStyle = ACCENTS.lorentz.hex;
      drawMathText(ctx, `F_Magnus = ${Math.abs(d.fMagnusN).toFixed(2).replace('.', ',')} N (Δz = ${d.deflectM.toFixed(2).replace('.', ',')} m)`, x0 + 14, y0 + 20, MONO_SM, 10, 'left');
      return;
    }

    case 'pnDiode': {
      const d = spec.pnDiode;
      if (!d) return;
      if (d.mode === 'diode') {
        drawSwissCard(ctx, x0, y0, iw, ih, t, d.conducting ? ACCENTS.motion.hex : ACCENTS.magnetic.hex);
        const bx = x0 + 36;
        const bw = iw - 72;
        const by = y0 + 48;
        const bh = ih - 86;
        const midX = bx + bw * 0.5;
        const depW = Math.max(12, Math.min(bw * 0.42, (d.depletionNm / 500) * bw * 0.25));

        // p-region (holes +) & n-region (electrons -)
        ctx.fillStyle = 'rgba(229, 107, 127, 0.16)';
        ctx.fillRect(bx, by, bw * 0.5 - depW * 0.5, bh);
        ctx.fillStyle = 'rgba(95, 168, 245, 0.16)';
        ctx.fillRect(midX + depW * 0.5, by, bw * 0.5 - depW * 0.5, bh);
        // Depletion layer (Sperrschicht)
        ctx.fillStyle = 'rgba(229, 160, 36, 0.22)';
        ctx.fillRect(midX - depW * 0.5, by, depW, bh);
        ctx.strokeStyle = t.borderStrong;
        ctx.strokeRect(bx, by, bw, bh);
        ctx.strokeStyle = ACCENTS.electric.hex;
        ctx.strokeRect(midX - depW * 0.5, by, depW, bh);

        // Animated charge carriers: holes (h+, coral) & electrons (e-, blue)
        const rows = 4;
        const driftSpeed = d.conducting ? Math.min(2.4, 0.35 + d.currentMa * 0.025) : 0;
        const pullShift = d.biasV < 0 ? Math.min(26, Math.abs(d.biasV) * 6) : 0;
        for (let r = 0; r < rows; r++) {
          const py = by + 36 + (r / (rows - 1)) * (bh - 58);
          for (let c = 0; c < 4; c++) {
            const phase = (d.time * driftSpeed + c / 4 + r * 0.17) % 1;
            // Holes in p-zone drifting right toward junction when conducting
            const hx = d.conducting
              ? bx + 10 + phase * (bw * 0.5 - 12)
              : bx + 14 + (c / 3.5) * Math.max(18, bw * 0.5 - depW * 0.5 - 24) - pullShift * 0.4;
            ctx.fillStyle = ACCENTS.positive.hex;
            ctx.beginPath();
            ctx.arc(Math.max(bx + 8, Math.min(midX - 2, hx)), py, 4.2, 0, Math.PI * 2);
            ctx.fill();
            // Electrons in n-zone drifting left toward junction when conducting
            const ex = d.conducting
              ? bx + bw - 10 - phase * (bw * 0.5 - 12)
              : bx + bw - 14 - (c / 3.5) * Math.max(18, bw * 0.5 - depW * 0.5 - 24) + pullShift * 0.4;
            ctx.fillStyle = ACCENTS.electron.hex;
            ctx.beginPath();
            ctx.arc(Math.min(bx + bw - 8, Math.max(midX + 2, ex)), py + 4, 3.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // Internal diffusion E-field arrow (n -> p) & external current/electron arrows!
        drawVecArrow(ctx, midX + Math.min(34, depW * 0.4), by + bh - 16, midX - Math.min(34, depW * 0.4), by + bh - 16, ACCENTS.electric.hex, 2);
        ctx.fillStyle = ACCENTS.electric.hex;
        drawMathText(ctx, 'E_Diff', midX, by + bh - 24, MONO_XS, 8.5, 'center');
        if (d.conducting && d.currentMa > 0.2) {
          drawVecArrow(ctx, bx + 26, by - 10, bx + 116, by - 10, ACCENTS.motion.hex, 2.2);
          ctx.fillStyle = ACCENTS.motion.hex;
          drawMathText(ctx, `I = ${d.currentMa.toFixed(1).replace('.', ',')} mA (+ → −)`, bx + 124, by - 7, MONO_XS, 9, 'left');
          drawVecArrow(ctx, bx + bw - 26, by - 10, bx + bw - 110, by - 10, ACCENTS.electron.hex, 2);
          ctx.fillStyle = ACCENTS.electron.hex;
          drawMathText(ctx, 'e⁻-Drift', bx + bw - 118, by - 7, MONO_XS, 9, 'right');
        }

        ctx.fillStyle = ACCENTS.positive.hex;
        drawMathText(ctx, 'p-dotiert (Löcher h⁺)', bx + 12, by + 20, MONO_SM, 10, 'left');
        ctx.fillStyle = ACCENTS.electron.hex;
        drawMathText(ctx, 'n-dotiert (Elektronen e⁻)', bx + bw - 12, by + 20, MONO_SM, 10, 'right');
        ctx.fillStyle = ACCENTS.electric.hex;
        drawMathText(ctx, `Sperrschicht ${d.depletionNm.toFixed(0)} nm`, midX, by + bh + 18, MONO_XS, 9.5, 'center');
        ctx.fillStyle = t.textPrimary;
        drawMathText(ctx, `U = ${d.biasV.toFixed(2).replace('.', ',')} V · I = ${d.currentMa.toFixed(1).replace('.', ',')} mA (${d.conducting ? 'LEITEND' : 'GESPERRT'})`, x0 + 14, y0 + 22, MONO_SM, 10, 'left');
      } else {
        // Full-wave bridge rectifier output via Oscilloscope Instrument 1!
        const rippleFrac = Math.min(0.95, d.rippleV / 10.6);
        drawOscilloscopePanel(ctx, x0, y0, iw, ih, t, {
          title: `Graetz-Brückengleichrichter (C = ${d.capUf} µF · Restwelligkeit ΔU = ${d.rippleV.toFixed(2).replace('.', ',')} V)`,
          ch1Label: 'U_DC (geglättet)',
          ch1Color: ACCENTS.electric.hex,
          ch1Sample: (u) => {
            const ph = (u * 4 + d.time * 1.2) % 1;
            const raw = Math.abs(Math.sin(ph * Math.PI));
            const cap = 0.88 - rippleFrac * 0.85 * ((ph + 0.5) % 1);
            return Math.max(raw * 0.88, d.capUf < 5 ? raw * 0.88 : cap) * 1.1 - 0.15;
          },
          ch2Label: 'U_AC (Eingang)',
          ch2Color: ACCENTS.magnetic.hex,
          ch2Sample: (u) => Math.sin((u * 4 + d.time * 1.2) * Math.PI) * 0.85,
        });
      }
      return;
    }

    case 'transistor': {
      const d = spec.transistor;
      if (!d) return;
      drawSwissCard(ctx, x0, y0, iw, ih, t, ACCENTS.electric.hex);
      const cx = x0 + iw * 0.5;
      const cy = y0 + ih * 0.52;
      if (d.mode === 'nand') {
        // Interactive 2-input NAND Gate logic schematic!
        ctx.strokeStyle = t.textPrimary;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx - 50, cy - 42);
        ctx.lineTo(cx, cy - 42);
        ctx.arc(cx, cy, 42, -Math.PI / 2, Math.PI / 2);
        ctx.lineTo(cx - 50, cy + 42);
        ctx.closePath();
        ctx.stroke();
        // Inversion bubble
        ctx.beginPath();
        ctx.arc(cx + 50, cy, 8, 0, Math.PI * 2);
        ctx.stroke();
        // Input wires A, B and Output Y
        const drawWire = (x1: number, y1: number, x2: number, y2: number, high: boolean, label: string) => {
          ctx.strokeStyle = high ? ACCENTS.motion.hex : t.textMuted;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.fillStyle = high ? ACCENTS.motion.hex : t.textSecondary;
          drawMathText(ctx, `${label} = ${high ? '1 (5 V)' : '0 (0 V)'}`, x1, y1 - 8, MONO_SM, 10, 'center');
        };
        drawWire(cx - 140, cy - 20, cx - 50, cy - 20, d.vInA, 'Eingang A');
        drawWire(cx - 140, cy + 20, cx - 50, cy + 20, d.vInB, 'Eingang B');
        drawWire(cx + 58, cy, cx + 150, cy, d.nandOut, 'Ausgang Y');
        ctx.fillStyle = t.textPrimary;
        drawMathText(ctx, 'CMOS NAND-Gatter: Y = ¬(A ∧ B)  (Universal-Baustein jeder CPU!)', x0 + 14, y0 + 20, MONO_SM, 10, 'left');
      } else {
        // MOSFET channel & drain-source conductivity diagram
        const chW = Math.min(18, Math.max(0, (d.vGateV - 1.4) * 5.2));
        ctx.fillStyle = t.bgCanvas;
        ctx.strokeStyle = t.borderStrong;
        ctx.fillRect(cx - 120, cy - 30, 240, 86);
        ctx.strokeRect(cx - 120, cy - 30, 240, 86);
        // Source & Drain n+ wells
        ctx.fillStyle = ACCENTS.electron.hex;
        ctx.fillRect(cx - 105, cy - 30, 48, 36);
        ctx.fillRect(cx + 57, cy - 30, 48, 36);
        // Inversion channel connecting Source to Drain when U_GS > 1.4 V!
        if (chW > 0.5) {
          ctx.fillStyle = 'rgba(116, 198, 122, 0.34)';
          ctx.fillRect(cx - 57, cy - 30, 114, chW);
          // Animated electrons drifting Source -> Drain through inversion channel!
          const eSpeed = Math.min(2.6, 0.3 + d.iDrainMa * 0.04);
          for (let k = 0; k < 6; k++) {
            const u = (d.time * eSpeed + k / 6) % 1;
            const ex = cx - 52 + u * 104;
            const ey = cy - 30 + chW * 0.5 + Math.sin(k * 2.3) * Math.max(0, chW * 0.25);
            ctx.fillStyle = ACCENTS.electron.hex;
            ctx.beginPath();
            ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
          // Technical drain current I_D (Drain -> Source) & electron flow e- (Source -> Drain)
          drawVecArrow(ctx, cx + 44, cy + 40, cx - 44, cy + 40, ACCENTS.motion.hex, 2.2);
          ctx.fillStyle = ACCENTS.motion.hex;
          drawMathText(ctx, `I_D = ${d.iDrainMa.toFixed(1).replace('.', ',')} mA (D → S)`, cx, cy + 53, MONO_XS, 9, 'center');
        }
        // Oxide + Metal Gate + vertical E-field arrows from Gate into channel!
        ctx.fillStyle = ACCENTS.electric.hex;
        ctx.fillRect(cx - 58, cy - 52, 116, 12);
        if (d.vGateV > 0.2) {
          for (const gx of [-32, 0, 32]) {
            drawVecArrow(ctx, cx + gx, cy - 39, cx + gx, cy - 30, ACCENTS.electric.hex, 1.5);
          }
        }
        ctx.fillStyle = t.textPrimary;
        drawMathText(ctx, `Gate U_GS = ${d.vGateV.toFixed(2).replace('.', ',')} V`, cx, cy - 60, MONO_SM, 10, 'center');
        drawMathText(ctx, 'Source (0 V)', cx - 81, cy + 22, MONO_XS, 9, 'center');
        drawMathText(ctx, `Drain (${d.vOutV.toFixed(2).replace('.', ',')} V)`, cx + 81, cy + 22, MONO_XS, 9, 'center');
        drawMathText(ctx, `Bereich: ${d.region.toUpperCase()} · I_D = ${d.iDrainMa.toFixed(1).replace('.', ',')} mA`, x0 + 14, y0 + 20, MONO_SM, 10, 'left');
      }
      return;
    }

    case 'nyquist': {
      const d = spec.nyquist;
      if (!d) return;
      const dots: Array<{ u: number; v: number; color: string }> = [];
      const nSamp = Math.max(2, Math.floor(d.fSampleHz));
      for (let i = 0; i <= nSamp; i++) {
        const u = i / d.fSampleHz;
        if (u > 1) break;
        dots.push({ u, v: Math.sin(2 * Math.PI * d.fSigHz * u), color: ACCENTS.electric.hex });
      }
      const sign =
        Math.sin((2 * Math.PI * d.fSigHz) / d.fSampleHz) * Math.sin((2 * Math.PI * d.fAliasHz) / d.fSampleHz) >= 0 ? 1 : -1;

      drawOscilloscopePanel(ctx, x0, y0, iw, ih, t, {
        title: `Abtasttheorem: f_Sig = ${d.fSigHz} Hz @ f_s = ${d.fSampleHz} Hz ${d.aliased ? `→ ALIAS ${d.fAliasHz.toFixed(1).replace('.', ',')} Hz!` : '(Nyquist OK)'}`,
        ch1Label: d.aliased ? `Alias (${d.fAliasHz.toFixed(1).replace('.', ',')} Hz)` : 'Rekonstruiert',
        ch1Color: d.aliased ? ACCENTS.lorentz.hex : ACCENTS.motion.hex,
        ch1Sample: (u) => sign * Math.sin(2 * Math.PI * (d.aliased ? d.fAliasHz : d.fSigHz) * u),
        ch2Label: `Original (${d.fSigHz} Hz)`,
        ch2Color: ACCENTS.magnetic.hex,
        ch2Sample: (u) => Math.sin(2 * Math.PI * d.fSigHz * u),
        sampleDots: dots,
      });
      return;
    }

    case 'pidLoop': {
      const d = spec.pidLoop;
      if (!d) return;
      const leftW = iw * 0.34;
      drawSwissCard(ctx, x0, y0, leftW - 10, ih, t, ACCENTS.motion.hex);
      const px = x0 + (leftW - 10) * 0.5;
      const maxVal = d.plant === 'thermal' ? 100 : 20;
      const mapY = (v: number) => y0 + ih - 30 - (Math.max(0, Math.min(maxVal, v)) / maxVal) * (ih - 64);

      // Setpoint dashed line & Drone / Oven icon
      const spY = mapY(d.setpoint);
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x0 + 14, spY);
      ctx.lineTo(x0 + leftW - 24, spY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = ACCENTS.electric.hex;
      drawMathText(ctx, `Soll ${d.setpoint}`, x0 + leftW - 26, spY - 6, MONO_XS, 9, 'right');

      const curY = mapY(d.value);
      ctx.fillStyle = ACCENTS.motion.hex;
      if (d.plant === 'drone') {
        ctx.fillRect(px - 28, curY - 4, 56, 8);
        ctx.fillStyle = ACCENTS.magnetic.hex;
        ctx.fillRect(px - 36, curY - 10, 20, 4);
        ctx.fillRect(px + 16, curY - 10, 20, 4);
      } else {
        ctx.fillRect(px - 22, curY, 44, y0 + ih - 30 - curY);
      }
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, d.plant === 'drone' ? 'Drohne (Höhe)' : 'Thermostat-Ofen', px, y0 + 20, MONO_SM, 10, 'center');

      // Right: Live step-response curve y(t)
      const rx = x0 + leftW;
      const rw = iw - leftW;
      drawSwissCard(ctx, rx, y0, rw, ih, t, ACCENTS.electric.hex);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Sprungantwort y(t) · K_p=${d.kp}, K_i=${d.ki}, K_d=${d.kd}`, rx + 12, y0 + 20, MONO_SM, 10, 'left');
      const padL = 36;
      const gw = rw - padL - 16;
      const gh = ih - 56;
      const tMax = Math.max(12, d.time);
      const tMin = Math.max(0, tMax - 12);
      const yMaxPlot = Math.max(d.setpoint * 1.4, 15);
      // Setpoint line
      const spy2 = y0 + ih - 24 - (d.setpoint / yMaxPlot) * gh;
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(rx + padL, spy2);
      ctx.lineTo(rx + padL + gw, spy2);
      ctx.stroke();
      ctx.setLineDash([]);
      // History curve
      ctx.strokeStyle = ACCENTS.motion.hex;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      d.history.forEach(([ht, hv], idx) => {
        const hx = rx + padL + ((ht - tMin) / Math.max(1, tMax - tMin)) * gw;
        const hy = y0 + ih - 24 - (Math.max(0, Math.min(yMaxPlot, hv)) / yMaxPlot) * gh;
        if (idx === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      });
      ctx.stroke();
      return;
    }

    case 'capLigo': {
      const d = spec.capLigo;
      if (!d) return;
      const topH = ih * 0.52;
      const leftW = iw * 0.45;
      // Top Left: Merging Binary Black Holes
      drawSwissCard(ctx, x0, y0, leftW - 10, topH - 6, t, ACCENTS.lorentz.hex);
      const bcx = x0 + (leftW - 10) * 0.5;
      const bcy = y0 + (topH - 6) * 0.56;
      const sep = Math.max(4, (1 - d.mergerFrac) * 44);
      const ang = d.time * (3 + d.mergerFrac * 18);
      ctx.strokeStyle = 'rgba(229, 160, 36, 0.25)';
      for (let r = 1; r <= 3; r++) {
        ctx.beginPath();
        ctx.arc(bcx, bcy, ((r * 24 + d.time * 40) % 72) + 8, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#050608';
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bcx + Math.cos(ang) * sep, bcy + Math.sin(ang) * sep, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bcx - Math.cos(ang) * sep, bcy - Math.sin(ang) * sep, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `BH-Paar: ${d.m1Solar} + ${d.m2Solar} M_☉ @ ${d.distMpc} Mpc`, x0 + 10, y0 + 18, MONO_XS, 9.5, 'left');

      // Top Right: 4 km LIGO Michelson L-Arm Interferometer oscillating in anti-phase!
      const rx = x0 + leftW;
      const rw = iw - leftW;
      drawSwissCard(ctx, rx, y0, rw, topH - 6, t, ACCENTS.magnetic.hex);
      const ox = rx + 42;
      const oy = y0 + topH - 28;
      const stretch = Math.sin(d.time * 14) * d.strain1e21 * 6;
      const armX = Math.min(rw - 76, 130) + stretch;
      const armY = Math.min(topH - 58, 90) - stretch;
      ctx.strokeStyle = ACCENTS.lorentz.hex;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + armX, oy);
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox, oy - armY);
      ctx.stroke();
      ctx.fillStyle = ACCENTS.electric.hex;
      ctx.fillRect(ox + armX - 3, oy - 12, 6, 24);
      ctx.fillRect(ox - 12, oy - armY - 3, 24, 6);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `4 km Interferometer (ΔL = ${d.deltaLFm.toExponential(1)} fm)`, rx + 10, y0 + 18, MONO_XS, 9.5, 'left');

      // Bottom: Live GW Chirp Oscilloscope (Instrument 1!)
      drawOscilloscopePanel(ctx, x0, y0 + topH + 2, iw, ih - topH - 2, t, {
        title: `LIGO Detektor-Chirp h(t) · Momentanfrequenz f = ${d.freqHz.toFixed(0)} Hz`,
        ch1Label: 'Strain h(t)',
        ch1Color: ACCENTS.electric.hex,
        ch1Sample: (u) => {
          const idx = Math.min(d.chirpPts.length - 1, Math.floor(u * d.chirpPts.length));
          const val = d.chirpPts[idx]?.[1] ?? 0;
          return val / Math.max(1.2, d.strain1e21 + 0.8);
        },
        sampleDots: [{ u: d.mergerFrac, v: 0, color: ACCENTS.lorentz.hex }],
      });
      return;
    }

    case 'capAurora2d': {
      const d = spec.capAurora2d;
      if (!d) return;
      drawSwissCard(ctx, x0, y0, iw, ih, t, ACCENTS.motion.hex);
      drawSpectrometerBar(ctx, x0 + 18, y0 + 24, iw - 36, ih * 0.56, t, {
        mode: 'emission',
        linesNm: d.linesNm,
        title: `Polarlicht-Spektrum in ${d.altitudeKm} km Höhe (Kp = ${d.kpIndex} · Sonnenwind ${d.solarWindKms} km/s)`,
      });
      ctx.fillStyle = t.textSecondary;
      drawMathText(ctx, `O₂-Grün: 557,7 nm (100–150 km) · O-Rot: 630,0 nm (>180 km) · N₂⁺-Violett: 427,8 nm (<105 km)`, x0 + 18, y0 + ih - 22, MONO_XS, 9.5, 'left');
      return;
    }

    case 'capReentry': {
      const d = spec.capReentry;
      if (!d) return;
      const leftW = iw * 0.64;
      const cardW = leftW - 10;
      drawSwissCard(ctx, x0, y0, cardW, ih, t, d.outcome === 'burnup' || d.outcome === 'skip' ? ACCENTS.lorentz.hex : ACCENTS.electric.hex);

      // Realistic atmospheric cross-section: Earth limb at bottom + stratified altitude bands
      const padL = 56;
      const padR = 16;
      const padT = 30;
      const padB = 34;
      const gw = cardW - padL - padR;
      const gh = ih - padT - padB;
      const mapV = (v: number) => x0 + padL + (Math.max(0, Math.min(11.5, v)) / 11.5) * gw;
      const mapH = (alt: number) => y0 + padT + (1 - Math.max(0, Math.min(125, alt)) / 125) * gh;

      const gfRe = getGpuFluidB();
      const gpuRe = gfRe
        ? gfRe.renderGpuFluid2D({
            obstacle: { kind: 'cylinder', cxNorm: 0.45, cyNorm: 0.5, radiusNorm: 0.09, shape: 'cylinder' },
            flowSpeed: 1.85,
            vorticity: 11,
            visMode: 'vorticity',
            lightTheme: false,
            simKey: 'cap-reentry',
          })
        : null;
      if (gpuRe) {
        ctx.save();
        ctx.globalAlpha = 0.52;
        ctx.drawImage(gpuRe, x0 + padL, y0 + padT, gw, gh);
        ctx.restore();
      }

      // Atmospheric strata bands (0-40 km Stratosphäre, 40-80 km Mesosphäre, 80-120 km Thermosphäre)
      const strata: Array<{ a0: number; a1: number; label: string; alpha: number }> = [
        { a0: 0, a1: 40, label: 'Stratosphäre (0–40 km)', alpha: 0.14 },
        { a0: 40, a1: 80, label: 'Mesosphäre (40–80 km)', alpha: 0.08 },
        { a0: 80, a1: 120, label: 'Kármán-Linie (120 km)', alpha: 0.03 },
      ];
      for (const st of strata) {
        const yTop = mapH(st.a1);
        const yBot = mapH(st.a0);
        ctx.fillStyle = `rgba(76, 168, 224, ${st.alpha})`;
        ctx.fillRect(x0 + padL, yTop, gw, yBot - yTop);
        ctx.strokeStyle = t.gridMajor;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x0 + padL, yTop);
        ctx.lineTo(x0 + padL + gw, yTop);
        ctx.stroke();
        ctx.fillStyle = t.textMuted;
        drawMathText(ctx, `${st.a1} km`, x0 + padL - 6, yTop + 4, MONO_XS, 9, 'right');
      }

      // Earth surface at bottom
      const yGround = mapH(0);
      ctx.fillStyle = 'rgba(46, 184, 134, 0.16)';
      ctx.fillRect(x0 + padL, yGround, gw, y0 + ih - yGround - 6);
      ctx.strokeStyle = ACCENTS.forceEl.hex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0 + padL, yGround);
      ctx.lineTo(x0 + padL + gw, yGround);
      ctx.stroke();
      ctx.fillStyle = t.textMuted;
      drawMathText(ctx, '0 km', x0 + padL - 6, yGround + 3, MONO_XS, 9, 'right');

      // Entry trajectory curve h(v)
      ctx.strokeStyle = d.blackout ? ACCENTS.lorentz.hex : ACCENTS.motion.hex;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      d.corridorPts.forEach(([v, alt], i) => {
        if (i === 0) ctx.moveTo(mapV(v), mapH(alt));
        else ctx.lineTo(mapV(v), mapH(alt));
      });
      ctx.stroke();

      // Blunt-body Apollo/Dragon capsule + plasma bow shock at live (vNowKms, altKm)
      const capX = mapV(d.vNowKms);
      const capY = mapH(d.altKm);
      const ang = (d.entryAngleDeg * Math.PI) / 180;
      const heatFrac = Math.min(1, d.shieldTempC / 2400);
      ctx.save();
      ctx.translate(capX, capY);
      ctx.rotate(ang);
      if (heatFrac > 0.12) {
        ctx.strokeStyle = heatFrac > 0.7 ? ACCENTS.lorentz.hex : ACCENTS.electric.hex;
        ctx.lineWidth = 2 + heatFrac * 3.5;
        ctx.beginPath();
        ctx.arc(-6, 0, 14 + heatFrac * 4, Math.PI * 0.62, Math.PI * 1.38);
        ctx.stroke();
      }
      ctx.fillStyle = t.bgElevated;
      ctx.strokeStyle = t.textPrimary;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-10, -8);
      ctx.lineTo(8, -4);
      ctx.lineTo(8, 4);
      ctx.lineTo(-10, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Ablative heat shield on nose
      ctx.strokeStyle = ACCENTS.lorentz.hex;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-10, -8);
      ctx.lineTo(-10, 8);
      ctx.stroke();
      ctx.restore();

      const statusTxt =
        d.outcome === 'burnup'
          ? 'ZU STEIL: VERGLÜHEN'
          : d.outcome === 'skip'
            ? 'ZU FLACH: ABPRALL'
            : d.blackout
              ? 'PLASMA-BLACKOUT'
              : 'SICHERER KORRIDOR';
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Wiedereintritt h(v) · α = −${d.entryAngleDeg.toFixed(1).replace('.', ',')}° · ${statusTxt}`, x0 + 12, y0 + 20, MONO_SM, 10, 'left');

      // Right: Re-Entry Cockpit Telemetry Gauges (Instrument 3!)
      drawEnergySankeyPanel(ctx, x0 + leftW, y0, iw - leftW, ih, t, {
        title: 'Kapsel-Telemetrie',
        totalLabel: d.blackout ? 'FUNKBLACKOUT' : 'LINK OK',
        items: [
          { label: 'Höhe h', value: d.altKm, max: 120, unit: 'km', accent: 'magnetic' },
          { label: 'Tempo v', value: d.vNowKms, max: 11.5, unit: 'km/s', accent: 'motion' },
          { label: 'Bremslast', value: d.gLoad, max: 15, unit: 'g', accent: d.gLoad > 9 ? 'lorentz' : 'electric' },
          { label: 'Hitzeschild', value: d.shieldTempC, max: 2500, unit: '°C', accent: d.shieldTempC > 1600 ? 'lorentz' : 'electric' },
        ],
      });
      return;
    }

    case 'capCern': {
      const d = spec.capCern;
      if (!d) return;
      drawSwissCard(ctx, x0, y0, iw, ih, t, ACCENTS.magnetic.hex);
      const cx = x0 + iw * 0.5;
      const cy = y0 + ih * 0.54;
      const maxR = Math.min(iw * 0.42, ih * 0.44);

      // Concentric CMS Detector Onion Slices with radially staggered non-overlapping callout labels!
      const layers: Array<{ frac: number; label: string; col: string; angDeg: number }> = [
        { frac: 1.0, label: 'Myonkammern', col: 'rgba(146, 208, 80, 0.14)', angDeg: -165 },
        { frac: 0.78, label: '3,8 T Solenoid', col: 'rgba(76, 168, 224, 0.14)', angDeg: 156 },
        { frac: 0.66, label: 'HCAL (Hadronen)', col: 'rgba(224, 82, 99, 0.16)', angDeg: -135 },
        { frac: 0.48, label: 'ECAL (e⁻ / γ)', col: 'rgba(229, 160, 36, 0.18)', angDeg: 122 },
        { frac: 0.32, label: 'Silizium-Tracker', col: 'rgba(255, 255, 255, 0.06)', angDeg: -98 },
      ];
      for (const l of layers) {
        ctx.fillStyle = l.col;
        ctx.strokeStyle = t.borderStrong;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, cy, maxR * l.frac, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Draw clean external/ring callout pointers so zero labels collide!
      for (const l of layers) {
        const rad = (l.angDeg * Math.PI) / 180;
        const rMid = maxR * (l.frac - 0.06);
        const px = cx + Math.cos(rad) * rMid;
        const py = cy + Math.sin(rad) * rMid;
        const lx = cx + Math.cos(rad) * (maxR + 24);
        const ly = cy + Math.sin(rad) * (maxR + 18);
        ctx.strokeStyle = t.borderStrong;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(lx, ly);
        ctx.stroke();
        ctx.fillStyle = t.textSecondary;
        drawMathText(ctx, l.label, lx + (Math.cos(rad) < 0 ? -4 : 4), ly + 3, MONO_XS, 8.8, Math.cos(rad) < 0 ? 'right' : 'left');
      }

      // Draw actual particle trajectory from center outward to +x/top-right!
      const stopFrac = d.muonHit ? 0.98 : d.hcalDeposit > 0.5 ? 0.62 : 0.44;
      const curveFactor = d.trackerHit ? Math.min(0.65, 1.8 / Math.max(0.4, d.radiusM)) : 0;
      ctx.strokeStyle = d.trackerHit ? ACCENTS.magnetic.hex : ACCENTS.electric.hex;
      ctx.lineWidth = 2.6;
      if (!d.trackerHit) ctx.setLineDash([5, 4]);
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const u = (i / 40) * stopFrac;
        const rPx = u * maxR;
        const ang = -0.35 - u * curveFactor;
        const px = cx + Math.cos(ang) * rPx;
        const py = cy + Math.sin(ang) * rPx;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Calorimeter energy shower starburst at deposit layer!
      const endAng = -0.35 - stopFrac * curveFactor;
      const ex = cx + Math.cos(endAng) * stopFrac * maxR;
      const ey = cy + Math.sin(endAng) * stopFrac * maxR;
      if (d.ecalDeposit > 0.5 || d.hcalDeposit > 0.5) {
        ctx.fillStyle = d.ecalDeposit > 0.5 ? ACCENTS.electric.hex : ACCENTS.lorentz.hex;
        ctx.beginPath();
        ctx.arc(ex, ey, 11, 0, Math.PI * 2);
        ctx.fill();
      }
      if (d.muonHit) {
        ctx.fillStyle = ACCENTS.motion.hex;
        ctx.beginPath();
        ctx.arc(ex, ey, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `CMS-Querschnitt (B = ${d.bTesla.toFixed(1).replace('.', ',')} T · E = ${d.energyGev} GeV)`, x0 + 14, y0 + 20, MONO_SM, 10, 'left');
      return;
    }

    case 'capEvPowertrain': {
      const d = spec.capEvPowertrain;
      if (!d) return;
      const topH = Math.max(138, ih * 0.47);
      const botY = y0 + topH + 8;
      const botH = ih - topH - 8;

      // TOP SCENE: Sleek EV side silhouette (driving on sloped road OR charging at HPC station!)
      drawSwissCard(ctx, x0, y0, iw, topH, t, d.mode === 'charge' ? ACCENTS.motion.hex : ACCENTS.electric.hex);
      const carCx = x0 + (d.mode === 'charge' ? iw * 0.56 : iw * 0.48);
      const roadY = y0 + topH - 28;

      ctx.save();
      if (d.mode === 'drive' || d.mode === 'dynamic') {
        const slopeRad = -Math.atan(d.gradePct / 100) * 1.4;
        ctx.translate(carCx, roadY);
        ctx.rotate(slopeRad);
        // Road surface + scrolling dashes
        ctx.strokeStyle = d.mode === 'dynamic' ? ACCENTS.electric.hex : t.borderStrong;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-iw * 0.44, 0);
        ctx.lineTo(iw * 0.44, 0);
        ctx.stroke();
        const dashStep = 48;
        const dashOff = (d.time * d.speedKmh * 1.8) % dashStep;
        ctx.strokeStyle = 'rgba(255,255,255,0.34)';
        ctx.lineWidth = 2;
        for (let dx = iw * 0.44 - dashOff; dx > -iw * 0.44; dx -= dashStep) {
          ctx.beginPath();
          ctx.moveTo(dx, 6);
          ctx.lineTo(dx - 18, 6);
          ctx.stroke();
        }

        // DWPT Embedded Road Induction Coils & Resonant Magnetic Coupling Waves!
        if (d.mode === 'dynamic') {
          const padStep = 76;
          const padOff = (d.time * d.speedKmh * 1.6) % padStep;
          for (let px = -iw * 0.4; px <= iw * 0.4; px += padStep) {
            const xPad = px - padOff;
            const nearCar = Math.abs(xPad) < 62;
            ctx.fillStyle = nearCar ? 'rgba(229, 160, 36, 0.72)' : 'rgba(76, 168, 224, 0.28)';
            ctx.fillRect(xPad - 20, 2, 40, 6);
            if (nearCar) {
              // Pulsing upward induction field arcs coupling into underfloor EV battery!
              for (let r = 1; r <= 3; r++) {
                const ph = (d.time * 4 + r * 0.33) % 1;
                ctx.strokeStyle = `rgba(146, 208, 80, ${0.85 * (1 - ph)})`;
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.arc(xPad, 2, 8 + ph * 20, Math.PI * 1.15, Math.PI * 1.85);
                ctx.stroke();
              }
            }
          }
        }

        // Aerodynamic drag streamlines over vehicle roof
        const nSt = 4;
        for (let i = 0; i < nSt; i++) {
          const sy = -22 - i * 11;
          ctx.strokeStyle = 'rgba(76, 168, 224, 0.35)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-140, sy);
          ctx.quadraticCurveTo(-20, sy - 10, 120, sy - 2);
          ctx.stroke();
        }
        ctx.translate(0, -16);
      } else {
        // Charging bay floor + HPC Fast-Charging Station on left!
        ctx.strokeStyle = t.borderStrong;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x0 + 18, roadY);
        ctx.lineTo(x0 + iw - 18, roadY);
        ctx.stroke();

        const stX = x0 + iw * 0.16;
        ctx.fillStyle = '#1e2530';
        ctx.strokeStyle = ACCENTS.motion.hex;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(stX - 24, roadY - 94, 48, 94, [6, 6, 0, 0]);
        ctx.fill();
        ctx.stroke();
        // Station screen
        ctx.fillStyle = 'rgba(116, 198, 122, 0.22)';
        ctx.fillRect(stX - 18, roadY - 82, 36, 26);
        ctx.fillStyle = ACCENTS.motion.hex;
        drawMathText(ctx, `${d.pChargeKw.toFixed(0)} kW`, stX, roadY - 65, MONO_XS, 8.5, 'center');
        drawMathText(ctx, `HPC ${d.chargerKw}`, stX, roadY - 100, MONO_XS, 8.5, 'center');

        // Curved charging cable with animated pulsing energy dots flowing into vehicle!
        const portX = carCx - 66;
        const portY = roadY - 34;
        ctx.strokeStyle = ACCENTS.motion.hex;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(stX + 24, roadY - 58);
        ctx.bezierCurveTo(stX + 74, roadY - 12, portX - 42, roadY - 8, portX, portY);
        ctx.stroke();
        for (let k = 0; k < 5; k++) {
          const u = (d.time * (0.45 + d.pChargeKw / 260) + k / 5) % 1;
          const bx = (1 - u) * (stX + 24) + u * portX;
          const by = roadY - 58 * (1 - u) - 34 * u + Math.sin(u * Math.PI) * 30;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(bx, by, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.translate(carCx, roadY - 16);
      }

      // Draw sleek RIGHT-FACING (+x) EV fastback silhouette centered at (0, 0)
      // Short rear hatchback on LEFT (-78..-44), angled front windshield (+16..+44), long low nose on RIGHT (+44..+84)!
      const bodyG = ctx.createLinearGradient(0, -44, 0, 8);
      bodyG.addColorStop(0, d.evModel === 'perf800' ? '#4f86c6' : '#64748b');
      bodyG.addColorStop(1, '#1e293b');
      ctx.fillStyle = bodyG;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-78, 2);
      ctx.lineTo(-78, -16);
      ctx.lineTo(-56, -24);
      ctx.lineTo(-26, -40);
      ctx.lineTo(14, -40);
      ctx.lineTo(44, -22);
      ctx.lineTo(78, -14);
      ctx.lineTo(84, -4);
      ctx.lineTo(84, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glass cabin greenhouse + B-pillar (raked front windshield on RIGHT!)
      ctx.fillStyle = 'rgba(130, 195, 255, 0.3)';
      ctx.beginPath();
      ctx.moveTo(-48, -22);
      ctx.lineTo(-24, -36);
      ctx.lineTo(12, -36);
      ctx.lineTo(38, -21);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-4, -36);
      ctx.lineTo(-4, -21);
      ctx.stroke();

      // Rear LED taillight on LEFT (-78) & front LED headlight + forward beam cone on RIGHT (+84)!
      ctx.fillStyle = d.pBattKw < 0 ? '#ff3b30' : '#c0392b';
      ctx.fillRect(-80, -15, 5, 8);
      ctx.fillStyle = '#fff5cc';
      ctx.fillRect(79, -11, 5, 6);
      if (d.mode !== 'charge') {
        const beamG = ctx.createLinearGradient(84, -8, 152, -8);
        beamG.addColorStop(0, 'rgba(255, 244, 196, 0.32)');
        beamG.addColorStop(1, 'rgba(255, 244, 196, 0.0)');
        ctx.fillStyle = beamG;
        ctx.beginPath();
        ctx.moveTo(84, -11);
        ctx.lineTo(152, -22);
        ctx.lineTo(152, 4);
        ctx.lineTo(84, -4);
        ctx.closePath();
        ctx.fill();
      }

      // Translucent underfloor HV Battery Pack with live SoC fill bar!
      ctx.fillStyle = '#0d131a';
      ctx.fillRect(-44, -9, 88, 11);
      ctx.fillStyle = d.socPct > 25 ? ACCENTS.motion.hex : ACCENTS.lorentz.hex;
      ctx.fillRect(-43, -8, 86 * (d.socPct / 100), 9);
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 1;
      ctx.strokeRect(-44, -9, 88, 11);

      // Rotating wheels (spinning clockwise for forward motion +x!)
      const wheelRot = d.mode !== 'charge' ? d.time * d.speedKmh * 0.14 : 0;
      for (const wx of [-48, 48]) {
        ctx.fillStyle = '#0b0e12';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(wx, 4, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.3;
        for (let s = 0; s < 3; s++) {
          const a = wheelRot + (s * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(wx - Math.cos(a) * 8, 4 - Math.sin(a) * 8);
          ctx.lineTo(wx + Math.cos(a) * 8, 4 + Math.sin(a) * 8);
          ctx.stroke();
        }
      }
      // Forward force/velocity indicators on EV
      if (d.mode !== 'charge' && d.speedKmh > 5) {
        drawVecArrow(ctx, 88, -20, 88 + Math.min(58, 18 + d.speedKmh * 0.25), -20, ACCENTS.motion.hex, 2.2);
        ctx.fillStyle = ACCENTS.motion.hex;
        drawMathText(ctx, `v → ${d.speedKmh} km/h`, 92, -30, MONO_XS, 8.8, 'left');
        if (d.pAeroKw > 1.5) {
          const dragLen = Math.min(52, 16 + d.pAeroKw * 0.7);
          drawVecArrow(ctx, -84, -22, -84 - dragLen, -22, ACCENTS.lorentz.hex, 2);
          ctx.fillStyle = ACCENTS.lorentz.hex;
          drawMathText(ctx, 'F_Luft', -88 - dragLen, -19, MONO_XS, 8.5, 'right');
        }
      }
      ctx.restore();

      ctx.fillStyle = t.textPrimary;
      drawMathText(
        ctx,
        d.mode === 'charge'
          ? `${d.evLabel} · SoC ${d.socPct.toFixed(1).replace('.', ',')} % · ${d.uPackV.toFixed(0)} V · ${d.iChargeA.toFixed(0)} A (${d.battTempC.toFixed(0)} °C)`
          : d.mode === 'dynamic'
            ? `Induktionsspur +${d.pRoadIndKw.toFixed(0)} kW @ ${d.speedKmh} km/h · SoC ${d.socPct.toFixed(1).replace('.', ',')} % (${d.pBattKw < 0 ? 'lädt netto!' : 'entlädt'})`
            : `${d.evLabel} · ${d.speedKmh} km/h · Steigung ${d.gradePct} % · SoC ${d.socPct.toFixed(0)} %`,
        x0 + 14,
        y0 + 19,
        MONO_SM,
        9.8,
        'left'
      );

      // BOTTOM SANKEY: Charge, Dynamic DWPT, or Drive breakdown!
      if (d.mode === 'dynamic') {
        const maxD = Math.max(40, d.pRoadIndKw * 1.15, d.pAeroKw + d.pRollKw + Math.abs(d.pClimbKw) + 12);
        drawEnergySankeyPanel(ctx, x0, botY, iw, botH, t, {
          title: `Induktive Fahrbahn-Bilanz (Spulen ${d.roadCoilKw} kW → Empfänger +${d.pRoadIndKw.toFixed(1).replace('.', ',')} kW)`,
          totalLabel: d.pBattKw < 0 ? `Netto +${Math.abs(d.pBattKw).toFixed(1).replace('.', ',')} kW` : `Netto −${d.pBattKw.toFixed(1).replace('.', ',')} kW`,
          items: [
            { label: 'Induktionsspur übertragen P_Ind', value: d.pRoadIndKw, max: maxD, unit: 'kW', accent: 'motion' },
            { label: d.pBattKw < 0 ? 'Netto-Akku-Zuladung während Fahrt' : 'Netto-Akku-Entnahme', value: Math.abs(d.pBattKw), max: maxD, unit: 'kW', accent: d.pBattKw < 0 ? 'electric' : 'lorentz' },
            { label: 'Luftwiderstand P_Luft (∝ v³)', value: d.pAeroKw, max: maxD, unit: 'kW', accent: 'lorentz' },
            { label: 'Roll-, Steigungs- & Koppelverluste', value: d.pRollKw + Math.max(0, d.pClimbKw) + d.pLossInvMotKw, max: maxD, unit: 'kW', accent: 'magnetic' },
          ],
        });
      } else if (d.mode === 'charge') {
        const maxC = Math.max(40, d.chargerKw);
        drawEnergySankeyPanel(ctx, x0, botY, iw, botH, t, {
          title: `CC-CV-Ladebilanz (${d.socPct >= 80 ? 'CV-Abregelung aktiv' : 'CC-Schnellladephase'})`,
          totalLabel: `80 % in ~${d.timeTo80Min.toFixed(0)} min`,
          items: [
            { label: 'Ladesäule abgegeben P_Laden', value: d.pChargeKw, max: maxC, unit: 'kW', accent: 'motion' },
            { label: 'Netto in Akkuzellen gespeichert', value: Math.abs(d.pBattKw), max: maxC, unit: 'kW', accent: 'electric' },
            { label: 'Wärmeverlust I²·R_i (Zellen)', value: d.pLossRintKw, max: Math.max(15, maxC * 0.25), unit: 'kW', accent: 'lorentz' },
            { label: 'Ladeelektronik / Wandlerverluste', value: d.pLossInvMotKw, max: Math.max(15, maxC * 0.25), unit: 'kW', accent: 'magnetic' },
          ],
        });
      } else {
        const maxP = Math.max(25, Math.abs(d.pBattKw) * 1.1, d.pAeroKw + d.pRollKw + Math.abs(d.pClimbKw) + 8);
        drawEnergySankeyPanel(ctx, x0, botY, iw, botH, t, {
          title: 'Energiefluss-Kette: Akku (R_i) → Inverter/Motor → Straße',
          totalLabel: `Reichweite ${d.rangeKm >= 1199 ? '>1200' : d.rangeKm.toFixed(0)} km`,
          items: [
            { label: d.pBattKw < 0 ? 'Akku-Ladung (Rekuperation)' : 'Akku-Gesamtleistung P_Akku', value: Math.abs(d.pBattKw), max: maxP, unit: 'kW', accent: d.pBattKw < 0 ? 'motion' : 'electric' },
            { label: 'Luftwiderstand P_Luft (∝ v³)', value: d.pAeroKw, max: maxP, unit: 'kW', accent: 'lorentz' },
            { label: 'Rollwiderstand P_Roll & Verluste', value: d.pRollKw + d.pLossInvMotKw + d.pLossRintKw, max: maxP, unit: 'kW', accent: 'magnetic' },
            { label: d.pClimbKw >= 0 ? 'Steigungsleistung' : 'Bergab-Rückgewinnung', value: Math.abs(d.pClimbKw), max: maxP, unit: 'kW', accent: d.pClimbKw >= 0 ? 'forceEl' : 'motion' },
          ],
        });
      }
      return;
    }

    case 'capTrain': {
      const d = spec.capTrain;
      if (!d) return;
      const topH = Math.max(155, ih * 0.56);
      const botY = y0 + topH + 8;
      const botH = ih - topH - 8;
      drawSwissCard(ctx, x0, y0, iw, topH, t, d.curveOverSpeed ? ACCENTS.lorentz.hex : ACCENTS.electric.hex);

      const gfTrain = getGpuFluidB();
      const vRelKmh = Math.max(20, d.vKmh + d.headwindKmh);
      const fluidX0 = x0 + 6;
      const fluidY0 = y0 + 22;
      const fluidW = iw - 12;
      const fluidH = topH - 26;

      const trackY = y0 + topH - 28;
      const catY = trackY - 64;
      const trainW = fluidW * 0.755;
      const trainX0 = fluidX0 + fluidW * 0.115;
      const carCount = 5;
      const gap = 4;
      const carW = (trainW - (carCount - 1) * gap) / carCount;
      const carH = 34;
      const carTop = trackY - carH - 7;

      // Exact WebGL UV coordinates (horizontally flipped: train faces +x, wind enters from right)
      const uNose = (fluidX0 + fluidW - (trainX0 + trainW)) / fluidW;
      const uTail = (fluidX0 + fluidW - trainX0) / fluidW;
      const panX = trainX0 + carW * 1.5 + gap;
      const uPan = (fluidX0 + fluidW - panX) / fluidW;
      const vTrack = (fluidY0 + fluidH - trackY) / fluidH;
      const vBot = (fluidY0 + fluidH - (carTop + carH)) / fluidH;
      const vTop = (fluidY0 + fluidH - carTop) / fluidH;
      const vPanTop = d.pantographOn ? (fluidY0 + fluidH - catY) / fluidH : 0;

      const gpuTrain =
        d.showFlow && gfTrain
          ? gfTrain.renderGpuFluid2D({
              obstacle: {
                kind: 'trainSide',
                cwFactor: d.cwFactor,
                vBot,
                vTop,
                vTrack,
                uNose,
                uTail,
                uPan,
                vPanTop,
              },
              flowSpeed: Math.max(0.55, Math.min(2.2, vRelKmh / 145)),
              vorticity: Math.max(4, Math.min(22, d.turbulence * 1.15 + (vRelKmh / 300) * 6)),
              visMode: d.flowStyle === 'vortices' ? 'vorticity' : d.flowStyle === 'dense' ? 'pressure' : 'dye',
              lightTheme: false,
              simKey: 'cap-train-2d',
            })
          : null;
      if (gpuTrain) {
        // Flip horizontally: train faces RIGHT (+x), so oncoming airflow enters from RIGHT (-x)
        ctx.save();
        ctx.globalAlpha = 0.92;
        ctx.translate(x0 + iw - 6, y0 + 22);
        ctx.scale(-1, 1);
        ctx.drawImage(gpuTrain, 0, 0, fluidW, fluidH);
        ctx.restore();
      }

      const scrollPx = (d.distM * 3.8) % 120;

      // Overhead catenary wire & passing steel masts
      ctx.strokeStyle = 'rgba(200, 215, 235, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x0 + 14, catY);
      ctx.lineTo(x0 + iw - 14, catY);
      ctx.stroke();
      for (let mx = x0 + iw - scrollPx; mx > x0 + 18; mx -= 140) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(mx, catY - 12);
        ctx.lineTo(mx, trackY);
        ctx.stroke();
      }

      // Steel rail glowing slightly orange when eddy-current brake heats it!
      const heatGlow = Math.min(1, Math.max(0, (d.railTempC - 28) / 80));
      ctx.strokeStyle = heatGlow > 0.15 ? `rgba(240, 120, 48, ${0.45 + heatGlow * 0.55})` : '#94a3b8';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(x0 + 14, trackY);
      ctx.lineTo(x0 + iw - 14, trackY);
      ctx.stroke();
      // Passing track sleepers
      const sleeperStep = 22;
      const sOff = (d.distM * 3.8) % sleeperStep;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 2;
      for (let sx = x0 + iw - 18 - sOff; sx > x0 + 18; sx -= sleeperStep) {
        ctx.beginPath();
        ctx.moveTo(sx, trackY + 2);
        ctx.lineTo(sx - 4, trackY + 9);
        ctx.stroke();
      }

      // 5-car ICE-3 train aligned 1:1 to the WebGL2 Navier-Stokes obstacle!

      if (d.tunnelOn) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.moveTo(x0 + 14, catY - 10);
        ctx.lineTo(x0 + iw - 14, catY - 10);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      for (let i = 0; i < carCount; i++) {
        const cx0 = trainX0 + i * (carW + gap);
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        if (i === carCount - 1) {
          // Aerodynamic right-facing ICE-3 nose!
          ctx.moveTo(cx0, carTop + carH);
          ctx.lineTo(cx0, carTop);
          ctx.lineTo(cx0 + carW * 0.58, carTop);
          ctx.quadraticCurveTo(cx0 + carW * 0.92, carTop + 5, cx0 + carW, carTop + carH - 4);
          ctx.lineTo(cx0 + carW, carTop + carH);
          ctx.closePath();
        } else if (i === 0) {
          // Aerodynamic rear end-car!
          ctx.moveTo(cx0, carTop + carH);
          ctx.quadraticCurveTo(cx0 + carW * 0.08, carTop + 5, cx0 + carW * 0.42, carTop);
          ctx.lineTo(cx0 + carW, carTop);
          ctx.lineTo(cx0 + carW, carTop + carH);
          ctx.closePath();
        } else {
          ctx.roundRect(cx0, carTop, carW, carH, 2);
        }
        ctx.fill();
        ctx.stroke();

        // Iconic ICE crimson stripe
        ctx.fillStyle = '#d9383a';
        ctx.fillRect(cx0 + (i === 0 ? 12 : 1), carTop + carH - 11, carW - (i === 0 || i === carCount - 1 ? 14 : 2), 4.2);

        // Passenger window band
        ctx.fillStyle = '#1e293b';
        const winStart = i === 0 ? 22 : 6;
        const winEnd = i === carCount - 1 ? carW - 26 : carW - 6;
        for (let wx = winStart; wx < winEnd - 8; wx += 13) {
          ctx.fillRect(cx0 + wx, carTop + 8, 9, 10);
        }

        // Bogies with spinning wheel spokes + glowing Eddy-Current brake magnets under bogies when braking!
        const wRot = d.distM * 0.5;
        for (const bx of [cx0 + 16, cx0 + carW - 16]) {
          ctx.fillStyle = '#334155';
          ctx.beginPath();
          ctx.arc(bx, trackY - 3.5, 4.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(bx - Math.cos(wRot) * 3.4, trackY - 3.5 - Math.sin(wRot) * 3.4);
          ctx.lineTo(bx + Math.cos(wRot) * 3.4, trackY - 3.5 + Math.sin(wRot) * 3.4);
          ctx.stroke();
        }
        if (d.fEddyKn > 5) {
          ctx.fillStyle = ACCENTS.electric.hex;
          ctx.fillRect(cx0 + 22, trackY - 5, carW - 44, 3.5);
        }
      }

      // Roof Pantograph on car 2 touching catenary wire (when enabled)!
      if (d.pantographOn) {
        const panX = trainX0 + carW * 1.5 + gap;
        ctx.strokeStyle = ACCENTS.electric.hex;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(panX - 10, carTop);
        ctx.lineTo(panX + 8, carTop - 14);
        ctx.lineTo(panX - 4, catY);
        ctx.moveTo(panX - 14, catY);
        ctx.lineTo(panX + 6, catY);
        ctx.stroke();
      }

      // ALL physical force vectors directly on the train!
      const noseX = trainX0 + trainW;
      const midY = carTop + carH * 0.5;
      const cgX = trainX0 + trainW * 0.5;
      const cgY = midY;

      // Vertical forces at center of gravity: F_G (down) & F_N (up, offset left to avoid F_res)
      drawVecArrow(ctx, cgX, cgY + 2, cgX, cgY + 34, '#94a3b8', 1.8);
      ctx.fillStyle = '#94a3b8';
      drawMathText(ctx, `F_G = ${d.fGravityKn.toFixed(0)} kN`, cgX + 6, cgY + 34, MONO_XS, 8, 'left');

      drawVecArrow(ctx, cgX - 24, cgY - 2, cgX - 24, cgY - 34, '#38bdf8', 1.8);
      ctx.fillStyle = '#38bdf8';
      drawMathText(ctx, `F_N = ${d.fNormalKn.toFixed(0)} kN`, cgX - 30, cgY - 28, MONO_XS, 8, 'right');

      // Net resultant force F_res above roof
      if (Math.abs(d.fNetKn) > 1) {
        const dirNet = d.fNetKn >= 0 ? 1 : -1;
        const lenNet = Math.min(72, 20 + Math.abs(d.fNetKn) * 0.22);
        drawVecArrow(ctx, cgX + 12, carTop - 18, cgX + 12 + dirNet * lenNet, carTop - 18, '#fbbf24', 2.4);
        ctx.fillStyle = '#fbbf24';
        drawMathText(
          ctx,
          `F_res = ${d.fNetKn >= 0 ? '+' : ''}${d.fNetKn.toFixed(0)} kN (a = ${d.aMs2 >= 0 ? '+' : ''}${d.aMs2.toFixed(2).replace('.', ',')} m/s²)`,
          cgX + 12 + dirNet * (lenNet * 0.5),
          carTop - 25,
          MONO_XS,
          8.2,
          'center'
        );
      }

      // Horizontal forces: F_Zug, F_Luft, F_Roll, F_Hang, F_Wirbel, F_Reib
      if (Math.abs(d.fTractionKn) > 1) {
        const dirT = d.fTractionKn >= 0 ? 1 : -1;
        const lenT = Math.min(68, 18 + Math.abs(d.fTractionKn) * 0.22);
        const colT = d.fTractionKn >= 0 ? ACCENTS.motion.hex : '#2dd4bf';
        drawVecArrow(ctx, noseX + 2, midY + 4, noseX + 2 + dirT * lenT, midY + 4, colT, 2.3);
        ctx.fillStyle = colT;
        drawMathText(ctx, `${d.fTractionKn >= 0 ? 'F_Zug' : 'F_Rekup'} ${Math.abs(d.fTractionKn).toFixed(0)} kN`, noseX + 4 + dirT * lenT, midY + 14, MONO_XS, 8, dirT > 0 ? 'right' : 'left');
      }
      if (d.fAeroKn > 0.5) {
        const lenA = Math.min(72, 16 + d.fAeroKn * 0.8);
        drawVecArrow(ctx, noseX - 6, carTop - 4, noseX - 6 - lenA, carTop - 4, ACCENTS.lorentz.hex, 2.2);
        ctx.fillStyle = ACCENTS.lorentz.hex;
        drawMathText(ctx, `F_Luft ${d.fAeroKn.toFixed(1).replace('.', ',')} kN`, noseX - 10 - lenA, carTop - 1, MONO_XS, 8.2, 'right');
      }
      if (d.fRollKn > 0.5) {
        const lenR = Math.min(48, 14 + d.fRollKn * 0.45);
        drawVecArrow(ctx, trainX0 + carW * 0.6, trackY - 3, trainX0 + carW * 0.6 - lenR, trackY - 3, '#60a5fa', 1.8);
        ctx.fillStyle = '#60a5fa';
        drawMathText(ctx, `F_Roll ${d.fRollKn.toFixed(1).replace('.', ',')} kN`, trainX0 + carW * 0.6 - lenR - 4, trackY + 14, MONO_XS, 7.8, 'right');
      }
      if (Math.abs(d.fGradeKn) > 0.5) {
        // fGradeKn > 0 = uphill (resists +x motion, points -x)
        const dirG = d.fGradeKn > 0 ? -1 : 1;
        const lenG = Math.min(58, 16 + Math.abs(d.fGradeKn) * 0.25);
        drawVecArrow(ctx, trainX0 + carW * 2.2, midY + 8, trainX0 + carW * 2.2 + dirG * lenG, midY + 8, '#f59e0b', 2.0);
        ctx.fillStyle = '#f59e0b';
        drawMathText(ctx, `F_Hang ${Math.abs(d.fGradeKn).toFixed(0)} kN`, trainX0 + carW * 2.2 + dirG * lenG, midY + 19, MONO_XS, 7.8, 'center');
      }
      if (d.fEddyKn > 1) {
        const lenE = Math.min(72, 18 + d.fEddyKn * 0.35);
        drawVecArrow(ctx, trainX0, midY + 4, trainX0 - lenE, midY + 4, ACCENTS.electric.hex, 2.3);
        ctx.fillStyle = ACCENTS.electric.hex;
        drawMathText(ctx, `F_Wirbel ${d.fEddyKn.toFixed(0)} kN`, trainX0 - lenE * 0.5, midY - 7, MONO_XS, 8, 'center');
      }
      if (d.fMechBrakeKn > 1) {
        const lenB = Math.min(64, 16 + d.fMechBrakeKn * 0.28);
        drawVecArrow(ctx, trainX0, midY + 16, trainX0 - lenB, midY + 16, '#fb923c', 2.0);
        ctx.fillStyle = '#fb923c';
        drawMathText(ctx, `F_Reib ${d.fMechBrakeKn.toFixed(0)} kN`, trainX0 - lenB - 4, midY + 19, MONO_XS, 7.8, 'right');
      }

      // Banked curve cross-section inset when in curve mode, otherwise Aerodynamic HUD Box!
      if (d.phase === 'curve') {
        const bx = x0 + iw - 126;
        const by = y0 + 26;
        ctx.fillStyle = t.bgCanvas;
        ctx.strokeStyle = d.curveOverSpeed ? ACCENTS.lorentz.hex : ACCENTS.magnetic.hex;
        ctx.lineWidth = 1.3;
        ctx.fillRect(bx, by, 112, 68);
        ctx.strokeRect(bx, by, 112, 68);
        ctx.save();
        ctx.translate(bx + 56, by + 48);
        ctx.rotate(-(d.cantMm / 1500) * 1.8);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-36, 0);
        ctx.lineTo(36, 0);
        ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-16, -24, 32, 22);
        ctx.restore();
        ctx.fillStyle = t.textSecondary;
        drawMathText(ctx, `u = ${d.cantMm} mm · R = ${d.curveRadiusM} m`, bx + 56, by + 13, MONO_XS, 8, 'center');
      } else {
        const hudW = 196;
        const hudH = 68;
        const hx = x0 + iw - hudW - 14;
        const hy = y0 + 24;
        ctx.fillStyle = 'rgba(11, 18, 32, 0.86)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
        ctx.lineWidth = 1.2;
        ctx.fillRect(hx, hy, hudW, hudH);
        ctx.strokeRect(hx, hy, hudW, hudH);
        ctx.fillStyle = '#7dd3fc';
        drawMathText(ctx, `v_rel = ${vRelKmh.toFixed(0)} km/h · M = ${d.mach.toFixed(2).replace('.', ',')}`, hx + 8, hy + 15, MONO_XS, 8.2, 'left');
        ctx.fillStyle = '#fbbf24';
        drawMathText(ctx, `q = ${d.qDynKpa.toFixed(2).replace('.', ',')} kPa · ρ = ${d.rhoKgM3.toFixed(2).replace('.', ',')} kg/m³`, hx + 8, hy + 30, MONO_XS, 8.2, 'left');
        ctx.fillStyle = '#e2e8f0';
        drawMathText(ctx, `P_Aero = ${d.pAeroMw.toFixed(2).replace('.', ',')} MW · Sr = ${d.strouhalHz.toFixed(0)} Hz`, hx + 8, hy + 45, MONO_XS, 8.2, 'left');
        ctx.fillStyle = d.fNetKn >= 0 ? '#4ade80' : '#f87171';
        drawMathText(ctx, `F_res = ${d.fNetKn >= 0 ? '+' : ''}${d.fNetKn.toFixed(0)} kN · F_Z = ${d.fCentripetalKn.toFixed(0)} kN`, hx + 8, hy + 60, MONO_XS, 8.2, 'left');
      }

      const massT = Math.round(d.massKg / 1000);
      ctx.fillStyle = t.textPrimary;
      drawMathText(
        ctx,
        `ICE 3 (${massT} t) · ${d.vKmh.toFixed(0)} km/h · Strecke ${(d.distM / 1000).toFixed(2).replace('.', ',')} km · Schiene ${d.railTempC.toFixed(0)} °C`,
        x0 + 14,
        y0 + 19,
        MONO_SM,
        9.8,
        'left'
      );

      // BOTTOM: Complete longitudinal & normal force balance bars
      drawEnergySankeyPanel(ctx, x0, botY, iw, botH, t, {
        title: `Alle Kräfte am Gesamtzug (${massT} t · Gegenwind ${d.headwindKmh >= 0 ? '+' : ''}${d.headwindKmh} km/h · Steigung ${d.gradePct} %)`,
        totalLabel: `F_res ${d.fNetKn >= 0 ? '+' : ''}${d.fNetKn.toFixed(0)} kN · ${d.pElectricMw >= 0 ? '+' : ''}${d.pElectricMw.toFixed(1).replace('.', ',')} MW`,
        items: [
          { label: d.fTractionKn >= 0 ? 'Antriebskraft F_Zug' : 'Rekuperations-Bremskraft', value: Math.abs(d.fTractionKn), max: 300, unit: 'kN', accent: 'motion' },
          { label: 'Luftwiderstand F_Luft ∝ (v+v_W)²', value: d.fAeroKn, max: 140, unit: 'kN', accent: 'lorentz' },
          { label: 'Wirbelstrombremse F_Wirbel', value: d.fEddyKn, max: 180, unit: 'kN', accent: 'electric' },
          { label: `Roll-, Hang- & Reibkraft (F_Roll+F_Hang+F_Reib)`, value: d.fRollKn + Math.abs(d.fGradeKn) + d.fMechBrakeKn, max: 260, unit: 'kN', accent: 'magnetic' },
        ],
      });
      return;
    }

    case 'capCarHighway': {
      const d = spec.capCarHighway;
      if (!d) return;
      if (d.scenario === 'curve') {
        // Split view: Left = Top-down curved highway with car & skid marks; Right = Kamm'scher Haftkreis!
        const leftW = iw * 0.56;
        drawSwissCard(ctx, x0, y0, leftW - 10, ih, t, d.skidding ? ACCENTS.lorentz.hex : ACCENTS.motion.hex);
        const arcCx = x0 + (leftW - 10) * 0.5;
        const arcCy = y0 + ih * 1.08;
        const arcR = Math.min(leftW * 0.72, ih * 0.82);

        // Curved asphalt ribbon
        ctx.strokeStyle = d.surface === 'ice' ? 'rgba(165, 220, 255, 0.35)' : d.surface === 'wet' ? 'rgba(65, 105, 145, 0.45)' : 'rgba(110, 120, 135, 0.42)';
        ctx.lineWidth = 44;
        ctx.beginPath();
        ctx.arc(arcCx, arcCy, arcR, -Math.PI * 0.82, -Math.PI * 0.18);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([10, 10]);
        ctx.beginPath();
        ctx.arc(arcCx, arcCy, arcR, -Math.PI * 0.82, -Math.PI * 0.18);
        ctx.stroke();
        ctx.setLineDash([]);

        // Car driving continuously FORWARD left-to-right along the curve (never reversing!)
        const sweepProg = (d.time * (0.14 + Math.max(0.05, d.vKmh / 420))) % 1;
        const carAng = -Math.PI * 0.78 + sweepProg * (Math.PI * 0.56);
        const driftOut = d.skidding ? Math.min(24, sweepProg * 28) : 0;
        const carX = arcCx + Math.cos(carAng) * (arcR + driftOut);
        const carY = arcCy + Math.sin(carAng) * (arcR + driftOut);

        // Tire skid-mark arcs behind rear tires when exceeding grip limit!
        if (d.skidding && sweepProg > 0.06) {
          ctx.strokeStyle = 'rgba(20, 24, 30, 0.75)';
          ctx.lineWidth = 2.4;
          for (const dr of [-5, 5]) {
            ctx.beginPath();
            ctx.arc(arcCx, arcCy, arcR + driftOut * 0.75 + dr, Math.max(-Math.PI * 0.78, carAng - 0.22), carAng);
            ctx.stroke();
          }
        }

        // Top-down car facing forward along tangent (+x local = front hood + bright headlights!)
        ctx.save();
        ctx.translate(carX, carY);
        ctx.rotate(carAng + Math.PI / 2 + (d.skidding ? 0.28 : 0));
        ctx.fillStyle = d.skidding ? ACCENTS.lorentz.hex : ACCENTS.electric.hex;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(-24, -11, 48, 22, [4, 7, 7, 4]);
        ctx.fill();
        ctx.stroke();
        // Front windshield on RIGHT (+x) & rear window on LEFT (-x)
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(3, -8, 10, 16);
        ctx.fillRect(-15, -7, 7, 14);
        // Front headlights (+x) & red taillights (-x)
        ctx.fillStyle = '#fff5cc';
        ctx.fillRect(21, -9, 3, 4);
        ctx.fillRect(21, 5, 3, 4);
        ctx.fillStyle = '#ff3b30';
        ctx.fillRect(-24, -9, 3, 4);
        ctx.fillRect(-24, 5, 3, 4);
        ctx.restore();

        // Tangent velocity vector v (forward!) + Centripetal force F_Z (inward toward curve center!)
        const tx = -Math.sin(carAng);
        const ty = Math.cos(carAng);
        drawVecArrow(ctx, carX, carY, carX + tx * 48, carY + ty * 48, ACCENTS.motion.hex, 2.2);
        ctx.fillStyle = ACCENTS.motion.hex;
        drawMathText(ctx, 'v', carX + tx * 56, carY + ty * 56, MONO_XS, 9.2, 'center');

        const nx = -Math.cos(carAng);
        const ny = -Math.sin(carAng);
        drawVecArrow(ctx, carX, carY, carX + nx * 56, carY + ny * 56, ACCENTS.magnetic.hex, 2.5);
        ctx.fillStyle = ACCENTS.magnetic.hex;
        drawMathText(ctx, `F_Z = ${d.fCentripetalKn.toFixed(1).replace('.', ',')} kN`, carX + nx * 64, carY + ny * 64, MONO_XS, 9.2, 'center');
        ctx.fillStyle = t.textPrimary;
        drawMathText(ctx, `Kurve R = ${d.curveRadiusM} m · Überhöhung β = ${d.bankDeg}° · v_max = ${d.vCurveMaxKmh.toFixed(0)} km/h`, x0 + 12, y0 + 20, MONO_SM, 9.6, 'left');

        // Right: Kamm'scher Haftkreis (Grip Circle)
        const rx = x0 + leftW;
        const rw = iw - leftW;
        drawSwissCard(ctx, rx, y0, rw, ih, t, d.skidding ? ACCENTS.lorentz.hex : ACCENTS.magnetic.hex);
        const kcx = rx + rw * 0.5;
        const kcy = y0 + ih * 0.56;
        const kR = Math.min(rw * 0.34, ih * 0.34);
        ctx.fillStyle = d.skidding ? 'rgba(224, 82, 99, 0.14)' : 'rgba(116, 198, 122, 0.12)';
        ctx.strokeStyle = d.skidding ? ACCENTS.lorentz.hex : ACCENTS.motion.hex;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(kcx, kcy, kR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        const ratio = Math.min(1.45, d.fCentripetalKn / Math.max(1, d.fGripMaxKn));
        drawVecArrow(ctx, kcx, kcy, kcx + kR * ratio, kcy, d.skidding ? ACCENTS.lorentz.hex : ACCENTS.electric.hex, 2.8);
        ctx.fillStyle = t.textPrimary;
        drawMathText(ctx, "Kamm'scher Haftkreis", rx + 12, y0 + 20, MONO_SM, 9.8, 'left');
        ctx.fillStyle = t.textSecondary;
        drawMathText(ctx, `Haftgrenze F_H,max = ${d.fGripMaxKn.toFixed(1).replace('.', ',')} kN`, kcx, kcy + kR + 18, MONO_XS, 9, 'center');
      } else {
        // Highway & Emergency Brake side-profile scene + glowing brake discs + aquaplaning water spray!
        const topH = Math.max(150, ih * 0.55);
        const botY = y0 + topH + 8;
        const botH = ih - topH - 8;
        drawSwissCard(ctx, x0, y0, iw, topH, t, d.aquaplaning ? ACCENTS.lorentz.hex : ACCENTS.electric.hex);
        const roadY = y0 + topH - 28;
        // Asphalt / wet shimmer / ice tint + explicit right-to-left scrolling dashes & roadside posts!
        ctx.fillStyle = d.surface === 'ice' ? 'rgba(165, 224, 255, 0.28)' : d.surface === 'wet' ? 'rgba(56, 114, 168, 0.3)' : 'rgba(100, 110, 125, 0.25)';
        ctx.fillRect(x0 + 12, roadY, iw - 24, 16);
        const dashStep = 52;
        const dashOff = (d.distM * 7) % dashStep;
        ctx.strokeStyle = 'rgba(255,255,255,0.48)';
        ctx.lineWidth = 2.2;
        for (let dx = x0 + iw - 18 - dashOff; dx > x0 + 22; dx -= dashStep) {
          ctx.beginPath();
          ctx.moveTo(dx, roadY + 8);
          ctx.lineTo(dx - 20, roadY + 8);
          ctx.stroke();
        }
        // Scrolling highway delineator posts (Leitpfosten) behind guardrail for unmistakable forward motion (+x)!
        const postStep = 130;
        const postOff = (d.distM * 7) % postStep;
        for (let px = x0 + iw - 22 - postOff; px > x0 + 22; px -= postStep) {
          ctx.fillStyle = 'rgba(203, 213, 225, 0.35)';
          ctx.fillRect(px, roadY - 14, 3, 14);
          ctx.fillStyle = ACCENTS.electric.hex;
          ctx.fillRect(px, roadY - 11, 3, 4);
        }

        const carX = x0 + iw * 0.48;
        const pitch = d.scenario === 'emergency' && d.vKmh > 2 ? 0.05 : d.aMs2 > 1.5 ? -0.03 : 0;
        ctx.save();
        ctx.translate(carX, roadY - 15);
        ctx.rotate(pitch);
        // Sculpted RIGHT-FACING (+x) sedan silhouette:
        // Short rear trunk LEFT (-82..-54), cabin (-54..+14), raked windshield (+14..+44), long low front hood RIGHT (+44..+86)!
        const cg = ctx.createLinearGradient(0, -40, 0, 8);
        cg.addColorStop(0, '#94a3b8');
        cg.addColorStop(1, '#334155');
        ctx.fillStyle = cg;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-82, 2);
        ctx.lineTo(-82, -16);
        ctx.lineTo(-56, -21);
        ctx.lineTo(-28, -38);
        ctx.lineTo(14, -38);
        ctx.lineTo(44, -20);
        ctx.lineTo(80, -13);
        ctx.lineTo(86, -4);
        ctx.lineTo(86, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Side cabin glass + B-pillar
        ctx.fillStyle = 'rgba(130, 195, 255, 0.3)';
        ctx.beginPath();
        ctx.moveTo(-48, -20);
        ctx.lineTo(-25, -34);
        ctx.lineTo(12, -34);
        ctx.lineTo(38, -19);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-6, -34);
        ctx.lineTo(-6, -19);
        ctx.stroke();
        // Rear brake/taillight on LEFT (-84) & front LED headlight + beam cone on RIGHT (+84)!
        ctx.fillStyle = d.fBrakeKn > 0.3 ? '#ff2d20' : '#b83227';
        ctx.fillRect(-84, -15, 5, 9);
        if (d.fBrakeKn > 0.3) {
          ctx.fillStyle = 'rgba(255, 45, 32, 0.32)';
          ctx.beginPath();
          ctx.arc(-84, -10, 12, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#fff5cc';
        ctx.fillRect(80, -11, 6, 6);
        const hlG = ctx.createLinearGradient(86, -8, 158, -8);
        hlG.addColorStop(0, 'rgba(255, 244, 196, 0.34)');
        hlG.addColorStop(1, 'rgba(255, 244, 196, 0.0)');
        ctx.fillStyle = hlG;
        ctx.beginPath();
        ctx.moveTo(86, -11);
        ctx.lineTo(158, -22);
        ctx.lineTo(158, 4);
        ctx.lineTo(86, -4);
        ctx.closePath();
        ctx.fill();

        // Wheels rotating CLOCKWISE (+wRot) for forward rightwards (+x) travel + glowing brake rotors!
        const discGlow = Math.min(1, Math.max(0, (d.discTempC - 140) / 480));
        const wRot = d.distM * 0.4;
        for (const wx of [-50, 50]) {
          ctx.fillStyle = '#090b0f';
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(wx, 4, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          if (discGlow > 0.08) {
            ctx.fillStyle = `rgba(255, ${Math.round(180 - discGlow * 120)}, 36, ${0.4 + discGlow * 0.6})`;
            ctx.beginPath();
            ctx.arc(wx, 4, 7.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 1.2;
          for (let sp = 0; sp < 2; sp++) {
            const a = wRot + (sp * Math.PI) / 2;
            ctx.beginPath();
            ctx.moveTo(wx - Math.cos(a) * 8, 4 - Math.sin(a) * 8);
            ctx.lineTo(wx + Math.cos(a) * 8, 4 + Math.sin(a) * 8);
            ctx.stroke();
          }
        }
        // Aquaplaning water spray behind rear tires (-x)!
        if (d.surface === 'wet' && d.vKmh > 35) {
          ctx.strokeStyle = d.aquaplaning ? ACCENTS.lorentz.hex : ACCENTS.magnetic.hex;
          ctx.lineWidth = 1.6;
          for (let k = 0; k < 5; k++) {
            const ang = Math.PI - 0.25 - k * 0.16;
            const len = d.aquaplaning ? 34 : 18;
            ctx.beginPath();
            ctx.moveTo(-54, 12);
            ctx.lineTo(-54 + Math.cos(ang) * len, 12 - Math.sin(ang) * len);
            ctx.stroke();
          }
        }
        ctx.restore();

        // Labeled Force & Velocity arrows!
        if (d.vKmh > 2) {
          drawVecArrow(ctx, carX + 88, roadY - 40, carX + 88 + Math.min(54, 18 + d.vKmh * 0.18), roadY - 40, ACCENTS.electric.hex, 2);
          ctx.fillStyle = ACCENTS.electric.hex;
          drawMathText(ctx, `v → ${d.vKmh.toFixed(0)} km/h`, carX + 94, roadY - 48, MONO_XS, 8.8, 'left');
        }
        if (d.fDriveKn > 0.3) {
          const lenD = Math.min(72, 16 + d.fDriveKn * 8);
          drawVecArrow(ctx, carX + 88, roadY - 22, carX + 88 + lenD, roadY - 22, ACCENTS.motion.hex, 2.4);
          ctx.fillStyle = ACCENTS.motion.hex;
          drawMathText(ctx, `F_Motor = ${d.fDriveKn.toFixed(1).replace('.', ',')} kN`, carX + 90 + lenD * 0.5, roadY - 10, MONO_XS, 8.5, 'center');
        }
        if (d.fBrakeKn > 0.3) {
          const lenB = Math.min(82, 18 + d.fBrakeKn * 5);
          drawVecArrow(ctx, carX - 86, roadY - 22, carX - 86 - lenB, roadY - 22, ACCENTS.lorentz.hex, 2.6);
          ctx.fillStyle = ACCENTS.lorentz.hex;
          drawMathText(ctx, `F_Bremse = ${d.fBrakeKn.toFixed(1).replace('.', ',')} kN`, carX - 90 - lenB, roadY - 18, MONO_XS, 8.8, 'right');
        }
        if (d.fDragKn > 0.15) {
          const lenW = Math.min(54, 14 + d.fDragKn * 14);
          drawVecArrow(ctx, carX - 86, roadY - 40, carX - 86 - lenW, roadY - 40, ACCENTS.magnetic.hex, 1.8);
          ctx.fillStyle = ACCENTS.magnetic.hex;
          drawMathText(ctx, `F_W`, carX - 90 - lenW, roadY - 37, MONO_XS, 8.5, 'right');
        }

        ctx.fillStyle = t.textPrimary;
        drawMathText(
          ctx,
          `${d.vKmh.toFixed(0)} km/h · Strecke ${d.distM.toFixed(0)} m · Bremsweg ${d.stopDistM.toFixed(0)} m · Scheiben ${d.discTempC.toFixed(0)} °C`,
          x0 + 14,
          y0 + 19,
          MONO_SM,
          9.8,
          'left'
        );

        drawEnergySankeyPanel(ctx, x0, botY, iw, botH, t, {
          title: `Fahrdynamik-Kräfte (${d.surface === 'dry' ? 'Trocken' : d.surface === 'wet' ? 'Nass' : 'Glatteis'})`,
          totalLabel: `a = ${d.aMs2 >= 0 ? '+' : ''}${d.aMs2.toFixed(2).replace('.', ',')} m/s²`,
          items: [
            { label: 'Antriebskraft F_Motor = P/v', value: d.fDriveKn, max: 14, unit: 'kN', accent: 'motion' },
            { label: 'Bremskraft F_Bremse = μ·m·g', value: d.fBrakeKn, max: 16, unit: 'kN', accent: 'lorentz' },
            { label: 'Luftwiderstand F_W ∝ v²', value: d.fDragKn, max: 4, unit: 'kN', accent: 'electric' },
            { label: 'Max. Reifenhaftung F_H,max', value: d.fGripMaxKn, max: 16, unit: 'kN', accent: 'magnetic' },
          ],
        });
      }
      return;
    }
  }
}
