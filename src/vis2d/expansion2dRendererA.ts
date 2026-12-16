import { ACCENTS, wavelengthToHex } from '../design/tokens';
import type { Expansion2DSpec } from '../physics/simulations/expansionTypes';
import { drawMathText } from './canvasMath';
import {
  drawEnergySankeyPanel,
  drawOscilloscopePanel,
  drawSpectrometerBar,
  drawSwissCard,
  drawVecArrow,
  MONO_SM,
  MONO_XS,
  type Palette,
} from './instruments2d';

/**
 * Unified 2D Precision Renderer (Part A):
 * Mechanik, E&M, Wellen/Optik, Quanten/Atom/Kern & Thermodynamik.
 * Draws strictly inside the safe drafting plate area (x: 24..w-24, y: 54..h-50).
 */
export function renderExpansion2DA(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: Expansion2DSpec,
  t: Palette
): boolean {
  const x0 = 24;
  const y0 = 78;
  const iw = Math.max(200, w - 48);
  const ih = Math.max(120, h - 128);

  switch (spec.variant) {
    case 'rotation2d': {
      const d = spec.rotation2d;
      if (!d) return true;
      if (d.mode === 'pirouette') {
        const leftW = iw * 0.56;
        drawSwissCard(ctx, x0, y0, leftW - 10, ih, t, ACCENTS.magnetic.hex);
        const cx = x0 + (leftW - 10) * 0.5;
        const cy = y0 + ih * 0.54;
        const maxR = Math.min(leftW * 0.36, ih * 0.36);
        const rPx = Math.max(24, (d.armRadiusM / 0.85) * maxR);
        ctx.strokeStyle = t.borderStrong;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        const ang = d.time * Math.min(8, d.omegaRadS * 0.8);
        const mx = Math.cos(ang) * rPx;
        const my = Math.sin(ang) * rPx;
        ctx.strokeStyle = t.textSecondary;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - mx, cy - my);
        ctx.lineTo(cx + mx, cy + my);
        ctx.stroke();
        ctx.fillStyle = ACCENTS.electric.hex;
        ctx.beginPath();
        ctx.arc(cx + mx, cy + my, 10, 0, Math.PI * 2);
        ctx.arc(cx - mx, cy - my, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = ACCENTS.magnetic.hex;
        ctx.beginPath();
        ctx.arc(cx, cy, 7, 0, Math.PI * 2);
        ctx.fill();
        drawVecArrow(ctx, cx + mx, cy + my, cx + mx - Math.sin(ang) * 44, cy + my + Math.cos(ang) * 44, ACCENTS.motion.hex, 2);
        ctx.fillStyle = t.textPrimary;
        drawMathText(ctx, `Draufsicht: r = ${(d.armRadiusM * 100).toFixed(0)} cm · ω = ${d.omegaRadS.toFixed(2).replace('.', ',')} rad/s`, x0 + 12, y0 + 20, MONO_SM, 10, 'left');

        drawEnergySankeyPanel(ctx, x0 + leftW, y0, iw - leftW, ih, t, {
          title: 'Erhaltung & Energiebilanz',
          totalLabel: 'L = J·ω = konst.',
          items: [
            { label: 'Drehimpuls L', value: d.angMomentumJs, max: 16, unit: 'kg·m²/s', accent: 'magnetic' },
            { label: 'Trägheitsmoment J', value: d.inertiaKgM2, max: 12, unit: 'kg·m²', accent: 'neutral' },
            { label: 'Winkelgeschw. ω', value: d.omegaRadS, max: 16, unit: 'rad/s', accent: 'motion' },
            { label: 'Rotationsenergie E_rot', value: d.eRotJ, max: 90, unit: 'J', accent: 'electric' },
          ],
        });
      } else {
        drawSwissCard(ctx, x0, y0, iw, ih, t, ACCENTS.motion.hex);
        const colors = [ACCENTS.motion.hex, ACCENTS.electric.hex, ACCENTS.lorentz.hex];
        const laneH = (ih - 48) / 3;
        ctx.fillStyle = t.textPrimary;
        drawMathText(ctx, `Wettrollen auf schiefer Ebene (α = ${d.slopeDeg}°): Kleinstes J/(mR²) gewinnt!`, x0 + 14, y0 + 22, MONO_SM, 10.5, 'left');
        for (let i = 0; i < 3; i++) {
          const ly = y0 + 44 + i * laneH;
          const trackX = x0 + 150;
          const trackW = iw - 210;
          ctx.fillStyle = t.textSecondary;
          drawMathText(ctx, d.raceLabels[i], x0 + 14, ly + laneH * 0.52, MONO_SM, 10, 'left');
          ctx.strokeStyle = t.borderStrong;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(trackX, ly + laneH * 0.68);
          ctx.lineTo(trackX + trackW, ly + laneH * 0.68);
          ctx.stroke();
          const frac = Math.min(1, d.raceDistM[i] / 4.2);
          const bx = trackX + frac * trackW;
          const by = ly + laneH * 0.68 - 14;
          ctx.strokeStyle = colors[i];
          ctx.fillStyle = colors[i];
          ctx.lineWidth = i === 2 ? 4 : 2;
          ctx.beginPath();
          ctx.arc(bx, by, 13, 0, Math.PI * 2);
          if (i === 2) ctx.stroke();
          else ctx.fill();
          ctx.fillStyle = t.textMuted;
          drawMathText(ctx, `${d.raceDistM[i].toFixed(2).replace('.', ',')} m`, trackX + trackW + 10, ly + laneH * 0.55, MONO_XS, 9.5, 'left');
        }
      }
      return true;
    }

    case 'looping': {
      const d = spec.looping;
      if (!d) return true;
      const trackW = iw * 0.67;
      drawSwissCard(ctx, x0, y0, trackW - 10, ih, t, d.detached ? ACCENTS.lorentz.hex : ACCENTS.motion.hex);

      // Map physical coordinates: x in [-2.5R..2.2R], y in [0..4.1R]
      const R = d.radiusM;
      const px0 = x0 + 20;
      const pw = trackW - 50;
      const pyBot = y0 + ih - 28;
      const ph = ih - 56;
      const scale = Math.min(pw / (4.8 * R), ph / (4.1 * R));
      const mapX = (xM: number) => px0 + (xM + 2.5 * R) * scale;
      const mapY = (yM: number) => pyBot - yM * scale;

      // Reference line h_min = 2.5 R
      const yMin25 = mapY(2.5 * R);
      ctx.save();
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x0 + 10, yMin25);
      ctx.lineTo(x0 + trackW - 20, yMin25);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = ACCENTS.electric.hex;
      drawMathText(ctx, 'h_min = 2,5 R (reibungsfrei)', x0 + trackW - 24, yMin25 - 5, MONO_XS, 9, 'right');

      // Draw ramp + circular loop + exit track
      ctx.strokeStyle = t.textSecondary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i <= 32; i++) {
        const u = i / 32;
        const rx = -2.4 * R * (1 - u);
        const ry = d.startHeightR * R * Math.pow(1 - u, 1.8);
        if (i === 0) ctx.moveTo(mapX(rx), mapY(ry));
        else ctx.lineTo(mapX(rx), mapY(ry));
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mapX(0), mapY(R), R * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(mapX(0), mapY(0));
      ctx.lineTo(mapX(2.1 * R), mapY(0));
      ctx.stroke();

      // Car + F_G and F_N force vectors!
      const cx = mapX(d.carX);
      const cy = mapY(d.carY);
      ctx.fillStyle = d.detached ? ACCENTS.lorentz.hex : ACCENTS.motion.hex;
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
      drawVecArrow(ctx, cx, cy, cx, cy + 34, ACCENTS.neutral.hex, 2);
      ctx.fillStyle = ACCENTS.neutral.hex;
      drawMathText(ctx, 'F_G', cx + 10, cy + 32, MONO_XS, 9, 'left');
      if (d.fNormalN > 10) {
        const nx = -Math.sin(d.thetaRad);
        const ny = Math.cos(d.thetaRad);
        const lenN = Math.min(54, 14 + (d.fNormalN / Math.max(1, d.fGravityN)) * 11);
        drawVecArrow(ctx, cx, cy, cx + nx * lenN, cy - ny * lenN, ACCENTS.lorentz.hex, 2.2);
        ctx.fillStyle = ACCENTS.lorentz.hex;
        drawMathText(ctx, 'F_N', cx + nx * lenN + 8, cy - ny * lenN, MONO_XS, 9, 'left');
      }
      ctx.restore();

      // Right-hand Live Energy Conservation Monitor (Instrument 3!)
      const maxE = Math.max(1, d.eTotalJ / 1000);
      drawEnergySankeyPanel(ctx, x0 + trackW, y0, iw - trackW, ih, t, {
        title: 'Energieerhaltung (Live)',
        totalLabel: `E_ges = ${maxE.toFixed(0)} kJ`,
        items: [
          { label: 'Potenziell E_pot', value: d.ePotJ / 1000, max: maxE, unit: 'kJ', accent: 'magnetic' },
          { label: 'Kinetisch E_kin', value: d.eKinJ / 1000, max: maxE, unit: 'kJ', accent: 'motion' },
          { label: 'Reibung E_therm', value: d.eLossJ / 1000, max: maxE, unit: 'kJ', accent: 'lorentz' },
          { label: 'Normalkraft F_N', value: d.fNormalN / 1000, max: (d.fGravityN * 6.5) / 1000, unit: 'kN', accent: 'electric' },
        ],
      });
      return true;
    }

    case 'gravFunnel2d': {
      const d = spec.gravFunnel2d;
      if (!d) return true;
      drawSwissCard(ctx, x0, y0, iw, ih, t, ACCENTS.magnetic.hex);
      const padL = 62;
      const padR = 26;
      const padT = 36;
      const padB = 34;
      const gw = iw - padL - padR;
      const gh = ih - padT - padB;
      const zeroY = y0 + padT + gh * 0.28;
      const maxNeg = Math.abs(d.ePotMJ * d.rRatio) * 1.05;
      const mapX = (r: number) => x0 + padL + ((r - 1) / 5) * gw;
      const mapY = (eMJ: number) => zeroY - (eMJ / Math.max(10, maxNeg)) * (gh * 0.68);

      // E = 0 escape threshold line
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(x0 + padL, zeroY);
      ctx.lineTo(x0 + padL + gw, zeroY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = ACCENTS.electric.hex;
      drawMathText(ctx, 'E_ges = 0 (Fluchtgrenze r → ∞)', x0 + padL + gw - 6, zeroY - 6, MONO_XS, 9, 'right');

      // -1/r Potential curve
      ctx.strokeStyle = ACCENTS.magnetic.hex;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i <= 60; i++) {
        const rr = 1 + (i / 60) * 5;
        const ep = (d.ePotMJ * d.rRatio) / rr;
        const px = mapX(rr);
        const py = mapY(ep);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Current state marker + E_kin arrow upward from E_pot!
      const sx = mapX(d.rRatio);
      const syPot = mapY(d.ePotMJ);
      const syTot = mapY(d.ePotMJ + d.eKinMJ);
      drawVecArrow(ctx, sx, syPot, sx, syTot, ACCENTS.motion.hex, 2.5);
      ctx.fillStyle = d.escaped ? ACCENTS.motion.hex : ACCENTS.lorentz.hex;
      ctx.beginPath();
      ctx.arc(sx, syTot, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `E_ges = ${(d.ePotMJ + d.eKinMJ).toFixed(0)} MJ (${d.escaped ? 'ENTKOMMT!' : 'GEBUNDEN'})`, sx + 12, syTot + 4, MONO_SM, 10, 'left');
      drawMathText(ctx, `v_Flucht(r) = ${d.vEscKms.toFixed(2).replace('.', ',')} km/s`, x0 + padL + 8, y0 + 22, MONO_SM, 10, 'left');
      return true;
    }

    case 'kirchhoff': {
      const d = spec.kirchhoff;
      if (!d) return true;
      drawSwissCard(ctx, x0, y0, iw, ih, t, ACCENTS.electric.hex);
      const potColor = (vFrac: number) =>
        vFrac > 0.7 ? ACCENTS.lorentz.hex : vFrac > 0.3 ? ACCENTS.electric.hex : ACCENTS.magnetic.hex;

      const drawResistor = (cx: number, cy: number, vertical: boolean, label: string, valText: string) => {
        ctx.save();
        ctx.fillStyle = t.bgCanvas;
        ctx.strokeStyle = t.textPrimary;
        ctx.lineWidth = 1.8;
        if (vertical) {
          ctx.fillRect(cx - 12, cy - 26, 24, 52);
          ctx.strokeRect(cx - 12, cy - 26, 24, 52);
          ctx.fillStyle = t.textPrimary;
          drawMathText(ctx, label, cx + 18, cy - 4, MONO_SM, 10, 'left');
          ctx.fillStyle = t.textMuted;
          drawMathText(ctx, valText, cx + 18, cy + 10, MONO_XS, 9, 'left');
        } else {
          ctx.fillRect(cx - 26, cy - 12, 52, 24);
          ctx.strokeRect(cx - 26, cy - 12, 52, 24);
          ctx.fillStyle = t.textPrimary;
          drawMathText(ctx, `${label} = ${valText}`, cx, cy - 18, MONO_XS, 9.5, 'center');
        }
        ctx.restore();
      };

      const topY = y0 + 52;
      const midY = y0 + ih * 0.52;
      const botY = y0 + ih - 42;
      const leftX = x0 + iw * 0.16;
      const midX = x0 + iw * 0.48;
      const rightX = x0 + iw * 0.78;

      // Voltage source U0 on left
      ctx.strokeStyle = potColor(1);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(leftX, midY - 22);
      ctx.lineTo(leftX, topY);
      ctx.lineTo(d.mode === 'wheatstone' ? rightX : midX, topY);
      ctx.stroke();

      ctx.strokeStyle = potColor(0);
      ctx.beginPath();
      ctx.moveTo(leftX, midY + 22);
      ctx.lineTo(leftX, botY);
      ctx.lineTo(rightX, botY);
      ctx.stroke();

      ctx.fillStyle = t.bgCanvas;
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(leftX, midY, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `${d.u0V} V`, leftX, midY + 4, MONO_SM, 10, 'center');

      const drawCurrentDots = (x1: number, y1: number, x2: number, y2: number, currentMa: number, color: string) => {
        if (Math.abs(currentMa) < 0.2) return;
        const dist = Math.hypot(x2 - x1, y2 - y1);
        const nDots = Math.max(2, Math.floor(dist / 34));
        const speed = Math.min(2.8, Math.max(0.25, Math.abs(currentMa) / 28));
        const sign = currentMa >= 0 ? 1 : -1;
        ctx.fillStyle = color;
        for (let i = 0; i < nDots; i++) {
          const raw = (i / nDots + d.time * speed * 0.45 * sign) % 1;
          const u = raw < 0 ? raw + 1 : raw;
          const px = x1 + (x2 - x1) * u;
          const py = y1 + (y2 - y1) * u;
          ctx.beginPath();
          ctx.arc(px, py, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      if (d.mode === 'divider') {
        const uFrac = d.uOutV / Math.max(0.1, d.u0V);
        ctx.strokeStyle = potColor(uFrac);
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(midX, topY);
        ctx.lineTo(midX, botY);
        ctx.stroke();
        // Tap node to load branch (with physical hinged switch blade)
        const swX0 = midX + (rightX - midX) * 0.42;
        const swX1 = midX + (rightX - midX) * 0.66;
        ctx.beginPath();
        ctx.moveTo(midX, midY);
        ctx.lineTo(swX0, midY);
        ctx.moveTo(swX1, midY);
        ctx.lineTo(rightX, midY);
        if (d.loadConnected) {
          ctx.lineTo(rightX, botY);
        }
        ctx.stroke();
        // Animated switch blade (closes flat when loadConnected, pivots open 32° when open)
        ctx.save();
        ctx.strokeStyle = d.loadConnected ? ACCENTS.motion.hex : ACCENTS.lorentz.hex;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(swX0, midY);
        ctx.lineTo(swX1, d.loadConnected ? midY : midY - 16);
        ctx.stroke();
        for (const sx of [swX0, swX1]) {
          ctx.fillStyle = t.bgCanvas;
          ctx.strokeStyle = t.textPrimary;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(sx, midY, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();

        // Live animated current flow pulses proportional to I_ges, I_1, I_2!
        drawCurrentDots(leftX, topY, midX, topY, d.iTotalMa, ACCENTS.electric.hex);
        drawCurrentDots(midX, topY, midX, midY, d.iTotalMa, ACCENTS.electric.hex);
        drawCurrentDots(midX, midY, midX, botY, d.iBranch1Ma, ACCENTS.magnetic.hex);
        if (d.loadConnected) {
          drawCurrentDots(midX, midY, rightX, midY, d.iBranch2Ma, ACCENTS.motion.hex);
          drawCurrentDots(rightX, midY, rightX, botY, d.iBranch2Ma, ACCENTS.motion.hex);
          drawCurrentDots(rightX, botY, midX, botY, d.iBranch2Ma, ACCENTS.motion.hex);
        }
        drawCurrentDots(midX, botY, leftX, botY, d.iTotalMa, ACCENTS.magnetic.hex);

        drawResistor(midX, (topY + midY) * 0.5, true, 'R₁', `${d.r1} Ω`);
        drawResistor(midX, (midY + botY) * 0.5, true, 'R₂', `${d.r2} Ω`);
        if (d.loadConnected) {
          drawResistor(rightX, (midY + botY) * 0.5, true, 'R_Last', `${d.rLoad} Ω`);
          ctx.fillStyle = ACCENTS.motion.hex;
          drawMathText(ctx, `I_Last = ${d.iBranch2Ma.toFixed(1).replace('.', ',')} mA`, rightX, botY + 16, MONO_XS, 9, 'center');
        } else {
          ctx.fillStyle = ACCENTS.lorentz.hex;
          drawMathText(ctx, 'Schalter OFFEN (klicken)', (swX0 + swX1) * 0.5, midY + 22, MONO_XS, 9.5, 'center');
        }
        ctx.fillStyle = ACCENTS.magnetic.hex;
        drawMathText(ctx, `I₂ = ${d.iBranch1Ma.toFixed(1).replace('.', ',')} mA`, midX, botY + 16, MONO_XS, 9, 'center');
        // Highlight node A with Kirchhoff sum!
        ctx.fillStyle = ACCENTS.electric.hex;
        ctx.beginPath();
        ctx.arc(midX, midY, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = t.textPrimary;
        drawMathText(ctx, `Knoten: U_ab = ${d.uOutV.toFixed(2).replace('.', ',')} V · I_ges = ${d.iTotalMa.toFixed(1).replace('.', ',')} mA`, midX + 12, topY - 12, MONO_SM, 10, 'left');
      } else {
        // Wheatstone bridge
        const uLFrac = d.r2 / (d.r1 + d.r2);
        const uRFrac = d.r4 / (d.r3 + d.r4);
        ctx.strokeStyle = potColor(uLFrac);
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(midX, topY);
        ctx.lineTo(midX, botY);
        ctx.stroke();
        ctx.strokeStyle = potColor(uRFrac);
        ctx.beginPath();
        ctx.moveTo(rightX, topY);
        ctx.lineTo(rightX, botY);
        ctx.stroke();

        drawCurrentDots(leftX, topY, midX, topY, d.iTotalMa, ACCENTS.electric.hex);
        drawCurrentDots(midX, topY, rightX, topY, d.iBranch2Ma, ACCENTS.electric.hex);
        drawCurrentDots(midX, topY, midX, botY, d.iBranch1Ma, ACCENTS.magnetic.hex);
        drawCurrentDots(rightX, topY, rightX, botY, d.iBranch2Ma, ACCENTS.motion.hex);
        drawCurrentDots(rightX, botY, leftX, botY, d.iTotalMa, ACCENTS.magnetic.hex);

        // Center bridge analog galvanometer dial
        ctx.strokeStyle = d.balanced ? ACCENTS.motion.hex : ACCENTS.lorentz.hex;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(midX, midY);
        ctx.lineTo(rightX, midY);
        ctx.stroke();
        const bx = (midX + rightX) * 0.5;
        ctx.fillStyle = t.bgElevated;
        ctx.beginPath();
        ctx.arc(bx, midY, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Galvanometer deflection needle (-45° .. +45° proportional to U_B)
        const defl = Math.max(-0.8, Math.min(0.8, (d.uBridgeV / Math.max(2, d.u0V * 0.5)) * 0.9));
        ctx.strokeStyle = d.balanced ? ACCENTS.motion.hex : ACCENTS.lorentz.hex;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(bx, midY + 12);
        ctx.lineTo(bx + Math.sin(defl) * 20, midY + 12 - Math.cos(defl) * 20);
        ctx.stroke();
        ctx.fillStyle = d.balanced ? ACCENTS.motion.hex : ACCENTS.lorentz.hex;
        drawMathText(ctx, `${d.uBridgeV.toFixed(2).replace('.', ',')} V`, bx, midY + 21, MONO_XS, 8.8, 'center');
        drawResistor(midX, (topY + midY) * 0.5, true, 'R₁', `${d.r1} Ω`);
        drawResistor(midX, (midY + botY) * 0.5, true, 'R₂', `${d.r2} Ω`);
        drawResistor(rightX, (topY + midY) * 0.5, true, 'R₃', `${d.r3} Ω`);
        drawResistor(rightX, (midY + botY) * 0.5, true, 'R₄', `${d.r4} Ω`);
      }

      // Source polarity symbols (+ top, - bottom)
      ctx.fillStyle = ACCENTS.lorentz.hex;
      drawMathText(ctx, '+', leftX - 18, midY - 24, MONO_SM, 11, 'center');
      ctx.fillStyle = ACCENTS.magnetic.hex;
      drawMathText(ctx, '−', leftX - 18, midY + 32, MONO_SM, 11, 'center');

      // Animated current dots & technical current direction arrows I (+ → −) across ALL active branches!
      const drawCurrentSegment = (x1: number, y1: number, x2: number, y2: number, speedScale: number, count: number, color = ACCENTS.motion.hex) => {
        if (speedScale < 0.04) return;
        for (let i = 0; i < count; i++) {
          const u = ((d.time * 0.45 * Math.min(3.2, speedScale) + i / count) % 1 + 1) % 1;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(x1 + u * (x2 - x1), y1 + u * (y2 - y1), 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      };
      const baseSpeed = d.iTotalMa / 25;
      drawCurrentSegment(leftX, topY, midX, topY, baseSpeed, 4);
      drawCurrentSegment(midX, botY, leftX, botY, baseSpeed, 4);
      drawCurrentSegment(midX, topY, midX, botY, baseSpeed * 0.75, 4);
      // Labeled technical current arrow I_ges on top rail
      drawVecArrow(ctx, leftX + 26, topY - 12, leftX + 86, topY - 12, ACCENTS.motion.hex, 2);
      ctx.fillStyle = ACCENTS.motion.hex;
      drawMathText(ctx, `I_ges = ${d.iTotalMa.toFixed(1).replace('.', ',')} mA`, leftX + 92, topY - 9, MONO_XS, 9, 'left');

      if (d.mode === 'divider') {
        if (d.loadConnected) {
          drawCurrentSegment(midX, midY, rightX, midY, baseSpeed * 0.55, 3, ACCENTS.electric.hex);
          drawCurrentSegment(rightX, midY, rightX, botY, baseSpeed * 0.55, 3, ACCENTS.electric.hex);
          drawCurrentSegment(rightX, botY, midX, botY, baseSpeed * 0.55, 3, ACCENTS.electric.hex);
          drawVecArrow(ctx, midX + 34, midY + 14, midX + 88, midY + 14, ACCENTS.electric.hex, 1.8);
          ctx.fillStyle = ACCENTS.electric.hex;
          drawMathText(ctx, 'I_Last', midX + 60, midY + 26, MONO_XS, 8.8, 'center');
        }
        drawVecArrow(ctx, midX - 24, (midY + botY) * 0.5 - 18, midX - 24, (midY + botY) * 0.5 + 18, ACCENTS.motion.hex, 1.8);
        ctx.fillStyle = ACCENTS.motion.hex;
        drawMathText(ctx, 'I₂', midX - 34, (midY + botY) * 0.5 + 3, MONO_XS, 8.8, 'right');
      } else {
        // Wheatstone right branch + bridge current indicator when unbalanced
        drawCurrentSegment(midX, topY, rightX, topY, baseSpeed * 0.5, 3);
        drawCurrentSegment(rightX, topY, rightX, botY, baseSpeed * 0.5, 4);
        drawCurrentSegment(rightX, botY, midX, botY, baseSpeed * 0.5, 3);
        if (!d.balanced && Math.abs(d.uBridgeV) > 0.05) {
          const dir = d.uBridgeV > 0 ? 1 : -1;
          drawVecArrow(ctx, (midX + rightX) * 0.5 - dir * 32, midY - 34, (midX + rightX) * 0.5 + dir * 32, midY - 34, ACCENTS.lorentz.hex, 2);
          ctx.fillStyle = ACCENTS.lorentz.hex;
          drawMathText(ctx, 'I_Brücke', (midX + rightX) * 0.5, midY - 42, MONO_XS, 8.8, 'center');
        }
      }
      return true;
    }

    case 'rlcAc': {
      const d = spec.rlcAc;
      if (!d) return true;
      const scopeW = iw * 0.58;
      const phiRad = (d.phiDeg * Math.PI) / 180;
      const phaseShift = d.time * 3.2;

      // Left: Instrument 1 (Dual-channel oscilloscope u(t) vs i(t)!)
      drawOscilloscopePanel(ctx, x0, y0, scopeW - 10, ih, t, {
        title: `Zweikanal-Oszilloskop (f = ${d.freqHz} Hz · φ = ${d.phiDeg.toFixed(1).replace('.', ',')}°)`,
        ch1Label: 'CH1 u(t)',
        ch1Color: ACCENTS.electric.hex,
        ch1Sample: (u) => Math.sin(u * Math.PI * 4 + phaseShift),
        ch2Label: 'CH2 i(t)',
        ch2Color: ACCENTS.motion.hex,
        ch2Sample: (u) => Math.min(1, d.i0Ma / 260) * Math.sin(u * Math.PI * 4 + phaseShift - phiRad),
      });

      // Right top: Impedance Phasor Diagram (R, X_L, X_C, Z)
      const rx = x0 + scopeW;
      const rw = iw - scopeW;
      const topH = ih * 0.54;
      drawSwissCard(ctx, rx, y0, rw, topH - 6, t, ACCENTS.magnetic.hex);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, 'Zeigerdiagramm (R, X_L, X_C → Z)', rx + 10, y0 + 18, MONO_SM, 10, 'left');
      const ox = rx + rw * 0.24;
      const oy = y0 + topH * 0.56;
      const scaleZ = Math.min(rw * 0.56, topH * 0.36) / Math.max(10, d.zOhm, d.xL, d.xC);
      drawVecArrow(ctx, ox, oy, ox + d.rOhm * scaleZ, oy, ACCENTS.neutral.hex, 2);
      drawVecArrow(ctx, ox, oy, ox, oy - d.xL * scaleZ, ACCENTS.magnetic.hex, 2);
      drawVecArrow(ctx, ox, oy, ox, oy + d.xC * scaleZ, ACCENTS.forceEl.hex, 2);
      drawVecArrow(ctx, ox, oy, ox + d.rOhm * scaleZ, oy - (d.xL - d.xC) * scaleZ, ACCENTS.electric.hex, 2.6);
      ctx.fillStyle = ACCENTS.electric.hex;
      drawMathText(ctx, `Z = ${d.zOhm.toFixed(1).replace('.', ',')} Ω`, ox + d.rOhm * scaleZ + 8, oy - (d.xL - d.xC) * scaleZ, MONO_XS, 9.5, 'left');

      // Right bottom: Lissajous X-Y Phase Ellipse!
      const ly = y0 + topH + 2;
      const lh = ih - topH - 2;
      drawSwissCard(ctx, rx, ly, rw, lh, t, ACCENTS.lorentz.hex);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, 'Lissajous-Figur (X = u, Y = i)', rx + 10, ly + 16, MONO_XS, 9.5, 'left');
      const lcx = rx + rw * 0.5;
      const lcy = ly + lh * 0.56;
      const lrx = Math.min(rw * 0.34, lh * 0.34);
      ctx.strokeStyle = ACCENTS.lorentz.hex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const px = lcx + Math.sin(a) * lrx;
        const py = lcy - Math.sin(a - phiRad) * lrx;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      return true;
    }

    case 'bldcPhasor': {
      const d = spec.bldcPhasor;
      if (!d) return true;
      const leftW = iw * 0.46;
      drawSwissCard(ctx, x0, y0, leftW - 10, ih, t, ACCENTS.magnetic.hex);
      const cx = x0 + (leftW - 10) * 0.5;
      const cy = y0 + ih * 0.54;
      const rad = Math.min(leftW * 0.36, ih * 0.36);
      ctx.strokeStyle = t.borderStrong;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();
      // Rotating B field vector + Rotor vector (lagging by slip!)
      drawVecArrow(ctx, cx, cy, cx + Math.cos(d.thetaFieldRad) * rad, cy + Math.sin(d.thetaFieldRad) * rad, ACCENTS.magnetic.hex, 2.8);
      drawVecArrow(ctx, cx, cy, cx + Math.cos(d.thetaRotorRad) * (rad * 0.78), cy + Math.sin(d.thetaRotorRad) * (rad * 0.78), ACCENTS.lorentz.hex, 2.4);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Drehfeld B (${d.rpmSync.toFixed(0)} min⁻¹) vs. Rotor (${d.rpmRotor.toFixed(0)} min⁻¹)`, x0 + 12, y0 + 20, MONO_XS, 9.5, 'left');

      drawOscilloscopePanel(ctx, x0 + leftW, y0, iw - leftW, ih, t, {
        title: '3-Phasen-Drehstrom (U, V, W um 120° versetzt)',
        ch1Label: 'I_U (0°)',
        ch1Color: ACCENTS.electric.hex,
        ch1Sample: (u) => Math.sin(u * Math.PI * 4 + d.thetaFieldRad),
        ch2Label: 'I_V (−120°)',
        ch2Color: ACCENTS.magnetic.hex,
        ch2Sample: (u) => Math.sin(u * Math.PI * 4 + d.thetaFieldRad - (2 * Math.PI) / 3),
      });
      return true;
    }

    case 'emLens2d': {
      const d = spec.emLens2d;
      if (!d) return true;
      drawSwissCard(ctx, x0, y0, iw, ih, t, ACCENTS.electron.hex);
      const cy = y0 + ih * 0.52;
      const gx0 = x0 + 46;
      const gx1 = x0 + iw - 46;
      const lensX = gx0 + (gx1 - gx0) * 0.55;
      ctx.strokeStyle = t.borderStrong;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(gx0, cy);
      ctx.lineTo(gx1, cy);
      ctx.stroke();
      ctx.setLineDash([]);
      // Magnetic lens coil pair
      ctx.fillStyle = ACCENTS.electric.hex;
      ctx.fillRect(lensX - 14, y0 + 36, 28, ih * 0.25);
      ctx.fillRect(lensX - 14, y0 + ih - 36 - ih * 0.25, 28, ih * 0.25);
      // Symmetric electron envelope rays
      for (const s of [-1, 1]) {
        ctx.strokeStyle = ACCENTS.electron.hex;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        d.rayY.forEach((r, idx) => {
          const px = gx0 + (idx / Math.max(1, d.rayY.length - 1)) * (gx1 - gx0);
          const py = cy + s * r * ih * 0.95;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `TEM-Strahlengang: λ_e = ${d.lambdaPm.toFixed(2).replace('.', ',')} pm · Auflösung ${d.resolutionNm.toFixed(2).replace('.', ',')} nm (vs. Licht 200 nm)`, x0 + 14, y0 + 22, MONO_SM, 10, 'left');
      return true;
    }

    case 'fourier': {
      const d = spec.fourier;
      if (!d) return true;
      const topH = ih * 0.56;
      drawOscilloscopePanel(ctx, x0, y0, iw, topH - 6, t, {
        title: `Synthetisierte Wellenform y(t) = ∑ a_n · sin(2π n f₀ t)  [f₀ = ${d.f0Hz} Hz${d.audioOn ? ' · TON AN' : ''}]`,
        ch1Label: 'Summe y(t)',
        ch1Color: ACCENTS.electric.hex,
        ch1Sample: (u) => {
          let s = 0;
          for (let k = 0; k < d.harmonics.length; k++) {
            s += d.harmonics[k] * Math.sin(2 * Math.PI * (k + 1) * (u * 2) + d.time * 2.4 * (k + 1));
          }
          return s * 0.72;
        },
        ch2Label: 'Grundton 1·f₀',
        ch2Color: ACCENTS.magnetic.hex,
        ch2Sample: (u) => (d.harmonics[0] ?? 1) * Math.sin(2 * Math.PI * (u * 2) + d.time * 2.4) * 0.72,
      });

      const by = y0 + topH + 2;
      const bh = ih - topH - 2;
      drawSwissCard(ctx, x0, by, iw, bh, t, ACCENTS.magnetic.hex);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, 'Oberton-Amplituden a₁ … a₇ (Frequenzspektrum)', x0 + 12, by + 18, MONO_SM, 10, 'left');
      const colW = (iw - 40) / d.harmonics.length;
      const baseY = by + bh - 22;
      const maxH = bh - 50;
      d.harmonics.forEach((amp, idx) => {
        const bx = x0 + 20 + idx * colW;
        const barH = Math.abs(amp) * maxH;
        ctx.fillStyle = idx === 0 ? ACCENTS.electric.hex : ACCENTS.magnetic.hex;
        ctx.fillRect(bx + 8, baseY - barH, colW - 16, barH);
        ctx.fillStyle = t.textSecondary;
        drawMathText(ctx, `${idx + 1}f₀`, bx + colW * 0.5, baseY + 13, MONO_XS, 9, 'center');
      });
      return true;
    }

    case 'fiberOptics': {
      const d = spec.fiberOptics;
      if (!d) return true;
      drawSwissCard(ctx, x0, y0, iw, ih, t, d.isTir ? ACCENTS.motion.hex : ACCENTS.lorentz.hex);
      const cy = y0 + ih * 0.52;
      const coreH = ih * 0.34;
      const cladH = ih * 0.62;
      const fx0 = x0 + iw * 0.2;
      const fx1 = x0 + iw - 24;

      // Cladding & Core horizontal cross-section
      ctx.fillStyle = t.bgCanvas;
      ctx.fillRect(fx0, cy - cladH * 0.5, fx1 - fx0, cladH);
      ctx.strokeStyle = t.borderStrong;
      ctx.strokeRect(fx0, cy - cladH * 0.5, fx1 - fx0, cladH);

      ctx.fillStyle = 'rgba(76, 168, 224, 0.14)';
      ctx.fillRect(fx0, cy - coreH * 0.5, fx1 - fx0, coreH);
      ctx.strokeStyle = ACCENTS.magnetic.hex;
      ctx.strokeRect(fx0, cy - coreH * 0.5, fx1 - fx0, coreH);

      // Optical axis & acceptance cone (±α_max)
      const maxAcceptRad = Math.asin(Math.min(1, d.numericalAperture));
      const inLen = fx0 - (x0 + 26);
      ctx.save();
      ctx.strokeStyle = t.borderHairline;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x0 + 18, cy);
      ctx.lineTo(fx1, cy);
      ctx.stroke();
      // Acceptance cone shaded wedge
      const coneDy = Math.tan(maxAcceptRad) * inLen * 0.65;
      ctx.fillStyle = 'rgba(82, 196, 152, 0.08)';
      ctx.strokeStyle = ACCENTS.motion.hex;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(fx0, cy);
      ctx.lineTo(fx0 - inLen, cy - coneDy);
      ctx.lineTo(fx0 - inLen, cy + coneDy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Incoming laser ray + draggable laser diode housing on left
      const incRad = (d.angleIncDeg * Math.PI) / 180;
      const refrRad = Math.asin(Math.min(0.99, Math.sin(incRad) / d.nCore));
      const srcX = fx0 - inLen;
      const srcY = cy + Math.tan(incRad) * inLen * 0.6;
      // Laser housing body
      ctx.save();
      ctx.translate(srcX, srcY);
      ctx.rotate(-Math.atan2(srcY - cy, inLen));
      ctx.fillStyle = t.bgElevated;
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 1.5;
      ctx.fillRect(-16, -6, 20, 12);
      ctx.strokeRect(-16, -6, 20, 12);
      ctx.restore();

      const rayColor = d.isTir ? ACCENTS.electric.hex : ACCENTS.lorentz.hex;
      ctx.strokeStyle = rayColor;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(srcX, srcY);
      ctx.lineTo(fx0, cy);
      ctx.stroke();

      // Zig-zag total internal reflection OR Fresnel leaky refraction out of core!
      const dxBounce = Math.max(38, (coreH * 0.5) / Math.max(0.06, Math.tan(refrRad)));
      const pathPts: Array<[number, number]> = [[srcX, srcY], [fx0, cy]];
      const bouncePts: Array<[number, number, number]> = [];
      let rx = fx0;
      let ry = cy;
      let dir = -1;
      if (d.isTir) {
        let stepX = dxBounce;
        while (rx < fx1) {
          const nx = Math.min(fx1, rx + stepX);
          const frac = (nx - rx) / stepX;
          const targetY = cy + dir * coreH * 0.5;
          ry = ry + (targetY - ry) * frac;
          rx = nx;
          pathPts.push([rx, ry]);
          if (nx < fx1) bouncePts.push([rx, ry, dir]);
          dir *= -1;
          stepX = dxBounce * 2;
        }
      } else {
        const hitX = Math.min(fx1, fx0 + dxBounce);
        const hitY = cy - coreH * 0.5;
        pathPts.push([hitX, hitY]);
        // Refracted escaping ray into cladding via Snell's law
        const sinOut = Math.min(0.99, (d.nCore / d.nClad) * Math.cos(refrRad));
        const outAngle = Math.asin(sinOut);
        const leakLen = Math.min(96, fx1 - hitX);
        pathPts.push([hitX + Math.sin(outAngle) * leakLen, hitY - Math.cos(outAngle) * leakLen * 0.72]);
        // Weak Fresnel partial internal reflection (~6%)
        ctx.save();
        ctx.strokeStyle = 'rgba(229, 160, 36, 0.35)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(hitX, hitY);
        ctx.lineTo(Math.min(fx1, hitX + dxBounce * 2), cy + coreH * 0.5);
        ctx.stroke();
        ctx.restore();
        bouncePts.push([hitX, hitY, -1]);
      }

      // Draw continuous core ray path
      ctx.strokeStyle = rayColor;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      pathPts.forEach(([px, py], idx) => {
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();

      // Surface normal at first interface hit + evanescent-wave micro-halo on TIR bounces
      if (bouncePts.length > 0) {
        const [bx0, by0] = bouncePts[0];
        ctx.save();
        ctx.strokeStyle = t.textMuted;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(bx0, by0 - 20);
        ctx.lineTo(bx0, by0 + 22);
        ctx.stroke();
        ctx.restore();
        if (d.isTir) {
          for (const [bx, by, bDir] of bouncePts) {
            ctx.fillStyle = 'rgba(229, 160, 36, 0.22)';
            ctx.beginPath();
            ctx.ellipse(bx, by + bDir * 4, 11, 4, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Animated photon wave-packets streaming along the fiber ray at speed ~ c / n_core!
      const fiberTime = d.time ?? 0;
      let totalLen = 0;
      const segLens: number[] = [];
      for (let i = 1; i < pathPts.length; i++) {
        const len = Math.hypot(pathPts[i][0] - pathPts[i - 1][0], pathPts[i][1] - pathPts[i - 1][1]);
        segLens.push(len);
        totalLen += len;
      }
      if (totalLen > 10) {
        const pulseCount = 5;
        const speedPx = 140 / d.nCore;
        ctx.fillStyle = '#ffffff';
        for (let p = 0; p < pulseCount; p++) {
          let targetD = ((fiberTime * speedPx + (p / pulseCount) * totalLen) % totalLen);
          for (let i = 0; i < segLens.length; i++) {
            if (targetD <= segLens[i] || i === segLens.length - 1) {
              const frac = segLens[i] > 0 ? targetD / segLens[i] : 0;
              const px = pathPts[i][0] + (pathPts[i + 1][0] - pathPts[i][0]) * frac;
              const py = pathPts[i][1] + (pathPts[i + 1][1] - pathPts[i][1]) * frac;
              ctx.beginPath();
              ctx.arc(px, py, 3.2, 0, Math.PI * 2);
              ctx.fill();
              break;
            }
            targetD -= segLens[i];
          }
        }
      }
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Kern n₁ = ${d.nCore.toFixed(2).replace('.', ',')} · Mantel n₂ = ${d.nClad.toFixed(2).replace('.', ',')} · θ_krit = ${d.critAngleDeg.toFixed(1).replace('.', ',')}° · α = ${d.angleIncDeg.toFixed(0)}°`, x0 + 14, y0 + 20, MONO_SM, 10, 'left');
      return true;
    }

    case 'opticalInst': {
      const d = spec.opticalInst;
      if (!d) return true;
      const leftW = iw * 0.56;
      drawSwissCard(ctx, x0, y0, leftW - 10, ih, t, ACCENTS.electric.hex);
      const cx = x0 + (leftW - 10) * 0.5;
      const cy = y0 + ih * 0.54;
      // Draw two Airy diffraction discs overlapping based on starSepArcsec vs rayleighArcsec!
      const pxPerArc = Math.min(leftW * 0.14, 34);
      const halfSep = (d.starSepArcsec * 0.5) * pxPerArc;
      const airyR = Math.max(12, d.rayleighArcsec * pxPerArc);
      for (const s of [-1, 1]) {
        const sx = cx + s * halfSep;
        for (let ring = 2; ring >= 0; ring--) {
          ctx.fillStyle = wavelengthToHex(d.lambdaNm);
          ctx.globalAlpha = ring === 0 ? 0.92 : ring === 1 ? 0.22 : 0.1;
          ctx.beginPath();
          ctx.arc(sx, cy, airyR * (ring === 0 ? 0.42 : ring === 1 ? 0.95 : 1.45), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Doppelstern-Beugungsbild (λ = ${d.lambdaNm} nm, D = ${d.apertureMm} mm)`, x0 + 12, y0 + 20, MONO_SM, 10, 'left');

      // Right: Optical system schematic (Objective -> Intermediate Image -> Eyepiece)
      const rx = x0 + leftW;
      const rw = iw - leftW;
      drawSwissCard(ctx, rx, y0, rw, ih, t, ACCENTS.magnetic.hex);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Strahlengang (${d.mode === 'microscope' ? 'Mikroskop' : 'Fernrohr'} · V = ${d.magnification.toFixed(0)}×)`, rx + 10, y0 + 20, MONO_SM, 10, 'left');
      const ocy = y0 + ih * 0.55;
      const lx1 = rx + rw * 0.25;
      const lx2 = rx + rw * 0.76;
      const fmid = rx + rw * 0.56;
      ctx.strokeStyle = t.borderStrong;
      ctx.beginPath();
      ctx.moveTo(rx + 14, ocy);
      ctx.lineTo(rx + rw - 14, ocy);
      ctx.stroke();
      // Lenses
      ctx.strokeStyle = ACCENTS.magnetic.hex;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(lx1, ocy - 44);
      ctx.lineTo(lx1, ocy + 44);
      ctx.moveTo(lx2, ocy - 28);
      ctx.lineTo(lx2, ocy + 28);
      ctx.stroke();
      // Marginal rays crossing at intermediate focus fmid
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 1.6;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(rx + 16, ocy + s * 32);
        ctx.lineTo(lx1, ocy + s * 32);
        ctx.lineTo(fmid, ocy);
        ctx.lineTo(lx2, ocy - s * 16);
        ctx.lineTo(rx + rw - 14, ocy - s * 16);
        ctx.stroke();
      }
      ctx.fillStyle = t.textMuted;
      drawMathText(ctx, `Objektiv f₁=${d.fObjMm} mm`, lx1, ocy + 60, MONO_XS, 8.5, 'center');
      drawMathText(ctx, `Okular f₂=${d.fEyeMm} mm`, lx2, ocy + 44, MONO_XS, 8.5, 'center');
      return true;
    }

    case 'brewster2d': {
      const d = spec.brewster2d;
      if (!d) return true;
      drawSwissCard(ctx, x0, y0, iw, ih, t, d.atBrewster ? ACCENTS.motion.hex : ACCENTS.electric.hex);
      const padL = 48;
      const padB = 34;
      const gw = iw - padL - 24;
      const gh = ih - 64;
      const bx = x0 + padL;
      const by = y0 + ih - padB;
      const mapX = (deg: number) => bx + (deg / 90) * gw;
      const mapY = (pct: number) => by - (pct / 100) * gh;

      // Axes & Brewster vertical line
      ctx.strokeStyle = t.borderStrong;
      ctx.beginPath();
      ctx.moveTo(bx, y0 + 28);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx + gw, by);
      ctx.stroke();
      const xBrew = mapX(d.brewsterDeg);
      ctx.strokeStyle = ACCENTS.motion.hex;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(xBrew, y0 + 28);
      ctx.lineTo(xBrew, by);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = ACCENTS.motion.hex;
      drawMathText(ctx, `θ_B = ${d.brewsterDeg.toFixed(1).replace('.', ',')}°`, xBrew + 6, y0 + 40, MONO_XS, 9.5, 'left');

      const drawFresnel = (par: boolean, color: string) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let deg = 1; deg <= 89; deg++) {
          const a = (deg * Math.PI) / 180;
          const b = Math.asin(Math.min(0.999, Math.sin(a) / d.n2));
          const val = par
            ? Math.abs(deg + (b * 180) / Math.PI - 90) < 0.08
              ? 0
              : Math.min(1, Math.pow(Math.tan(a - b) / Math.tan(a + b), 2))
            : Math.min(1, Math.pow(Math.sin(a - b) / Math.sin(a + b), 2));
          const px = mapX(deg);
          const py = mapY(val * 100);
          if (deg === 1) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      };
      drawFresnel(false, ACCENTS.magnetic.hex);
      drawFresnel(true, ACCENTS.electric.hex);
      // Current angle dot
      ctx.fillStyle = ACCENTS.electric.hex;
      ctx.beginPath();
      ctx.arc(mapX(d.incDeg), mapY(d.rPar * 100), 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Fresnel-Reflexion (n = ${d.n2.toFixed(2).replace('.', ',')}): R_∥ = ${(d.rPar * 100).toFixed(1).replace('.', ',')} % · R_⊥ = ${(d.rPerp * 100).toFixed(1).replace('.', ',')} %`, bx + 8, y0 + 18, MONO_SM, 10, 'left');
      return true;
    }

    case 'cloudChamber': {
      const d = spec.cloudChamber;
      if (!d) return true;
      drawSwissCard(ctx, x0, y0, iw, ih, t, ACCENTS.magnetic.hex);
      const cx = x0 + iw * 0.5;
      const cy = y0 + ih * 0.52;
      const rCham = Math.min(iw * 0.42, ih * 0.44);
      const pxPerCm = rCham / 14;

      // Dark circular cloud chamber window + B-field ⊗ grid
      ctx.save();
      ctx.fillStyle = '#07090d';
      ctx.beginPath();
      ctx.arc(cx, cy, rCham, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.clip();

      ctx.fillStyle = 'rgba(76, 168, 224, 0.28)';
      for (let gx = -12; gx <= 12; gx += 4) {
        for (let gy = -12; gy <= 12; gy += 4) {
          drawMathText(ctx, '⊗', cx + gx * pxPerCm, cy + gy * pxPerCm, MONO_XS, 9, 'center');
        }
      }

      // Draw particle tracks
      for (const tr of d.tracks) {
        ctx.strokeStyle = ACCENTS[tr.accent].hex;
        ctx.lineWidth = tr.label.startsWith('α') ? 4.2 : tr.charge === 0 ? 1.4 : 2.3;
        if (tr.charge === 0) ctx.setLineDash([5, 5]);
        ctx.beginPath();
        tr.pts.forEach(([tx, ty], i) => {
          const px = cx + tx * pxPerCm;
          const py = cy - ty * pxPerCm;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
        ctx.setLineDash([]);
        const last = tr.pts[Math.floor(tr.pts.length * 0.65)] ?? tr.pts[0];
        if (last) {
          ctx.fillStyle = ACCENTS[tr.accent].hex;
          drawMathText(ctx, tr.label, cx + last[0] * pxPerCm + 8, cy - last[1] * pxPerCm - 6, MONO_XS, 9.5, 'left');
        }
      }

      // Interactive draggable & resizable 2D Curvature Caliper (Messzirkel)
      const calX = cx + (d.caliperXCm ?? -8) * pxPerCm;
      const calY = cy - (d.caliperYCm ?? d.rulerRadiusCm) * pxPerCm;
      const rPx = d.rulerRadiusCm * pxPerCm;
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.setLineDash([5, 3]);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(calX, calY, rPx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Caliper center crosshair handle + radius dimension arm
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(calX - 7, calY);
      ctx.lineTo(calX + 7, calY);
      ctx.moveTo(calX, calY - 7);
      ctx.lineTo(calX, calY + 7);
      ctx.moveTo(calX, calY);
      ctx.lineTo(calX + rPx * Math.SQRT1_2, calY + rPx * Math.SQRT1_2);
      ctx.stroke();
      ctx.fillStyle = ACCENTS.electric.hex;
      ctx.beginPath();
      ctx.arc(calX, calY, 3.6, 0, Math.PI * 2);
      ctx.fill();
      // Rim resize grip dot
      ctx.beginPath();
      ctx.arc(calX + rPx * Math.SQRT1_2, calY + rPx * Math.SQRT1_2, 4.2, 0, Math.PI * 2);
      ctx.fill();
      drawMathText(
        ctx,
        `r = ${d.rulerRadiusCm.toFixed(1).replace('.', ',')} cm`,
        calX + rPx * 0.36 + 6,
        calY + rPx * 0.36 - 4,
        MONO_XS,
        9.5,
        'left'
      );
      ctx.restore();

      const eKinMeV = Math.sqrt(d.measuredPMeVc * d.measuredPMeVc + 0.511 * 0.511) - 0.511;
      ctx.fillStyle = ACCENTS.electric.hex;
      drawMathText(
        ctx,
        `Messzirkel r = ${d.rulerRadiusCm.toFixed(1).replace('.', ',')} cm → p = ${d.measuredPMeVc.toFixed(1).replace('.', ',')} MeV/c · E_kin(e⁻) = ${eKinMeV.toFixed(2).replace('.', ',')} MeV`,
        x0 + 14,
        y0 + 20,
        MONO_SM,
        9.5,
        'left'
      );
      return true;
    }

    case 'standardModel': {
      const d = spec.standardModel;
      if (!d) return true;
      drawSwissCard(ctx, x0, y0, iw, ih, t, d.valid ? ACCENTS.motion.hex : ACCENTS.lorentz.hex);
      const cy = y0 + ih * 0.48;
      const xIn = x0 + iw * 0.16;
      const xVert = x0 + iw * 0.45;
      const xOut = x0 + iw * 0.82;

      // Feynman-style quark-level diagram!
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Austausch-Boson / Prozess: ${d.mediator}`, x0 + 14, y0 + 22, MONO_SM, 10.5, 'left');

      // Spectator quarks for beta decays
      if (d.reaction === 'betaMinus' || d.reaction === 'betaPlus' || d.reaction === 'electronCapture' || d.reaction === 'invalid') {
        const specQ = d.reaction === 'betaPlus' ? ['u (+2/3)', 'd (−1/3)'] : ['u (+2/3)', 'd (−1/3)'];
        specQ.forEach((ql, idx) => {
          const qy = cy + 48 + idx * 28;
          drawVecArrow(ctx, xIn, qy, xOut, qy, t.textMuted, 1.8);
          ctx.fillStyle = t.textMuted;
          drawMathText(ctx, ql, xIn - 8, qy + 4, MONO_XS, 9, 'right');
        });
      }

      // Active quark / particle line
      const inLabel = d.reaction === 'betaPlus' ? 'u (+2/3)' : d.reaction === 'pairAnnih' ? 'e⁻ (−1)' : 'd (−1/3)';
      const outLabel = d.reaction === 'betaPlus' ? 'd (−1/3)' : d.reaction === 'pairAnnih' ? 'γ (0)' : 'u (+2/3)';
      drawVecArrow(ctx, xIn, cy, xVert, cy, ACCENTS.magnetic.hex, 2.5);
      drawVecArrow(ctx, xVert, cy, xOut, cy + 16, ACCENTS.motion.hex, 2.5);
      ctx.fillStyle = ACCENTS.magnetic.hex;
      drawMathText(ctx, inLabel, xIn - 8, cy + 4, MONO_SM, 10, 'right');
      ctx.fillStyle = ACCENTS.motion.hex;
      drawMathText(ctx, outLabel, xOut + 8, cy + 20, MONO_SM, 10, 'left');

      // W-boson wavy propagator to lepton vertex!
      const xLep = x0 + iw * 0.64;
      const yLep = cy - 48;
      ctx.strokeStyle = d.valid ? ACCENTS.electric.hex : ACCENTS.lorentz.hex;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        const px = xVert + u * (xLep - xVert);
        const py = cy + u * (yLep - cy) + Math.sin(u * Math.PI * 8 + d.time * 5) * 6;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Outgoing leptons
      drawVecArrow(ctx, xLep, yLep, xOut, yLep - 24, ACCENTS.electron.hex, 2.4);
      ctx.fillStyle = ACCENTS.electron.hex;
      drawMathText(ctx, d.reaction === 'betaPlus' ? 'e⁺ (+1)' : d.reaction === 'pairAnnih' ? 'γ (0)' : 'e⁻ (−1)', xOut + 8, yLep - 20, MONO_SM, 10, 'left');
      if (d.reaction !== 'invalid' && d.reaction !== 'pairAnnih') {
        drawVecArrow(ctx, xLep, yLep, xOut, yLep + 10, ACCENTS.lorentz.hex, 2);
        ctx.fillStyle = ACCENTS.lorentz.hex;
        drawMathText(ctx, d.reaction === 'betaMinus' ? 'ν̄ₑ (L = −1)' : 'νₑ (L = +1)', xOut + 8, yLep + 14, MONO_SM, 10, 'left');
      }

      // Bottom conservation checklist badges
      const checks = [
        { k: 'Ladung Q', ok: d.chargeBefore === d.chargeAfter, txt: `${d.chargeBefore} → ${d.chargeAfter}` },
        { k: 'Baryon B', ok: d.baryonBefore === d.baryonAfter, txt: `${d.baryonBefore} → ${d.baryonAfter}` },
        { k: 'Lepton L', ok: d.leptonBefore === d.leptonAfter, txt: `${d.leptonBefore} → ${d.leptonAfter}` },
      ];
      checks.forEach((ch, idx) => {
        const bx = x0 + 16 + idx * ((iw - 32) / 3);
        const bw = (iw - 48) / 3;
        drawSwissCard(ctx, bx, y0 + ih - 42, bw, 32, t, ch.ok ? ACCENTS.motion.hex : ACCENTS.lorentz.hex);
        ctx.fillStyle = ch.ok ? ACCENTS.motion.hex : ACCENTS.lorentz.hex;
        drawMathText(ctx, `${ch.k}: ${ch.txt} ${ch.ok ? '✓' : '✗'}`, bx + bw * 0.5, y0 + ih - 22, MONO_SM, 10, 'center');
      });
      return true;
    }

    case 'stmScan': {
      const d = spec.stmScan;
      if (!d) return true;
      drawSwissCard(ctx, x0, y0, iw, ih, t, ACCENTS.electron.hex);
      const padL = 48;
      const gw = iw - padL - 24;
      const baseAtomY = y0 + ih - 44;
      const mapX = (xNm: number) => x0 + padL + (xNm / 2.2) * gw;

      // Draw atomic surface hills along bottom
      d.atoms.forEach(([ax]) => {
        ctx.fillStyle = ACCENTS.electric.hex;
        ctx.beginPath();
        ctx.arc(mapX(ax), baseAtomY, 16, Math.PI, 0);
        ctx.fill();
      });
      // STM Tip triangle hovering at scanX
      const tipPx = mapX(d.scanX);
      const tipPy = y0 + 52 + (1.2 - d.tipHeightNm) * 26;
      ctx.fillStyle = t.textPrimary;
      ctx.beginPath();
      ctx.moveTo(tipPx - 12, tipPy - 28);
      ctx.lineTo(tipPx + 12, tipPy - 28);
      ctx.lineTo(tipPx, tipPy);
      ctx.closePath();
      ctx.fill();
      // Tunnel wave decay lines between tip and surface
      ctx.strokeStyle = ACCENTS.electron.hex;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(tipPx, tipPy);
      ctx.lineTo(tipPx, baseAtomY - 14);
      ctx.stroke();
      ctx.setLineDash([]);

      // Scanline curve across full width
      const maxP = Math.max(0.5, ...d.profile.map((p) => p[1]));
      ctx.strokeStyle = ACCENTS.electron.hex;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      d.profile.forEach(([x, val], i) => {
        const px = mapX(x);
        const py = baseAtomY - 26 - (val / maxP) * (ih * 0.44);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `STM-Scanline: ${d.constCurrent ? 'Konstantstrom z(x)' : 'Konstanthöhe I(x)'} · I = ${d.currentNa.toFixed(2).replace('.', ',')} nA`, x0 + 14, y0 + 20, MONO_SM, 10, 'left');
      return true;
    }

    case 'bb84': {
      const d = spec.bb84;
      if (!d) return true;
      drawSwissCard(ctx, x0, y0, iw, ih, t, d.compromised ? ACCENTS.lorentz.hex : ACCENTS.motion.hex);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `BB84 Protokoll-Tabelle (${d.eveActive ? 'EVE HÖRT AB!' : 'Abhörfrei'}) · QBER = ${d.qberPct.toFixed(1).replace('.', ',')} %`, x0 + 14, y0 + 22, MONO_SM, 10.5, 'left');
      const rows = ['Alice Bit', 'Alice Basis', ...(d.eveActive ? ['Eve Basis'] : []), 'Bob Basis', 'Bob Bit', 'Schlüssel'];
      const labelW = 94;
      const colW = (iw - labelW - 22) / Math.max(1, d.bits.length);
      const rowH = Math.min(34, (ih - 52) / rows.length);
      rows.forEach((rl, rIdx) => {
        const ry = y0 + 44 + rIdx * rowH;
        ctx.fillStyle = t.textSecondary;
        drawMathText(ctx, rl, x0 + 12, ry + 14, MONO_XS, 9.5, 'left');
        d.bits.forEach((b, cIdx) => {
          const cx = x0 + labelW + cIdx * colW + colW * 0.5;
          let txt = '';
          let col = t.textPrimary;
          if (rl === 'Alice Bit') txt = `${b.aBit}`;
          else if (rl === 'Alice Basis') { txt = b.aBasis; col = ACCENTS.magnetic.hex; }
          else if (rl === 'Eve Basis') { txt = b.eBasis ?? '·'; col = ACCENTS.lorentz.hex; }
          else if (rl === 'Bob Basis') { txt = b.bBasis; col = b.matchBasis ? ACCENTS.motion.hex : t.textMuted; }
          else if (rl === 'Bob Bit') { txt = `${b.bBit}`; col = b.error ? ACCENTS.lorentz.hex : t.textPrimary; }
          else {
            txt = b.matchBasis ? (b.error ? 'ERR' : `${b.bBit}`) : '—';
            col = b.error ? ACCENTS.lorentz.hex : b.matchBasis ? ACCENTS.motion.hex : t.textMuted;
          }
          ctx.fillStyle = col;
          drawMathText(ctx, txt, cx, ry + 14, MONO_XS, 9.5, 'center');
        });
      });
      return true;
    }

    case 'spectroscopy': {
      const d = spec.spectroscopy;
      if (!d) return true;
      drawSwissCard(ctx, x0, y0, iw, ih, t, ACCENTS.electric.hex);
      // Use shared Instrument 2 (Optical Spectrometer Bar!)
      drawSpectrometerBar(ctx, x0 + 18, y0 + 24, iw - 36, ih * 0.52, t, {
        mode: d.mode === 'absorption' ? 'absorption' : 'emission',
        linesNm: d.linesNm,
        title: d.mode === 'mystery' ? 'Unbekannte Gasprobe — vergleiche die Linienwellenlängen (nm)' : `${d.mode === 'absorption' ? 'Absorptionsspektrum' : 'Emissionsspektrum'}: ${d.element}`,
      });
      // Wavelength numeric callout pills underneath
      ctx.fillStyle = t.textSecondary;
      drawMathText(
        ctx,
        `Gemessene Linien [nm]: ${d.linesNm.map((l) => l.toFixed(1).replace('.', ',')).join('  ·  ')}`,
        x0 + 18,
        y0 + ih - 24,
        MONO_SM,
        10,
        'left'
      );
      return true;
    }

    case 'entropy': {
      const d = spec.entropy;
      if (!d) return true;
      const boxW = iw * 0.64;
      drawSwissCard(ctx, x0, y0, boxW - 10, ih, t, ACCENTS.electric.hex);
      const bx = x0 + 14;
      const by = y0 + 30;
      const bw = boxW - 38;
      const bh = ih - 46;

      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, bw, bh);
      // Dividing wall with gate
      const wallX = bx + bw * 0.5;
      ctx.strokeStyle = d.demonActive ? ACCENTS.lorentz.hex : t.textPrimary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(wallX, by);
      ctx.lineTo(wallX, by + bh * 0.32);
      ctx.moveTo(wallX, by + bh * 0.68);
      ctx.lineTo(wallX, by + bh);
      ctx.stroke();
      if (!d.gateOpen && !d.demonActive) {
        ctx.strokeStyle = ACCENTS.electric.hex;
        ctx.beginPath();
        ctx.moveTo(wallX, by + bh * 0.32);
        ctx.lineTo(wallX, by + bh * 0.68);
        ctx.stroke();
      }
      // Particles (hot = red/amber, cold = blue)
      for (const p of d.particles) {
        ctx.fillStyle = p.hot ? ACCENTS.lorentz.hex : ACCENTS.magnetic.hex;
        ctx.beginPath();
        ctx.arc(bx + p.x * bw, by + p.y * bh, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Links: ${d.nLeft} (${d.tLeftK.toFixed(0)} K)`, bx + 8, y0 + 20, MONO_XS, 9.5, 'left');
      drawMathText(ctx, `Rechts: ${d.nRight} (${d.tRightK.toFixed(0)} K)`, bx + bw - 8, y0 + 20, MONO_XS, 9.5, 'right');

      drawEnergySankeyPanel(ctx, x0 + boxW, y0, iw - boxW, ih, t, {
        title: 'Statistische Entropie',
        totalLabel: 'S = k_B·ln(Ω)',
        items: [
          { label: 'Aktuell S / k_B', value: d.sEntropyKb, max: Math.max(1, d.sMaxKb), unit: '', accent: 'electric' },
          { label: 'Maximum S_max', value: d.sMaxKb, max: Math.max(1, d.sMaxKb), unit: '', accent: 'neutral' },
          { label: 'Anteil Links', value: (d.nLeft / Math.max(1, d.nTotal)) * 100, max: 100, unit: '%', accent: 'magnetic' },
          { label: 'Anteil Rechts', value: (d.nRight / Math.max(1, d.nTotal)) * 100, max: 100, unit: '%', accent: 'lorentz' },
        ],
      });
      return true;
    }

    case 'phaseDiagram': {
      const d = spec.phaseDiagram;
      if (!d) return true;
      const diagW = iw * 0.62;
      drawSwissCard(ctx, x0, y0, diagW - 10, ih, t, ACCENTS.magnetic.hex);
      const padL = 48;
      const padT = 28;
      const padB = 30;
      const gw = diagW - 10 - padL - 18;
      const gh = ih - padT - padB;
      const mapT = (tc: number) => x0 + padL + ((tc + 100) / 520) * gw;
      const mapP = (bar: number) => y0 + padT + (1 - (Math.log10(Math.max(0.002, bar)) + 2.7) / 5.1) * gh;

      const xTri = mapT(d.tripleT);
      const yTri = mapP(d.tripleP);
      const xCrit = mapT(d.critT);
      const yCrit = mapP(d.critP);

      // Phase boundary curves (Sublimation, Melting, Boiling)
      ctx.strokeStyle = ACCENTS.magnetic.hex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0 + padL, y0 + padT + gh);
      ctx.lineTo(xTri, yTri); // sublimation
      ctx.lineTo(xCrit, yCrit); // boiling
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(xTri, yTri);
      ctx.lineTo(d.substance === 'water' ? xTri - 10 : xTri + 18, y0 + padT); // melting
      ctx.stroke();

      // Phase region labels
      ctx.fillStyle = t.textMuted;
      drawMathText(ctx, 'FEST', x0 + padL + 22, y0 + padT + 44, MONO_XS, 9.5, 'left');
      drawMathText(ctx, 'FLÜSSIG', (xTri + xCrit) * 0.5, y0 + padT + 38, MONO_XS, 9.5, 'center');
      drawMathText(ctx, 'GAS', xCrit - 12, y0 + padT + gh - 22, MONO_XS, 9.5, 'center');
      // Triple & Critical point dots
      ctx.fillStyle = ACCENTS.electric.hex;
      ctx.beginPath();
      ctx.arc(xTri, yTri, 4.5, 0, Math.PI * 2);
      ctx.arc(xCrit, yCrit, 4.5, 0, Math.PI * 2);
      ctx.fill();
      // Draggable state point
      const px = Math.max(x0 + padL, Math.min(x0 + padL + gw, mapT(d.tempC)));
      const py = Math.max(y0 + padT, Math.min(y0 + padT + gh, mapP(d.pressBar)));
      ctx.fillStyle = ACCENTS.lorentz.hex;
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fill();

      // Right: Live Molecular Micro-Box showing Solid lattice vs Liquid vs Gas!
      const rx = x0 + diagW;
      const rw = iw - diagW;
      drawSwissCard(ctx, rx, y0, rw, ih, t, ACCENTS.electric.hex);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Teilchenbild: ${d.phase.toUpperCase()}`, rx + 12, y0 + 20, MONO_SM, 10, 'left');
      for (let i = 0; i < 25; i++) {
        const r = Math.floor(i / 5);
        const c = i % 5;
        let mx = rx + 26 + c * ((rw - 52) / 4);
        let my = y0 + 46 + r * ((ih - 74) / 4);
        if (d.phase === 'solid') {
          mx += Math.sin(d.time * 9 + i) * 1.8;
          my += Math.cos(d.time * 8 + i) * 1.8;
        } else if (d.phase === 'liquid') {
          mx += Math.sin(d.time * 2.5 + i * 1.7) * 12;
          my = y0 + ih * 0.52 + ((r * 16 + Math.cos(d.time * 2 + i) * 9) % (ih * 0.38));
        } else {
          mx = rx + 18 + (((c * 37 + d.time * 68 * (1 + (i % 3) * 0.3)) % (rw - 36) + (rw - 36)) % (rw - 36));
          my = y0 + 36 + (((r * 29 + d.time * 54 * (1 + (i % 2) * 0.4)) % (ih - 52) + (ih - 52)) % (ih - 52));
        }
        ctx.fillStyle = d.phase === 'solid' ? ACCENTS.magnetic.hex : d.phase === 'liquid' ? ACCENTS.motion.hex : ACCENTS.lorentz.hex;
        ctx.beginPath();
        ctx.arc(mx, my, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      return true;
    }

    case 'heatTransfer': {
      const d = spec.heatTransfer;
      if (!d) return true;
      drawSwissCard(ctx, x0, y0, iw, ih, t, ACCENTS.lorentz.hex);
      const wallX = x0 + iw * 0.24;
      const wallW = (d.wallCm / 50) * (iw * 0.32);
      const insW = (d.insulCm / 24) * (iw * 0.22);
      const wy0 = y0 + 40;
      const wh = ih - 72;

      // Wall & EPS insulation layers with warm->cold thermal gradient
      const gWall = ctx.createLinearGradient(wallX, 0, wallX + wallW + insW, 0);
      gWall.addColorStop(0, 'rgba(224, 82, 99, 0.55)');
      gWall.addColorStop(0.55, 'rgba(229, 160, 36, 0.4)');
      gWall.addColorStop(1, 'rgba(76, 168, 224, 0.55)');
      ctx.fillStyle = gWall;
      ctx.fillRect(wallX, wy0, wallW + insW, wh);

      ctx.strokeStyle = t.textPrimary;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(wallX, wy0, wallW, wh);
      if (insW > 2) {
        ctx.strokeStyle = ACCENTS.electric.hex;
        ctx.strokeRect(wallX + wallW, wy0, insW, wh);
      }
      if (d.thermalBridge) {
        ctx.fillStyle = 'rgba(224, 82, 99, 0.72)';
        ctx.fillRect(wallX, wy0 + wh * 0.42, wallW + insW + 24, 18);
        ctx.fillStyle = '#ffffff';
        drawMathText(ctx, 'Wärmebrücke (Balkonplatte)', wallX + (wallW + insW) * 0.5, wy0 + wh * 0.42 + 12, MONO_XS, 9, 'center');
      }

      // Piecewise linear temperature profile T(x) plotted right on top of the wall!
      const mapTY = (tc: number) => wy0 + wh - ((tc + 25) / 60) * wh;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x0 + 24, mapTY(d.tInC));
      ctx.lineTo(wallX, mapTY(d.tInC));
      ctx.lineTo(wallX + wallW, mapTY(d.tInterfaceC));
      ctx.lineTo(wallX + wallW + insW, mapTY(d.tOutC));
      ctx.lineTo(x0 + iw - 24, mapTY(d.tOutC));
      ctx.stroke();

      ctx.fillStyle = ACCENTS.lorentz.hex;
      drawMathText(ctx, `Innen ${d.tInC} °C`, x0 + 26, mapTY(d.tInC) - 8, MONO_SM, 10, 'left');
      ctx.fillStyle = ACCENTS.magnetic.hex;
      drawMathText(ctx, `Außen ${d.tOutC} °C`, x0 + iw - 26, mapTY(d.tOutC) - 8, MONO_SM, 10, 'right');
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `U = ${d.uValue.toFixed(2).replace('.', ',')} W/(m²·K) · Verlust = ${d.lossWatt100m2.toFixed(0)} W / 100 m²`, x0 + 14, y0 + 22, MONO_SM, 10.5, 'left');
      return true;
    }

    default:
      return false;
  }
}
