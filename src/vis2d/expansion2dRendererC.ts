import { ACCENTS } from '../design/tokens';
import type { Expansion2DSpec } from '../physics/simulations/expansionTypes';
import { drawMathText } from './canvasMath';
import {
  drawEnergySankeyPanel,
  drawFlowStreamlines,
  drawSwissCard,
  drawVecArrow,
  MONO_SM,
  MONO_XS,
  type Palette,
} from './instruments2d';

/**
 * Artistic 2D Precision Renderer (Part C):
 * 5 new Komplettsimulationen + 6 new Verständnis-/Grundlagen-Simulationen.
 */
export function renderExpansion2DC(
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
    case 'capPowergrid': {
      const d = spec.capPowergrid;
      if (!d) return true;
      const topH = Math.max(165, ih * 0.56);
      const botY = y0 + topH + 8;
      const botH = ih - topH - 8;
      drawSwissCard(ctx, x0, y0, iw, topH, t, d.blackout ? ACCENTS.lorentz.hex : ACCENTS.motion.hex);

      const gndY = y0 + topH - 22;
      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x0 + 14, gndY);
      ctx.lineTo(x0 + iw - 14, gndY);
      ctx.stroke();

      // Left: Wind turbine (tapered tower + nacelle + 3 blades) + Tilted PV Array
      const genX = x0 + iw * 0.14;
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(genX - 27, gndY);
      ctx.lineTo(genX - 21, gndY);
      ctx.lineTo(genX - 23, gndY - 58);
      ctx.lineTo(genX - 25, gndY - 58);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(genX - 28, gndY - 61, 9, 5);
      const rot = d.time * (0.6 + d.windMw / 180);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.2;
      for (let b = 0; b < 3; b++) {
        const a = rot + (b * 2 * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(genX - 24, gndY - 58);
        ctx.lineTo(genX - 24 + Math.cos(a) * 24, gndY - 58 + Math.sin(a) * 24);
        ctx.stroke();
      }
      // Tilted Solar PV array with cell grid
      ctx.fillStyle = d.solarMw > 30 ? 'rgba(76, 168, 224, 0.55)' : 'rgba(76, 168, 224, 0.15)';
      ctx.strokeStyle = ACCENTS.magnetic.hex;
      ctx.fillRect(genX + 2, gndY - 22, 34, 16);
      ctx.strokeRect(genX + 2, gndY - 22, 34, 16);
      ctx.beginPath();
      ctx.moveTo(genX + 19, gndY - 22);
      ctx.lineTo(genX + 19, gndY - 6);
      ctx.moveTo(genX + 2, gndY - 14);
      ctx.lineTo(genX + 36, gndY - 14);
      ctx.stroke();
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Wind+Solar: ${d.solarMw + d.windMw} MW`, genX + 4, gndY + 14, MONO_XS, 8.8, 'center');

      // Step-up Transformer Substation symbol
      const txX = x0 + iw * 0.25;
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(txX - 5, gndY - 44, 6, 0, Math.PI * 2);
      ctx.arc(txX + 5, gndY - 44, 6, 0, Math.PI * 2);
      ctx.stroke();

      // Center: High-voltage Lattice Steel Pylons (cross-braced)
      const p1X = x0 + iw * 0.36;
      const p2X = x0 + iw * 0.58;
      for (const px of [p1X, p2X]) {
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(px - 10, gndY);
        ctx.lineTo(px, gndY - 64);
        ctx.lineTo(px + 10, gndY);
        ctx.moveTo(px - 18, gndY - 48);
        ctx.lineTo(px + 18, gndY - 48);
        ctx.moveTo(px - 14, gndY - 34);
        ctx.lineTo(px + 14, gndY - 34);
        ctx.moveTo(px - 7, gndY - 18);
        ctx.lineTo(px + 4, gndY - 34);
        ctx.moveTo(px + 7, gndY - 18);
        ctx.lineTo(px - 4, gndY - 34);
        ctx.stroke();
      }
      // Sagging catenary power line + flowing current pulses
      ctx.strokeStyle = d.pLossMw > 45 ? ACCENTS.lorentz.hex : ACCENTS.electric.hex;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(genX + 36, gndY - 44);
      ctx.quadraticCurveTo((genX + 36 + p1X) * 0.5, gndY - 32, p1X, gndY - 48);
      ctx.quadraticCurveTo((p1X + p2X) * 0.5, gndY - 30, p2X, gndY - 48);
      ctx.lineTo(x0 + iw * 0.86, gndY - 44);
      ctx.stroke();
      for (let k = 0; k < 5; k++) {
        const u = (d.time * 0.55 + k / 5) % 1;
        const bx = p1X + u * (p2X - p1X);
        const by = gndY - 48 + Math.sin(u * Math.PI) * 9;
        ctx.fillStyle = ACCENTS.electric.hex;
        ctx.beginPath();
        ctx.arc(bx, by, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = d.pLossMw > 45 ? ACCENTS.lorentz.hex : ACCENTS.electric.hex;
      drawMathText(ctx, `${d.gridKv} kV · Verlust ${d.pLossMw.toFixed(1).replace('.', ',')} MW`, (p1X + p2X) * 0.5, gndY - 66, MONO_XS, 9, 'center');

      // Mid-Right: Mountain Pumped-Hydro Reservoir (E_pot = m·g·h)
      const resX = x0 + iw * 0.72;
      ctx.fillStyle = 'rgba(100, 116, 139, 0.25)';
      ctx.strokeStyle = t.borderStrong;
      ctx.fillRect(resX - 24, gndY - 66, 48, 34);
      ctx.strokeRect(resX - 24, gndY - 66, 48, 34);
      const fillH = (d.reservoirPct / 100) * 32;
      ctx.fillStyle = 'rgba(76, 168, 224, 0.72)';
      ctx.fillRect(resX - 23, gndY - 33 - fillH, 46, fillH);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Speicher ${d.reservoirPct.toFixed(0)} %`, resX, gndY - 72, MONO_XS, 8.5, 'center');
      if (Math.abs(d.storageActionMw) > 5) {
        const up = d.storageActionMw > 0;
        drawVecArrow(ctx, resX, up ? gndY - 4 : gndY - 30, resX, up ? gndY - 30 : gndY - 4, up ? ACCENTS.motion.hex : ACCENTS.electric.hex, 2.2);
      }

      // Far Right: City Skyline Load
      const cityX = x0 + iw * 0.88;
      const bHeights = [36, 52, 28, 44];
      bHeights.forEach((bh, i) => {
        ctx.fillStyle = d.blackout ? '#1e242c' : '#334155';
        ctx.fillRect(cityX - 30 + i * 16, gndY - bh, 13, bh);
        if (!d.blackout) {
          ctx.fillStyle = ACCENTS.electric.hex;
          ctx.fillRect(cityX - 27 + i * 16, gndY - bh + 6, 4, 4);
          ctx.fillRect(cityX - 27 + i * 16, gndY - bh + 15, 4, 4);
        }
      });
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Stadt ${d.loadMw} MW`, cityX, gndY + 14, MONO_XS, 8.8, 'center');
      drawMathText(ctx, `50-Hz-Synchronnetz · aktuell ${d.freqHz.toFixed(2).replace('.', ',')} Hz`, x0 + 14, y0 + 19, MONO_SM, 9.8, 'left');

      drawEnergySankeyPanel(ctx, x0, botY, iw, botH, t, {
        title: `Leistungsbilanz im Stromnetz (${d.gridKv} kV Trasse)`,
        totalLabel: d.blackout ? 'BLACKOUT!' : `${d.freqHz.toFixed(2).replace('.', ',')} Hz`,
        items: [
          { label: 'Erzeugung (Wind + Solar)', value: d.solarMw + d.windMw, max: 1100, unit: 'MW', accent: 'motion' },
          { label: 'Stadt- & Industrielast', value: d.loadMw, max: 1100, unit: 'MW', accent: 'electric' },
          { label: 'Trassenverlust P_V = 3·I²·R', value: d.pLossMw, max: 250, unit: 'MW', accent: 'lorentz' },
          { label: d.storageActionMw >= 0 ? 'Pumpspeicher (speichert)' : 'Pumpspeicher (liefert)', value: Math.abs(d.storageActionMw), max: 400, unit: 'MW', accent: 'magnetic' },
        ],
      });
      return true;
    }

    case 'capRocketOrbit': {
      const d = spec.capRocketOrbit;
      if (!d) return true;
      const leftW = iw * 0.62;
      drawSwissCard(ctx, x0, y0, leftW - 10, ih, t, d.orbitReached ? ACCENTS.motion.hex : ACCENTS.electric.hex);
      const cw = leftW - 10;
      // Curved Earth atmosphere horizon along bottom!
      const earthR = cw * 1.45;
      const ecx = x0 + cw * 0.5;
      const ecy = y0 + ih + earthR - 46;
      const atmoG = ctx.createRadialGradient(ecx, ecy, earthR, ecx, ecy, earthR + 95);
      atmoG.addColorStop(0, 'rgba(76, 168, 224, 0.38)');
      atmoG.addColorStop(1, 'rgba(76, 168, 224, 0.0)');
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0 + 2, y0 + 2, cw - 4, ih - 4);
      ctx.clip();
      ctx.fillStyle = atmoG;
      ctx.beginPath();
      ctx.arc(ecx, ecy, earthR + 95, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#183454';
      ctx.strokeStyle = ACCENTS.magnetic.hex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ecx, ecy, earthR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Kármán Line (100 km) dashed arc
      const padL = 34;
      const gw = cw - padL - 22;
      const gh = ih - 64;
      const mapV = (v: number) => x0 + padL + (v / 8.5) * gw;
      const mapH = (hKm: number) => y0 + ih - 38 - (Math.min(240, hKm) / 240) * gh;
      const yKarman = mapH(100);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x0 + 12, yKarman);
      ctx.lineTo(x0 + cw - 12, yKarman);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = t.textMuted;
      drawMathText(ctx, 'Kármán-Linie (100 km · Weltraum)', x0 + cw - 14, yKarman - 5, MONO_XS, 8.5, 'right');

      // Trajectory curve h(v)
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      d.trajPts.forEach(([v, alt], idx) => {
        if (idx === 0) ctx.moveTo(mapV(v), mapH(alt));
        else ctx.lineTo(mapV(v), mapH(alt));
      });
      ctx.stroke();

      // Oriented rocket silhouette at current (v, alt)
      const rx = mapV(d.vKms);
      const ry = mapH(d.altKm);
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(((90 - d.pitchDeg) * Math.PI) / 180);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-4, -14, 8, 22);
      ctx.beginPath();
      ctx.moveTo(-4, -14);
      ctx.lineTo(0, -22);
      ctx.lineTo(4, -14);
      ctx.closePath();
      ctx.fill();
      if (d.stage !== 'orbit') {
        ctx.fillStyle = ACCENTS.electric.hex;
        ctx.beginPath();
        ctx.moveTo(-3.5, 8);
        ctx.lineTo(0, 22 + Math.sin(d.time * 40) * 4);
        ctx.lineTo(3.5, 8);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();

      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Aufstiegspfad h(v) · Stufe ${d.stage === 'orbit' ? 'ORBIT' : d.stage} · Nickwinkel ${d.pitchDeg.toFixed(0)}°`, x0 + 12, y0 + 20, MONO_SM, 9.8, 'left');

      drawEnergySankeyPanel(ctx, x0 + leftW, y0, iw - leftW, ih, t, {
        title: 'Flug-Telemetrie',
        totalLabel: d.orbitReached ? 'LEO OK' : `T+${d.time.toFixed(0)} s`,
        items: [
          { label: 'Höhe h (Ziel ≥ 180 km)', value: d.altKm, max: 240, unit: 'km', accent: 'magnetic' },
          { label: 'Bahntempo (v₁ = 7,8 km/s)', value: d.vKms, max: 8.2, unit: 'km/s', accent: 'motion' },
          { label: 'Staudruck q (Max-Q)', value: d.qDynKpa, max: Math.max(40, d.maxQKpa * 1.15), unit: 'kPa', accent: 'lorentz' },
          { label: 'Treibstoff Stufe', value: d.fuelPct, max: 100, unit: '%', accent: 'electric' },
        ],
      });
      return true;
    }

    case 'capWindTurbine2d': {
      const d = spec.capWindTurbine2d;
      if (!d) return true;
      const leftW = iw * 0.56;
      drawSwissCard(ctx, x0, y0, leftW - 10, ih, t, d.stormBrake ? ACCENTS.lorentz.hex : ACCENTS.motion.hex);
      const cw = leftW - 10;
      const cy = y0 + ih * 0.56;
      const discX = x0 + cw * 0.45;
      // Expanding Betz streamtube (air slows from v1 -> v2 = v1/3 behind rotor!)
      drawFlowStreamlines(ctx, x0 + 10, y0 + 28, cw - 20, ih - 38, {
        rows: 9,
        time: d.time,
        speedScale: d.stormBrake ? 2.6 : 0.6 + d.windMs * 0.14,
        color: ACCENTS.magnetic.hex,
        deflectY: (u, rowNorm) => (u > 0.42 ? rowNorm * (u - 0.42) * 34 * (d.cp / 0.5) : 0),
        turbulence: d.stormBrake ? 0.35 : 0.12,
      });
      // Rotor plane vertical disc
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(discX, cy - ih * 0.3);
      ctx.lineTo(discX, cy + ih * 0.3);
      ctx.stroke();
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Betz-Strömungsröhre · v₁ = ${d.windMs} m/s · Pitch ${d.pitchDeg}°`, x0 + 12, y0 + 20, MONO_SM, 9.6, 'left');

      drawEnergySankeyPanel(ctx, x0 + leftW, y0, iw - leftW, ih, t, {
        title: 'Betz-Grenze (c_p,max = 16/27 = 59,3 %)',
        totalLabel: `${d.pElecMw.toFixed(2).replace('.', ',')} MW`,
        items: [
          { label: 'Windleistung im Rotor (∝ v³)', value: d.pWindMw, max: Math.max(10, d.pWindMw * 1.1), unit: 'MW', accent: 'magnetic' },
          { label: 'Betz-Maximum (59,3 %)', value: d.pWindMw * (16 / 27), max: Math.max(10, d.pWindMw * 1.1), unit: 'MW', accent: 'electric' },
          { label: 'Elektrische Netzleistung P_el', value: d.pElecMw, max: Math.max(10, d.pWindMw * 1.1), unit: 'MW', accent: 'motion' },
          { label: 'Leistungsbeiwert c_p', value: d.cp * 100, max: 60, unit: '%', accent: 'forceEl' },
        ],
      });
      return true;
    }

    case 'capClimateAlbedo': {
      const d = spec.capClimateAlbedo;
      if (!d) return true;
      const leftW = iw * 0.46;
      drawSwissCard(ctx, x0, y0, leftW - 10, ih, t, d.tippingActive ? ACCENTS.lorentz.hex : ACCENTS.magnetic.hex);
      const ecx = x0 + (leftW - 10) * 0.5;
      const ecy = y0 + ih * 0.56;
      const eR = Math.min((leftW - 20) * 0.33, ih * 0.32);

      // Earth globe with dynamic polar ice caps shrinking as iceFrac decreases!
      ctx.fillStyle = '#1e4b7a';
      ctx.beginPath();
      ctx.arc(ecx, ecy, eR, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.arc(ecx, ecy, eR, 0, Math.PI * 2);
      ctx.clip();
      const capH = eR * Math.min(0.65, d.iceFrac * 2.2);
      ctx.fillStyle = '#e6f2ff';
      ctx.fillRect(ecx - eR, ecy - eR, eR * 2, capH);
      ctx.fillRect(ecx - eR, ecy + eR - capH, eR * 2, capH);
      ctx.restore();
      // Greenhouse CO2 atmospheric ring thickening with co2Ppm
      ctx.strokeStyle = d.tippingActive ? ACCENTS.lorentz.hex : ACCENTS.electric.hex;
      ctx.lineWidth = 2 + ((d.co2Ppm - 200) / 1000) * 7;
      ctx.globalAlpha = 0.48;
      ctx.beginPath();
      ctx.arc(ecx, ecy, eR + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      // Incoming solar & reflected albedo arrows
      drawVecArrow(ctx, ecx - eR - 44, ecy - 22, ecx - eR - 8, ecy - 6, ACCENTS.electric.hex, 2.4);
      drawVecArrow(ctx, ecx - eR - 8, ecy - 12, ecx - eR - 42, ecy - 36, '#e6f2ff', Math.max(1.2, d.albedo * 7));
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Erde (${d.year.toFixed(0)}) · Eis ${(d.iceFrac * 100).toFixed(0)} % · α = ${d.albedo.toFixed(2).replace('.', ',')}`, x0 + 12, y0 + 20, MONO_SM, 9.5, 'left');

      // Right: Live global temperature timeline 1850..2150 with +1.5°C & tipping line!
      const rx = x0 + leftW;
      const rw = iw - leftW;
      drawSwissCard(ctx, rx, y0, rw, ih, t, d.tippingActive ? ACCENTS.lorentz.hex : ACCENTS.electric.hex);
      const padL = 38;
      const gw = rw - padL - 18;
      const gh = ih - 60;
      const mapX = (yr: number) => rx + padL + ((yr - 1850) / 300) * gw;
      const mapY = (tc: number) => y0 + ih - 28 - ((Math.max(10, Math.min(23, tc)) - 10) / 13) * gh;
      // +1.5 °C Paris limit dashed line (15.3 °C)
      const yParis = mapY(15.3);
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(rx + padL, yParis);
      ctx.lineTo(rx + padL + gw, yParis);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = ACCENTS.electric.hex;
      drawMathText(ctx, '+1,5 °C Grenze', rx + padL + gw - 4, yParis - 5, MONO_XS, 8.5, 'right');

      ctx.strokeStyle = d.tippingActive ? ACCENTS.lorentz.hex : ACCENTS.motion.hex;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      d.tempHist.forEach(([yr, tc], idx) => {
        if (idx === 0) ctx.moveTo(mapX(yr), mapY(tc));
        else ctx.lineTo(mapX(yr), mapY(tc));
      });
      ctx.stroke();
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `T(${d.year.toFixed(0)}) = ${d.tempC.toFixed(2).replace('.', ',')} °C · CO₂ = ${d.co2Ppm} ppm`, rx + 12, y0 + 20, MONO_SM, 9.6, 'left');
      return true;
    }

    case 'capMedicalImaging': {
      const d = spec.capMedicalImaging;
      if (!d) return true;
      const leftW = iw * 0.56;
      drawSwissCard(ctx, x0, y0, leftW - 10, ih, t, d.modality === 'xray' ? ACCENTS.electric.hex : d.modality === 'ultrasound' ? ACCENTS.magnetic.hex : ACCENTS.motion.hex);
      const cw = leftW - 10;
      const cx = x0 + cw * 0.5;
      const cy = y0 + ih * 0.56;
      const bodyR = Math.min(cw * 0.36, ih * 0.35);

      // Cross-sectional anatomical phantom rendered in the exact physics contrast of the chosen modality!
      const isX = d.modality === 'xray';
      const isU = d.modality === 'ultrasound';
      ctx.fillStyle = isX ? `rgba(210, 225, 240, ${0.15 + d.tissueAtten * 0.5})` : isU ? 'rgba(90, 140, 180, 0.28)' : `rgba(116, 208, 130, ${0.22 + d.mriContrast * 0.45})`;
      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(cx, cy, bodyR * 1.15, bodyR * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Lungs (air-filled: dark in X-ray, acoustic shadow in US, dark in MRI)
      for (const sx of [-1, 1]) {
        ctx.fillStyle = isX ? 'rgba(15, 20, 28, 0.82)' : 'rgba(15, 22, 32, 0.7)';
        ctx.beginPath();
        ctx.ellipse(cx + sx * bodyR * 0.46, cy - bodyR * 0.08, bodyR * 0.28, bodyR * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Spine Bone (bright white in X-ray, harsh echo + black shadow behind in Ultrasound, dark in MRI!)
      ctx.fillStyle = isX ? `rgba(255, 255, 255, ${0.35 + d.boneAtten * 0.65})` : isU ? '#ffffff' : 'rgba(22, 28, 36, 0.85)';
      ctx.beginPath();
      ctx.arc(cx, cy + bodyR * 0.36, bodyR * 0.17, 0, Math.PI * 2);
      ctx.fill();
      // Heart / Soft Tissue Organ (vivid in MRI, moderate in US, faint in X-ray)
      ctx.fillStyle = isX ? 'rgba(190, 200, 215, 0.45)' : isU ? 'rgba(76, 168, 224, 0.5)' : `rgba(229, 160, 36, ${0.4 + d.mriContrast * 0.5})`;
      ctx.beginPath();
      ctx.arc(cx + bodyR * 0.12, cy - bodyR * 0.12, bodyR * 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Animated scan beam sweeping across phantom
      const sweepY = cy - bodyR * 0.8 + ((d.time * 0.45) % 1) * (bodyR * 1.6);
      ctx.strokeStyle = isX ? ACCENTS.electric.hex : isU ? ACCENTS.magnetic.hex : ACCENTS.motion.hex;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - bodyR * 1.25, sweepY);
      ctx.lineTo(cx + bodyR * 1.25, sweepY);
      ctx.stroke();

      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Schnittbild-Phantom: ${isX ? `Röntgen/CT (${d.kvPeak} kV)` : isU ? `Ultraschall (${d.freqMhz} MHz)` : `MRT (${d.b0Tesla.toFixed(1).replace('.', ',')} T)`}`, x0 + 12, y0 + 20, MONO_SM, 9.6, 'left');

      drawEnergySankeyPanel(ctx, x0 + leftW, y0, iw - leftW, ih, t, {
        title: 'Diagnose-Kennwerte',
        totalLabel: d.doseMsv > 0 ? `${d.doseMsv} mSv` : '0 mSv (frei)',
        items: [
          { label: 'Knochen-Sichtbarkeit', value: isX ? d.boneAtten * 100 : isU ? d.usReflectPct : 18, max: 100, unit: '%', accent: 'electric' },
          { label: 'Weichteil-Kontrast', value: isX ? d.tissueAtten * 65 : isU ? 58 : d.mriContrast * 100, max: 100, unit: '%', accent: 'motion' },
          { label: 'Ortsauflösung (1/mm)', value: Math.min(100, (1 / Math.max(0.2, d.resolutionMm)) * 22), max: 100, unit: '%', accent: 'magnetic' },
          { label: 'Strahlenbelastung', value: d.doseMsv * 50, max: 100, unit: '%', accent: 'lorentz' },
        ],
      });
      return true;
    }

    case 'foundOhmWater': {
      const d = spec.foundOhmWater;
      if (!d) return true;
      const halfW = iw * 0.5 - 6;
      // LEFT: Intuitive Water-Height Circuit Analogy!
      drawSwissCard(ctx, x0, y0, halfW, ih, t, ACCENTS.magnetic.hex);
      const wx0 = x0 + 28;
      const ww = halfW - 56;
      const wTop = y0 + 54;
      const wBot = y0 + ih - 32;
      const pipeH = Math.max(8, 30 - (d.resistanceOhm / 60) * 20);
      // Water loop rectangle
      ctx.strokeStyle = ACCENTS.magnetic.hex;
      ctx.lineWidth = 10;
      ctx.strokeRect(wx0, wTop, ww, wBot - wTop);
      // Left Water Pump (Height / Pressure = Voltage U!)
      const pumpH = 22 + (d.voltageV / 24) * 34;
      ctx.fillStyle = ACCENTS.electric.hex;
      ctx.fillRect(wx0 - 14, (wTop + wBot) * 0.5 - pumpH * 0.5, 28, pumpH);
      // Right Narrow Bottleneck Constriction (Resistance R!)
      ctx.fillStyle = ACCENTS.lorentz.hex;
      ctx.fillRect(wx0 + ww - 14, (wTop + wBot) * 0.5 - 24, 28, 48);
      ctx.fillStyle = ACCENTS.magnetic.hex;
      ctx.fillRect(wx0 + ww - pipeH * 0.3, (wTop + wBot) * 0.5 - 24, pipeH * 0.6, 48);
      // Flowing water droplets moving at speed proportional to current I!
      for (let k = 0; k < 10; k++) {
        const u = (d.time * Math.min(2.8, d.currentA * 0.45) + k / 10) % 1;
        const per = u * 4;
        const px = per < 1 ? wx0 + per * ww : per < 2 ? wx0 + ww : per < 3 ? wx0 + (3 - per) * ww : wx0;
        const py = per < 1 ? wTop : per < 2 ? wTop + (per - 1) * (wBot - wTop) : per < 3 ? wBot : wBot - (per - 3) * (wBot - wTop);
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(px, py, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Wassermodell: Pumpe = U (${d.voltageV} V) · Engstelle = R (${d.resistanceOhm} Ω)`, x0 + 12, y0 + 20, MONO_SM, 9.4, 'left');

      // RIGHT: Real Electric Circuit with drifting electrons & glowing resistor!
      const rx = x0 + halfW + 12;
      drawSwissCard(ctx, rx, y0, halfW, ih, t, ACCENTS.electric.hex);
      const ex0 = rx + 28;
      const ew = halfW - 56;
      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 3;
      ctx.strokeRect(ex0, wTop, ew, wBot - wTop);
      // Battery symbol left
      ctx.fillStyle = ACCENTS.electric.hex;
      ctx.fillRect(ex0 - 12, (wTop + wBot) * 0.5 - 16, 24, 32);
      // Glowing resistor right (brighter at higher P = U*I)
      const glow = Math.min(1, d.powerW / 45);
      ctx.fillStyle = `rgba(224, 82, 99, ${0.28 + glow * 0.72})`;
      ctx.strokeStyle = ACCENTS.lorentz.hex;
      ctx.fillRect(ex0 + ew - 14, (wTop + wBot) * 0.5 - 24, 28, 48);
      ctx.strokeRect(ex0 + ew - 14, (wTop + wBot) * 0.5 - 24, 28, 48);
      // Drifting blue electrons (moving counter-clockwise from − to +!)
      for (let k = 0; k < 12; k++) {
        const u = (1 - ((d.time * Math.min(2.8, d.currentA * 0.45) + k / 12) % 1)) % 1;
        const per = u * 4;
        const px = per < 1 ? ex0 + per * ew : per < 2 ? ex0 + ew : per < 3 ? ex0 + (3 - per) * ew : ex0;
        const py = per < 1 ? wTop : per < 2 ? wTop + (per - 1) * (wBot - wTop) : per < 3 ? wBot : wBot - (per - 3) * (wBot - wTop);
        ctx.fillStyle = ACCENTS.electron.hex;
        ctx.beginPath();
        ctx.arc(px, py, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Stromkreis: I = U/R = ${d.currentA.toFixed(2).replace('.', ',')} A · P = ${d.powerW.toFixed(1).replace('.', ',')} W`, rx + 12, y0 + 20, MONO_SM, 9.4, 'left');
      return true;
    }

    case 'foundForces2d': {
      const d = spec.foundForces2d;
      if (!d) return true;
      drawSwissCard(ctx, x0, y0, iw, ih, t, ACCENTS.electric.hex);
      const cx = x0 + iw * 0.5;
      const cy = y0 + ih * 0.56;
      const sc = Math.min(iw, ih) * 0.015;
      const a1 = (d.ang1Deg * Math.PI) / 180;
      const a2 = (d.ang2Deg * Math.PI) / 180;
      const x1 = cx + Math.cos(a1) * d.f1N * sc;
      const y1 = cy - Math.sin(a1) * d.f1N * sc;
      const x2 = cx + Math.cos(a2) * d.f2N * sc;
      const y2 = cy - Math.sin(a2) * d.f2N * sc;
      const xr = cx + (Math.cos(a1) * d.f1N + Math.cos(a2) * d.f2N) * sc;
      const yr = cy - (Math.sin(a1) * d.f1N + Math.sin(a2) * d.f2N) * sc;
      ctx.strokeStyle = t.borderStrong;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(xr, yr);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
      drawVecArrow(ctx, cx, cy, x1, y1, ACCENTS.electric.hex, 2.5);
      drawVecArrow(ctx, cx, cy, x2, y2, ACCENTS.magnetic.hex, 2.5);
      drawVecArrow(ctx, cx, cy, xr, yr, ACCENTS.lorentz.hex, 3);
      if (d.balanced) drawVecArrow(ctx, cx, cy, cx - (xr - cx), cy - (yr - cy), ACCENTS.motion.hex, 2.4);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Kräfteparallelogramm: F_res = ${d.fResN.toFixed(2).replace('.', ',')} N (${d.resDeg.toFixed(1).replace('.', ',')}°)`, x0 + 14, y0 + 20, MONO_SM, 10, 'left');
      return true;
    }

    case 'foundLever2d': {
      const d = spec.foundLever2d;
      if (!d) return true;
      drawSwissCard(ctx, x0, y0, iw, ih, t, d.balanced ? ACCENTS.motion.hex : ACCENTS.electric.hex);
      const cx = x0 + iw * 0.5;
      const cy = y0 + ih * 0.56;
      const pxPerM = (iw * 0.38) / 2.1;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((-d.tiltDeg * Math.PI) / 180);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-iw * 0.4, -5, iw * 0.8, 10);
      ctx.fillStyle = ACCENTS.electric.hex;
      ctx.fillRect(-d.r1M * pxPerM - 18, -32, 36, 27);
      ctx.fillStyle = ACCENTS.magnetic.hex;
      ctx.fillRect(d.r2M * pxPerM - 18, -32, 36, 27);
      ctx.restore();
      ctx.fillStyle = t.textPrimary;
      ctx.beginPath();
      ctx.moveTo(cx, cy + 5);
      ctx.lineTo(cx - 22, cy + 44);
      ctx.lineTo(cx + 22, cy + 44);
      ctx.closePath();
      ctx.fill();
      drawMathText(ctx, `M₁ = ${d.tau1Nm.toFixed(1).replace('.', ',')} N·m vs. M₂ = ${d.tau2Nm.toFixed(1).replace('.', ',')} N·m`, x0 + 14, y0 + 20, MONO_SM, 10, 'left');
      return true;
    }

    case 'foundEnergySkate2d': {
      const d = spec.foundEnergySkate2d;
      if (!d) return true;
      drawEnergySankeyPanel(ctx, x0, y0, iw, ih, t, {
        title: `Energieerhaltung (E_ges = ${d.eTotJ.toFixed(0)} J konstant · g = ${d.gravity.toFixed(2).replace('.', ',')} m/s²)`,
        totalLabel: `v = ${d.vMs.toFixed(1).replace('.', ',')} m/s`,
        items: [
          { label: 'Potenzielle Energie E_pot = m·g·h', value: d.ePotJ, max: Math.max(10, d.eTotJ), unit: 'J', accent: 'magnetic' },
          { label: 'Kinetische Energie E_kin = ½·m·v²', value: d.eKinJ, max: Math.max(10, d.eTotJ), unit: 'J', accent: 'motion' },
          { label: 'Reibungswärme E_therm', value: d.eThermJ, max: Math.max(10, d.eTotJ), unit: 'J', accent: 'lorentz' },
          { label: 'Gesamtenergie E_ges', value: d.eTotJ, max: Math.max(10, d.eTotJ), unit: 'J', accent: 'electric' },
        ],
      });
      return true;
    }

    case 'foundWaveBasics2d': {
      const d = spec.foundWaveBasics2d;
      if (!d) return true;
      drawSwissCard(ctx, x0, y0, iw, ih, t, ACCENTS.magnetic.hex);
      const cy = y0 + ih * 0.56;
      const n = 25;
      const k = (2 * Math.PI) / d.lambdaM;
      const om = 2 * Math.PI * d.freqHz;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        const xBase = x0 + 36 + u * (iw - 72);
        const disp = d.ampM * Math.sin(om * d.time - k * u * 4.8);
        const px = d.waveType === 'longitudinal' ? xBase + disp * 48 : xBase;
        const py = d.waveType === 'transverse' ? cy - disp * 120 : cy;
        ctx.fillStyle = i === 8 || i === 12 || i === 16 ? ACCENTS.lorentz.hex : ACCENTS.magnetic.hex;
        ctx.beginPath();
        ctx.arc(px, py, i === 12 ? 8 : 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `${d.waveType === 'transverse' ? 'Transversalwelle' : 'Longitudinalwelle'} · c = λ·f = ${d.cMs.toFixed(2).replace('.', ',')} m/s`, x0 + 14, y0 + 20, MONO_SM, 10, 'left');
      return true;
    }

    case 'foundHeatCond2d': {
      const d = spec.foundHeatCond2d;
      if (!d) return true;
      drawSwissCard(ctx, x0, y0, iw, ih, t, ACCENTS.lorentz.hex);
      const bx = x0 + 34;
      const bw = iw - 68;
      const by = y0 + ih * 0.34;
      const bh = ih * 0.42;
      const segW = bw / d.tempsC.length;
      d.tempsC.forEach((tc, i) => {
        const f = Math.max(0, Math.min(1, (tc - d.tColdC) / Math.max(1, d.tHotC - d.tColdC)));
        const r = Math.round(70 + f * 175);
        const b = Math.round(220 - f * 165);
        ctx.fillStyle = `rgb(${r}, 110, ${b})`;
        ctx.fillRect(bx + i * segW, by, segW + 1, bh);
      });
      ctx.strokeStyle = t.borderStrong;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Temperaturverteilung längs des Stabs: ${d.tHotC} °C → ${d.tColdC} °C (q = ${(d.fluxWm2 / 1000).toFixed(1).replace('.', ',')} kW/m²)`, x0 + 14, y0 + 20, MONO_SM, 9.8, 'left');
      return true;
    }

    default:
      return false;
  }
}
