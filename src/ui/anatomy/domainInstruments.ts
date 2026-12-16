import type { DomainId } from '../../physics/curriculum/catalogTypes';
import * as k from './isoKit';

const S = (paths: k.SolidPaths, style?: k.SolidStyle) => k.solidSvg(paths, style);
const L = (d: string, style?: k.LineStyle) => k.lineSvg(d, style);
const D = (points: Array<k.Flat | [number, number, number]>, style?: { size?: number; tone?: k.Tone; pulse?: boolean }) =>
  k.dotsSvg(points, style);
const W = (from: k.Flat, to: k.Flat, style?: k.WireStyle) => k.wireSvg(from, to, style);

function byDepth(points: k.Plane[], P: k.Projection): k.Plane[] {
  return [...points].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
}

function benchBase(plan: k.Plan, plateH: number, footH: number, P: k.Projection, ruler = true): string {
  const out: string[] = [`<path class="iso-halo" d="${k.haloOf(plan, -plateH - footH, plateH, P)}"/>`];
  for (const [fx, fy] of byDepth(k.corners(plan, Math.min(18, plan.w * 0.14)), P)) {
    out.push(S(k.cylinder(fx, fy, 5.2, -plateH - footH, 1.5, P, 20), { tone: 'lo' }));
    out.push(S(k.cylinder(fx, fy, 4.0, -plateH - footH + 1.5, footH - 1.5, P, 20), { tone: 'mid' }));
  }
  out.push(S(k.slabOf(plan, -plateH, plateH, P, 6, 1.4), { tone: 'mid' }));
  out.push(L(k.planOutline(k.insetPlan(plan, 4.5), 0, P, 5), { tone: 'faint' }));
  const screws = k.corners(plan, 8.5);
  out.push(L(screws.map(([sx, sy]) => k.ring(sx, sy, 1.8, 0, P, 14)).join(''), { tone: 'lo' }));
  out.push(D(screws.map(([sx, sy]) => k.iso([sx, sy, 0], P)), { size: 0.45 }));
  if (ruler && plan.w >= 110) {
    const strip: k.Plan = { x: plan.x + 14, y: plan.y + plan.d - 12, w: plan.w - 28, d: 5.5, r: 0.8 };
    out.push(S(k.slabOf(strip, 0, 0.5, P, 2), { tone: 'lo', crease: 'none' }));
    const ticks = k.topTicks(strip.x + 3, strip.x + strip.w - 3, 4, 5, strip.y + 0.6, 0.5, [1.6, 3.0], P);
    out.push(L(ticks.minor, { tone: 'lo' }), L(ticks.major, { tone: 'mid' }));
  }
  return out.join('');
}

// ============================================================================
// HERO INTERACTIVE BENCH INSTRUMENT (Startseite — FIG 01 · ELEKTRONEN-MESSBANK)
// 52+ precision isometric solids, live deflecting beam, moving carriage & dial!
// ============================================================================

const HERO_W = 540;
const HERO_H = 310;
const HERO_PLATE: k.Plan = { x: -124, y: -58, w: 248, d: 116, r: 7 };
const HERO_P = k.fitProjection(
  [
    ...k.boxCorners(HERO_PLATE, -15, 0),
    [-108, -24, 62],
    [114, 30, 68],
  ],
  HERO_W,
  HERO_H,
  { pad: 22, azimuth: 42, elevation: 29 }
);

const HERO_DIAL_CX = 82;
const HERO_DIAL_CY = 22;
const HERO_DIAL_Z = 22;
const HERO_DIAL_R = 19;

function buildHeroBeamPath(uNorm: number): { beamD: string; spotPos: k.Flat } {
  const pts: k.Flat[] = [];
  // Cathode (-72) -> Anode (-42) -> Parallel Plates (-30..+24) -> Target Screen (+78)
  pts.push(k.iso([-70, -14, 28], HERO_P));
  pts.push(k.iso([-32, -14, 28], HERO_P));
  const steps = 10;
  const maxDeflZ = uNorm * 13;
  for (let i = 1; i <= steps; i++) {
    const f = i / steps;
    const x = -32 + f * 56;
    const z = 28 + maxDeflZ * f * f;
    pts.push(k.iso([x, -14, z], HERO_P));
  }
  // Straight tangent drift from x = +24 to target screen at x = +74
  const slope = (2 * maxDeflZ) / 56;
  const zEnd = Math.max(10, Math.min(48, 28 + maxDeflZ + slope * 48));
  const spotPos = k.iso([72, -14, zEnd], HERO_P);
  pts.push(spotPos);
  return { beamD: k.pathOf(pts), spotPos };
}

function buildHeroNeedlePath(uNorm: number): string {
  const ang = uNorm * 1.15; // radians around 0° (straight back-left -> front-right)
  const r = HERO_DIAL_R - 4.5;
  const tip: k.Plane = [HERO_DIAL_CX + Math.sin(ang) * r, HERO_DIAL_CY - Math.cos(ang) * r];
  const tail: k.Plane = [HERO_DIAL_CX - Math.sin(ang) * 4, HERO_DIAL_CY + Math.cos(ang) * 4];
  return k.lineOnTop(tail, tip, HERO_DIAL_Z + 8.4, HERO_P);
}

let cachedHeroSvg: string | null = null;

export function renderHomeHeroInstrumentSvg(): string {
  if (cachedHeroSvg) return cachedHeroSvg;
  const P = HERO_P;
  const at = (p: k.Point3) => k.iso(p, P);
  const out: string[] = [];

  // 1. Heavy optical breadboard bench base on 4 feet + screws + mm ruler strip
  out.push(benchBase(HERO_PLATE, 10, 4.5, P, true));

  // 2. Twin precision guide rails running along the optical bench
  for (const ry of [-32, 2]) {
    out.push(S(k.slabOf({ x: -102, y: ry, w: 184, d: 4.5, r: 1 }, 0, 2.8, P, 3, 0.35), { tone: 'mid' }));
    out.push(D([-96, -34, 24, 74].map((rx) => at([rx, ry + 2.25, 2.8])), { size: 0.4, tone: 'lo' }));
  }

  // 3. Left Electron / Optics Emitter Housing (stepped turret + knurled focus barrel + glowing cathode!)
  const gunBase: k.Plan = { x: -108, y: -36, w: 38, d: 42, r: 3 };
  out.push(S(k.slabOf(gunBase, 0, 12, P, 5, 0.8), { tone: 'mid' }));
  out.push(S(k.slabOf(k.insetPlan(gunBase, 2.5), 12, 26, P, 5, 0.7), { tone: 'mid' }));
  out.push(L(k.planOutline(k.insetPlan(gunBase, 5), 38, P, 4), { tone: 'faint' }));
  // Top knurled heater control knob on emitter turret
  out.push(S(k.cylinder(-94, -15, 6.2, 38, 4.2, P, 28), { tone: 'hi' }));
  out.push(L(k.knurl(-94, -15, 6.2, 38, 42.2, 28, P), { tone: 'lo' }));
  out.push(L(k.lineOnTop([-94, -15], [-88, -15], 42.2, P), { tone: 'lit' }));
  // Glowing tungsten cathode emitter core & Wehnelt aperture collar
  out.push(S(k.slabOf({ x: -72, y: -22, w: 8, d: 16, r: 2 }, 20, 16, P, 3, 0.4), { tone: 'hi', lit: true }));
  out.push(S(k.cylinder(-60, -14, 3.2, 2.8, 17, P, 18), { tone: 'mid', crease: 'none' }));
  out.push(S(k.slabOf({ x: -62, y: -23, w: 4, d: 18, r: 1 }, 19, 18, P, 3, 0.35), { tone: 'hi' }));

  // 4. Central Parallel-Plate Deflection Condenser (4 ceramic posts + lower plate + beam + upper plate!)
  const capPosts: k.Plane[] = [
    [-26, -26],
    [18, -26],
    [-26, -2],
    [18, -2],
  ];
  for (const [px, py] of byDepth(capPosts, P)) {
    out.push(S(k.cylinder(px, py, 2.4, 2.8, 10.5, P, 16), { tone: 'lo' }));
  }
  const lowerPlate: k.Plan = { x: -32, y: -29, w: 56, d: 30, r: 2 };
  out.push(S(k.slabOf(lowerPlate, 13.3, 3.4, P, 4, 0.5), { tone: 'hi' }));
  // Subtle homogeneous E-field indicator ticks between plates
  for (const ex of [-22, -8, 6, 18]) {
    out.push(L(k.segment([ex, -14, 17], [ex, -14, 39], P), { tone: 'blue', dashed: true }));
  }

  // Live Electron / Particle Beam (updated dynamically via DOM ref!)
  const initBeam = buildHeroBeamPath(0.62);
  out.push(
    `<path id="hero-iso-beam" class="iso-line" data-tone="lit" data-flow="" d="${initBeam.beamD}" style="stroke-width:1.45px"/>`
  );
  out.push(
    `<circle id="hero-iso-spot" cx="${initBeam.spotPos[0].toFixed(1)}" cy="${initBeam.spotPos[1].toFixed(1)}" r="3.4" class="iso-hero-spot"/>`
  );

  // Upper deflection plate + insulated bridge posts + polarity terminal dots
  for (const [px, py] of byDepth(capPosts, P)) {
    out.push(S(k.cylinder(px, py, 1.8, 16.7, 23, P, 14), { tone: 'lo', crease: 'none' }));
  }
  out.push(S(k.slabOf(lowerPlate, 39.7, 3.4, P, 4, 0.5), { tone: 'hi', lit: true }));
  out.push(D([at([-24, -4, 43.1]), at([16, -4, 43.1])], { size: 0.5, tone: 'hi' }));

  // 5. Right Fluorescent Screen Tower (graduated reticle ticks!)
  out.push(S(k.slabOf({ x: 68, y: -33, w: 12, d: 38, r: 2 }, 0, 10, P, 4, 0.6), { tone: 'mid' }));
  out.push(S(k.slabOf({ x: 71, y: -30, w: 6, d: 32, r: 1.5 }, 10, 42, P, 4, 0.5), { tone: 'hi' }));
  const screenTicks = k.sideTicks(-26, 2, 4, 5, 71, 48, [2.2, 4.2], P, 'y');
  out.push(L(screenTicks.minor, { tone: 'lo' }), L(screenTicks.major, { tone: 'mid' }));

  // 6. Front-Right Moving-Coil Dial Galvanometer (real knurled bezel + radial ticks + live needle!)
  out.push(S(k.slabOf({ x: HERO_DIAL_CX - 22, y: HERO_DIAL_CY - 22, w: 44, d: 44, r: 6 }, 0, HERO_DIAL_Z, P, 6, 0.8), { tone: 'mid' }));
  out.push(S(k.cylinder(HERO_DIAL_CX, HERO_DIAL_CY, HERO_DIAL_R, HERO_DIAL_Z, 8, P, 44, 0.7), { tone: 'hi' }));
  out.push(L(k.knurl(HERO_DIAL_CX, HERO_DIAL_CY, HERO_DIAL_R, HERO_DIAL_Z + 4.8, HERO_DIAL_Z + 8, 56, P, 0.25), { tone: 'lo' }));
  out.push(L(k.ring(HERO_DIAL_CX, HERO_DIAL_CY, HERO_DIAL_R - 2.4, HERO_DIAL_Z + 8, P, 40), { tone: 'lo' }));
  const dialTicks = k.radialTicks(HERO_DIAL_CX, HERO_DIAL_CY, HERO_DIAL_R - 3, 24, 4, HERO_DIAL_Z + 8, [1.4, 2.8], P, -1.25, 2.5);
  out.push(L(dialTicks.minor, { tone: 'lo' }), L(dialTicks.major, { tone: 'hi' }));
  out.push(
    `<path id="hero-iso-needle" class="iso-line" data-tone="red" d="${buildHeroNeedlePath(0.62)}" style="stroke-width:1.2px"/>`
  );
  out.push(D([at([HERO_DIAL_CX, HERO_DIAL_CY, HERO_DIAL_Z + 8.4])], { size: 1.5, tone: 'hi' }));
  out.push(k.faceTextSvg(k.topMatrix([HERO_DIAL_CX, HERO_DIAL_CY + 9], HERO_DIAL_Z + 8, P, 'x'), 'V', { size: 3.1, tone: 'mid', anchor: 'middle' }));

  // 7. Front-Left Precision HV Supply Knob & Wired Busbar to Condenser + Galvanometer
  const psuPlan: k.Plan = { x: -102, y: 14, w: 46, d: 30, r: 3 };
  out.push(S(k.slabOf(psuPlan, 0, 14, P, 5, 0.7), { tone: 'mid' }));
  out.push(S(k.cylinder(-86, 29, 7, 14, 5, P, 28), { tone: 'hi' }));
  out.push(L(k.knurl(-86, 29, 7, 14, 19, 32, P), { tone: 'lo' }));
  out.push(D([at([-64, 24, 14]), at([-64, 34, 14])], { size: 0.9, tone: 'hi' }));
  // Wired signal leads with terminal dots (Anatomy Craft Rule: every line resolves on a terminal!)
  out.push(
    W(at([-64, 24, 14]), at([-26, -2, 16]), {
      via: [at([-44, 24, 14]), at([-44, 8, 14])],
      tone: 'mid',
      flow: true,
    }),
    W(at([-64, 34, 14]), at([HERO_DIAL_CX - 22, HERO_DIAL_CY + 6, 12]), {
      via: [at([-20, 34, 12]), at([34, 34, 12])],
      tone: 'lo',
    })
  );

  // 8. Front Sliding Probe Carriage on front rail (moves gently with live pointer/tour!)
  const initCarX = 0.62 * 20;
  const carriageParts = [
    S(k.slabOf({ x: -12, y: 8, w: 24, d: 14, r: 2 }, 2.8, 6.5, P, 4, 0.5), { tone: 'hi' }),
    S(k.cylinder(0, 15, 3.2, 9.3, 3.5, P, 18), { tone: 'mid' }),
    L(k.knurl(0, 15, 3.2, 9.3, 12.8, 16, P), { tone: 'lo' }),
  ].join('');
  out.push(
    `<g id="hero-iso-carriage" transform="${k.translateAlong(P, [initCarX, 0, 0])}">${carriageParts}</g>`
  );

  cachedHeroSvg = k.figureSvg({
    width: HERO_W,
    height: HERO_H,
    label: 'Isometrische Physik-Messbank mit Elektronenkanone, Ablenkkondensator und Zeigerinstrument',
    body: out,
    className: 'iso-hero-svg',
  });
  return cachedHeroSvg;
}

/**
 * Mounts calm, zero-overhead interactive motion onto the Home Hero Anatomy Plate.
 * Responds smoothly to pointer X position across the plate, or plays a calm idle sweep.
 * Automatically stops when detached from DOM or under prefers-reduced-motion.
 */
export function mountHomeHeroAnimation(plateEl: HTMLElement): () => void {
  const beamEl = plateEl.querySelector('#hero-iso-beam') as SVGPathElement | null;
  const spotEl = plateEl.querySelector('#hero-iso-spot') as SVGCircleElement | null;
  const needleEl = plateEl.querySelector('#hero-iso-needle') as SVGPathElement | null;
  const carriageEl = plateEl.querySelector('#hero-iso-carriage') as SVGGElement | null;
  const readoutEl = plateEl.querySelector('#hero-iso-readout') as HTMLElement | null;
  if (!beamEl || !spotEl || !needleEl || !carriageEl) return () => {};

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let targetU = 0.62;
  let curU = 0.62;
  let lastPaintedU = Number.NaN;
  let hovering = false;
  let inView = true;
  let rafId = 0;
  let lastDrawMs = 0;
  const startMs = performance.now();

  const applyU = (u: number) => {
    if (Math.abs(u - lastPaintedU) < 0.0025) return;
    lastPaintedU = u;
    const { beamD, spotPos } = buildHeroBeamPath(u);
    beamEl.setAttribute('d', beamD);
    spotEl.setAttribute('cx', spotPos[0].toFixed(1));
    spotEl.setAttribute('cy', spotPos[1].toFixed(1));
    needleEl.setAttribute('d', buildHeroNeedlePath(u));
    carriageEl.setAttribute('transform', k.translateAlong(HERO_P, [u * 22, 0, 0]));
    if (readoutEl) {
      const uV = Math.round(u * 300);
      const yCm = (u * 3.45).toFixed(2).replace('.', ',');
      readoutEl.textContent = `U = ${uV >= 0 ? '+' : ''}${uV} V · y = ${u >= 0 ? '+' : ''}${yCm} cm`;
    }
  };

  const onMove = (e: PointerEvent) => {
    hovering = true;
    const rect = plateEl.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    targetU = (frac - 0.5) * 1.9;
  };
  const onLeave = () => {
    hovering = false;
  };

  plateEl.addEventListener('pointerdown', onMove);
  plateEl.addEventListener('pointermove', onMove);
  plateEl.addEventListener('pointerleave', onLeave);

  if (reduced) {
    applyU(0.62);
    return () => {
      plateEl.removeEventListener('pointerdown', onMove);
      plateEl.removeEventListener('pointermove', onMove);
      plateEl.removeEventListener('pointerleave', onLeave);
    };
  }

  let io: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver((entries) => {
      inView = entries[0]?.isIntersecting ?? true;
    });
    io.observe(plateEl);
  }

  const tick = (now: number) => {
    if (!plateEl.isConnected) return;
    rafId = requestAnimationFrame(tick);
    if (!inView || document.hidden || now - lastDrawMs < 32) return;
    lastDrawMs = now;
    const sec = (now - startMs) / 1000;
    if (!hovering) {
      targetU = Math.sin(sec * 0.65) * 0.78;
    }
    curU += (targetU - curU) * 0.14;
    applyU(curU);
  };
  applyU(curU);
  rafId = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(rafId);
    io?.disconnect();
    plateEl.removeEventListener('pointerdown', onMove);
    plateEl.removeEventListener('pointermove', onMove);
    plateEl.removeEventListener('pointerleave', onLeave);
  };
}

// ============================================================================
// 9 AUTHENTIC ISOMETRIC ANATOMY BENCH INSTRUMENTS (1 PER PHYSICS DISCIPLINE)
// Used on Startseite Domain Cards & Themen Section Headers — cached once!
// ============================================================================

const DOM_W = 196;
const DOM_H = 112;
const DOM_PLATE: k.Plan = { x: -58, y: -32, w: 116, d: 64, r: 5 };
const DOM_P = k.fitProjection(
  [...k.boxCorners(DOM_PLATE, -10, 0), [-54, -26, 46], [56, 26, 46]],
  DOM_W,
  DOM_H,
  { pad: 10, azimuth: 43, elevation: 30 }
);

const domainSvgCache = new Map<DomainId, string>();

function buildDomainInstrumentBody(domain: DomainId): string {
  const P = DOM_P;
  const at = (p: k.Point3) => k.iso(p, P);
  const out: string[] = [benchBase(DOM_PLATE, 7, 3.2, P, false)];

  switch (domain) {
    case 'ef': {
      // Mechanik: Isometric Air-Track Bench with Spring, Sliding Brass Cart & End Pulley
      out.push(S(k.slabOf({ x: -50, y: -12, w: 96, d: 24, r: 2 }, 0, 5.5, P, 4, 0.5), { tone: 'mid' }));
      const ticks = k.topTicks(-44, 40, 6, 4, 6, 5.5, [2, 3.8], P);
      out.push(L(ticks.minor, { tone: 'lo' }), L(ticks.major, { tone: 'hi' }));
      // Left anchor post + coil spring
      out.push(S(k.slabOf({ x: -50, y: -10, w: 6, d: 20, r: 1 }, 5.5, 16, P, 3, 0.4), { tone: 'mid' }));
      const spr = k.coil(-44, -14, [0, 14], 4.2, 6, 'x', P, 12);
      out.push(L(spr.back, { tone: 'lo' }));
      // Sliding carriage (lit subject!) + vector flow line
      out.push(S(k.slabOf({ x: -14, y: -11, w: 28, d: 22, r: 2.5 }, 5.8, 13, P, 4, 0.6), { tone: 'hi', lit: true }));
      out.push(L(spr.front, { tone: 'hi' }));
      out.push(L(k.segment([14, 0, 13], [44, 0, 13], P), { tone: 'lit', flow: true }));
      // Right pulley mount & hanging mass
      out.push(S(k.cylinder(46, 0, 5.5, 8, 6, P, 24), { tone: 'hi' }));
      out.push(S(k.cylinder(52, 16, 4.8, -6, 12, P, 18), { tone: 'mid' }));
      out.push(W(at([46, 0, 14]), at([52, 16, 6]), { tone: 'mid', ends: 'to' }));
      break;
    }
    case 'rel': {
      // Relativitätstheorie: Isometric Light-Clock Rail Carriage + Zig-Zag Photon Pulse + Dial
      for (const ry of [-18, 14]) {
        out.push(S(k.slabOf({ x: -50, y: ry, w: 100, d: 3.5, r: 0.8 }, 0, 2.5, P, 2), { tone: 'mid' }));
      }
      // Lower mirror carriage on rails
      out.push(S(k.slabOf({ x: -24, y: -16, w: 48, d: 32, r: 2.5 }, 2.5, 5.5, P, 4, 0.5), { tone: 'hi' }));
      out.push(S(k.slabOf({ x: -18, y: -10, w: 36, d: 20, r: 1.5 }, 8, 2.2, P, 3), { tone: 'hi', lit: true }));
      // Rear vertical struts holding upper mirror
      out.push(S(k.cylinder(-18, -12, 1.8, 8, 28, P, 14), { tone: 'mid', crease: 'none' }));
      out.push(S(k.cylinder(18, -12, 1.8, 8, 28, P, 14), { tone: 'mid', crease: 'none' }));
      // Zig-zag diagonal relativistic photon path between mirrors!
      const zig = k.pathOf([
        at([-28, 0, 10.2]),
        at([0, 0, 35.5]),
        at([28, 0, 10.2]),
      ]);
      out.push(L(zig, { tone: 'lit', flow: true }));
      out.push(D([at([0, 0, 35.5])], { size: 1.8, tone: 'hi', pulse: true }));
      // Upper mirror plate
      out.push(S(k.slabOf({ x: -20, y: -12, w: 40, d: 24, r: 1.5 }, 36, 3.2, P, 3, 0.4), { tone: 'hi' }));
      break;
    }
    case 'if1': {
      // Elektrizität & Magnetismus: Isometric Plate Capacitor + Dielectric + Dial Voltmeter
      for (const [px, py] of byDepth([[-36, -16], [4, -16], [-36, 10], [4, 10]], P)) {
        out.push(S(k.cylinder(px, py, 2.0, 0, 9, P, 14), { tone: 'lo' }));
      }
      const capP: k.Plan = { x: -42, y: -20, w: 52, d: 34, r: 2 };
      out.push(S(k.slabOf(capP, 9, 3.2, P, 4, 0.4), { tone: 'hi' }));
      // Sliding dielectric slab half-inserted!
      out.push(S(k.slabOf({ x: -14, y: -16, w: 32, d: 26, r: 1.5 }, 13.5, 13.5, P, 3, 0.4), { tone: 'mid' }));
      for (const ex of [-34, -22]) {
        out.push(L(k.segment([ex, -3, 12.5], [ex, -3, 28], P), { tone: 'blue', flow: true }));
      }
      out.push(S(k.slabOf(capP, 28, 3.2, P, 4, 0.4), { tone: 'hi', lit: true }));
      // Side dial voltmeter wired to capacitor
      out.push(S(k.cylinder(36, 8, 13, 0, 11, P, 32, 0.5), { tone: 'hi' }));
      const ticks = k.radialTicks(36, 8, 10.5, 14, 3, 11, [1.2, 2.3], P, -1.2, 2.4);
      out.push(L(ticks.minor, { tone: 'lo' }), L(ticks.major, { tone: 'hi' }));
      out.push(L(k.lineOnTop([36, 8], [43, 2], 11.2, P), { tone: 'red' }));
      out.push(W(at([10, 6, 12]), at([24, 8, 8]), { tone: 'mid', flow: true }));
      break;
    }
    case 'if2': {
      // Schwingungen, Wellen & Optik: Isometric Ripple Tank with Raised Acrylic Basin & Concentric Waves
      const tankP: k.Plan = { x: -46, y: -24, w: 92, d: 48, r: 3 };
      for (const [lx, ly] of byDepth(k.corners(tankP, 5), P)) {
        out.push(S(k.cylinder(lx, ly, 2.2, 0, 14, P, 14), { tone: 'mid' }));
      }
      // Viewing screen on bench below tank
      out.push(S(k.slabOf(k.insetPlan(tankP, 4), 0, 1.2, P, 3), { tone: 'lo', crease: 'none' }));
      // Raised water basin
      out.push(S(k.slabOf(tankP, 14, 11, P, 4, 0.5), { tone: 'hi' }));
      // Concentric interfering wave rings on water surface
      for (const r of [6, 12, 18]) {
        out.push(L(k.ring(-14, 0, r, 25.2, P, 28), { tone: 'blue', flow: true }));
        out.push(L(k.ring(14, 0, r, 25.2, P, 28), { tone: 'lit', flow: true }));
      }
      // Overhead dipper bridge bar & twin dippers
      out.push(S(k.slabOf({ x: -24, y: -22, w: 48, d: 4.5, r: 1 }, 34, 3.2, P, 3), { tone: 'hi', lit: true }));
      out.push(S(k.cylinder(-14, 0, 1.6, 25.2, 9, P, 12), { tone: 'hi' }));
      out.push(S(k.cylinder(14, 0, 1.6, 25.2, 9, P, 12), { tone: 'hi' }));
      break;
    }
    case 'if3': {
      // Quantenphysik: Isometric Photocell / Double-Slit Optical Bench
      out.push(S(k.slabOf({ x: -48, y: -6, w: 96, d: 12, r: 1.5 }, 0, 3.5, P, 3), { tone: 'mid' }));
      // Left monochromatic lamp turret
      out.push(S(k.slabOf({ x: -46, y: -12, w: 18, d: 24, r: 2 }, 3.5, 22, P, 4, 0.5), { tone: 'mid' }));
      out.push(S(k.cylinder(-37, 0, 4.5, 25.5, 4, P, 20), { tone: 'hi', lit: true }));
      // Center Double-Slit aperture plate
      out.push(S(k.slabOf({ x: -4, y: -18, w: 5, d: 36, r: 1 }, 3.5, 30, P, 3, 0.4), { tone: 'hi' }));
      // Photon wave rays -> interference fringes on right screen!
      out.push(L(k.segment([-28, 0, 18], [-4, 0, 18], P), { tone: 'lit', flow: true }));
      out.push(L(k.segment([1, -6, 18], [40, -14, 18], P), { tone: 'blue', flow: true }));
      out.push(L(k.segment([1, 6, 18], [40, 14, 18], P), { tone: 'blue', flow: true }));
      // Right detector screen with lit fringe dots
      out.push(S(k.slabOf({ x: 38, y: -20, w: 7, d: 40, r: 1.5 }, 3.5, 32, P, 3, 0.4), { tone: 'hi' }));
      out.push(D([-12, -4, 4, 12].map((fy) => at([37.5, fy, 18])), { size: 1.4, tone: 'hi', pulse: true }));
      break;
    }
    case 'if4': {
      // Atom- & Kernphysik: Isometric Geiger-Marsden Circular Scattering Goniometer
      out.push(S(k.cylinder(0, 0, 27, 0, 5.5, P, 40, 0.6), { tone: 'mid' }));
      const radTicks = k.radialTicks(0, 0, 25, 24, 4, 5.5, [1.5, 3.0], P);
      out.push(L(radTicks.minor, { tone: 'lo' }), L(radTicks.major, { tone: 'hi' }));
      // Lead alpha collimator block on left
      out.push(S(k.slabOf({ x: -48, y: -10, w: 18, d: 20, r: 2 }, 0, 18, P, 3, 0.5), { tone: 'mid' }));
      // Central nucleus / foil post (lit subject!)
      out.push(S(k.cylinder(0, 0, 3.2, 5.5, 13, P, 18), { tone: 'mid' }));
      out.push(S(k.cylinder(0, 0, 5.5, 18.5, 5.5, P, 24), { tone: 'hi', lit: true }));
      // Scattered alpha trajectories (hyperbolic deflection + forward)
      out.push(L(k.pathOf([at([-30, 0, 18]), at([-8, 0, 18]), at([24, 18, 18])]), { tone: 'lit', flow: true }));
      out.push(L(k.pathOf([at([-30, 0, 18]), at([-6, 0, 18]), at([18, -20, 18])]), { tone: 'red', dashed: true }));
      // Detector carriage at deflected angle
      out.push(S(k.slabOf({ x: 22, y: 12, w: 14, d: 12, r: 2 }, 5.5, 15, P, 3, 0.4), { tone: 'hi' }));
      break;
    }
    case 'thermo': {
      // Thermodynamik & Klima: Isometric Piston-Cylinder Calorimeter + Glowing Heater + Bourdon Gauge
      out.push(S(k.slabOf({ x: -34, y: -16, w: 36, d: 32, r: 3 }, 0, 5, P, 3, 0.5), { tone: 'mid' }));
      out.push(S(k.cylinder(-16, 0, 17, 5, 22, P, 36, 0.5), { tone: 'mid' }));
      out.push(L(k.ring(-16, 0, 14.5, 27, P, 32), { tone: 'lo' }));
      // Glowing heater coil ring under cylinder
      out.push(L(k.ring(-16, 0, 18.5, 5.2, P, 32), { tone: 'red', flow: true }));
      // Elevated sliding piston head + rod + knurled knob (lit!)
      out.push(S(k.cylinder(-16, 0, 14, 24, 6, P, 32, 0.4), { tone: 'hi', lit: true }));
      out.push(S(k.cylinder(-16, 0, 3.2, 30, 11, P, 16), { tone: 'hi', crease: 'none' }));
      out.push(S(k.cylinder(-16, 0, 8, 41, 3.5, P, 24), { tone: 'hi' }));
      out.push(L(k.knurl(-16, 0, 8, 41, 44.5, 24, P), { tone: 'lo' }));
      // Side Bourdon pressure gauge connected via copper tube
      out.push(S(k.cylinder(30, 6, 15, 0, 14, P, 32, 0.5), { tone: 'hi' }));
      const gTicks = k.radialTicks(30, 6, 12.2, 16, 4, 14, [1.2, 2.5], P, -1.3, 2.6);
      out.push(L(gTicks.minor, { tone: 'lo' }), L(gTicks.major, { tone: 'hi' }));
      out.push(L(k.lineOnTop([30, 6], [39, 1], 14.2, P), { tone: 'red' }));
      out.push(W(at([1, 2, 12]), at([16, 6, 9]), { tone: 'red', flow: true }));
      break;
    }
    case 'astro': {
      // Astrophysik & Raumfahrt: Isometric Equatorial Fork-Mount Telescope aimed at Ringed Planet
      out.push(S(k.cylinder(-22, 6, 14, 0, 5, P, 32, 0.5), { tone: 'mid' }));
      out.push(S(k.slabOf({ x: -30, y: -2, w: 16, d: 16, r: 2 }, 5, 16, P, 3, 0.4), { tone: 'mid' }));
      // Angled optical telescope tube & brass dew shield pointing upper-right
      out.push(S(k.slabOf({ x: -24, y: -5, w: 42, d: 10, r: 4 }, 19, 10, P, 3, 0.4), { tone: 'hi', lit: true }));
      out.push(L(k.segment([-24, 0, 24], [18, 0, 24], P), { tone: 'lo' }));
      out.push(L(k.segment([18, 0, 24], [38, -14, 34], P), { tone: 'blue', dashed: true }));
      // Ringed target planet & orbital arc on upper right
      out.push(L(k.ring(36, -12, 18, 32, P, 36), { tone: 'blue', flow: true }));
      out.push(S(k.cylinder(36, -12, 7.5, 29, 7, P, 24, 0.5), { tone: 'hi', lit: true }));
      out.push(D([at([36, -12, 36.5])], { size: 1.5, tone: 'hi', pulse: true }));
      break;
    }
    case 'aero': {
      // Strömung, Aerodynamik & Flugphysik: Isometric Subsonic Wind Tunnel & Airfoil Balance
      // Intake bellmouth on left
      out.push(S(k.slabOf({ x: -50, y: -18, w: 18, d: 36, r: 3 }, 0, 26, P, 4, 0.6), { tone: 'mid' }));
      // Central airfoil test section & lift sting mount
      out.push(S(k.cylinder(2, 0, 2.6, 0, 14, P, 16), { tone: 'mid', crease: 'none' }));
      const wingPlan: k.Plane[] = [
        [-18, -14],
        [20, -14],
        [24, -4],
        [20, 14],
        [-18, 14],
        [-22, 0],
      ];
      out.push(S(k.extrude(wingPlan, 14, 5.2, P, { convex: true, bevel: 0.5 }), { tone: 'hi', lit: true }));
      // Live wind streamlines flowing over airfoil!
      for (const zOff of [10, 21, 28]) {
        out.push(
          L(
            k.pathOf([
              at([-32, 0, zOff]),
              at([-6, 0, zOff + (zOff > 18 ? 4 : -1.5)]),
              at([44, 0, zOff + 1]),
            ]),
            { tone: zOff > 18 ? 'lit' : 'blue', flow: true }
          )
        );
      }
      // Lift force balance gauge on right
      out.push(S(k.slabOf({ x: 34, y: -14, w: 16, d: 28, r: 2 }, 0, 20, P, 4, 0.5), { tone: 'mid' }));
      out.push(L(k.segment([2, 0, 20], [2, 0, 36], P), { tone: 'green' }));
      break;
    }
  }

  return out.join('');
}

export function renderDomainAnatomySvg(domain: DomainId, className = 'domain-anatomy-svg'): string {
  const cached = domainSvgCache.get(domain);
  if (cached) {
    return className === 'domain-anatomy-svg' ? cached : cached.replace('domain-anatomy-svg', className);
  }
  const svg = k.figureSvg({
    width: DOM_W,
    height: DOM_H,
    label: `Isometrisches Physik-Instrument für ${domain}`,
    body: buildDomainInstrumentBody(domain),
    className: 'domain-anatomy-svg',
  });
  domainSvgCache.set(domain, svg);
  return className === 'domain-anatomy-svg' ? svg : svg.replace('domain-anatomy-svg', className);
}

// ============================================================================
// NON-SIM PAGE SIGNATURE 3D-ISOMETRIC INSTRUMENTS (Formeln & Mindmap)
// ============================================================================

let cachedFormulaBenchSvg: string | null = null;
let cachedMindmapRigSvg: string | null = null;

/**
 * Isometric SI Calibration & Formula Reference Bench (Formeln & Wissen header emblem).
 * Features beveled metrology slab, standard reference cylinder, Vernier scale bar & formula easel.
 */
export function renderFormulaBenchSvg(className = 'fref-anatomy-svg'): string {
  if (!cachedFormulaBenchSvg) {
    const P = DOM_P;
    const at = (p: k.Point3) => k.iso(p, P);
    const out: string[] = [benchBase(DOM_PLATE, 6, 3.2, P, true)];

    // Standard SI reference weight cylinder (left, stepped knob)
    out.push(S(k.cylinder(-34, -4, 13, 0, 18, P, 32, 0.5), { tone: 'mid' }));
    out.push(S(k.cylinder(-34, -4, 5.5, 18, 4.5, P, 22, 0.35), { tone: 'hi', lit: true }));
    out.push(L(k.knurl(-34, -4, 5.5, 18, 22.5, 18, P), { tone: 'lo' }));

    // Precision Vernier caliper rail across front
    out.push(S(k.slabOf({ x: -12, y: 12, w: 60, d: 7, r: 1 }, 0, 2.5, P, 3, 0.3), { tone: 'mid' }));
    const vTicks = k.topTicks(-8, 44, 4, 5, 13, 2.5, [1.5, 3.2], P);
    out.push(L(vTicks.minor, { tone: 'lo' }), L(vTicks.major, { tone: 'hi' }));
    // Sliding Vernier jaw carriage (lit)
    out.push(S(k.slabOf({ x: 8, y: 9, w: 14, d: 13, r: 1.5 }, 2.5, 7, P, 3, 0.35), { tone: 'hi' }));

    // Upright calibration formula easel / glass reference plate (back right)
    out.push(S(k.slabOf({ x: 4, y: -22, w: 42, d: 6, r: 1.2 }, 0, 28, P, 3, 0.4), { tone: 'hi', lit: true }));
    // Engraved formula rule lines on front face of easel
    for (const zLine of [22, 16, 10]) {
      out.push(L(k.segment([10, -16, zLine], [zLine === 10 ? 30 : 40, -16, zLine], P), { tone: zLine === 22 ? 'lit' : 'mid' }));
    }
    // Measurement probe cable connecting SI cylinder to caliper
    out.push(W(at([-21, -2, 8]), at([8, 14, 7]), { tone: 'blue', flow: true }));

    cachedFormulaBenchSvg = k.figureSvg({
      width: DOM_W,
      height: DOM_H,
      label: 'Isometrische SI-Kalibrierbank für Formeln und Naturkonstanten',
      body: out.join(''),
      className: 'fref-anatomy-svg',
    });
  }
  return className === 'fref-anatomy-svg'
    ? cachedFormulaBenchSvg
    : cachedFormulaBenchSvg.replace('fref-anatomy-svg', className);
}

/**
 * Isometric 3x3 Physics Domain Interconnect Patchbay (Mindmap signature 3D emblem).
 * 9 raised solid discipline nodes linked by physical isometric patch cables with live flow.
 */
export function renderMindmapRigSvg(className = 'mm-anatomy-svg'): string {
  if (!cachedMindmapRigSvg) {
    const P = DOM_P;
    const at = (p: k.Point3) => k.iso(p, P);
    const out: string[] = [benchBase(DOM_PLATE, 6, 3.2, P, false)];

    const xs = [-36, 0, 36];
    const ys = [-18, 2, 22];
    const nodes: Array<{ x: number; y: number; h: number; lit?: boolean }> = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        nodes.push({
          x: xs[c],
          y: ys[r],
          h: r === 1 && c === 1 ? 15 : 8 + ((r + c) % 3) * 2.5,
          lit: r === 1 && c === 1,
        });
      }
    }
    nodes.sort((a, b) => k.depthOf([a.x, a.y, 0], P) - k.depthOf([b.x, b.y, 0], P));

    // Routed deck traces between blocks
    const links: Array<[number, number, number, number, 'blue' | 'green' | 'red']> = [
      [-36, -18, 0, 2, 'blue'],
      [0, -18, 0, 2, 'green'],
      [0, 2, 36, -18, 'blue'],
      [0, 2, 36, 2, 'red'],
      [-36, 2, 0, 22, 'green'],
      [0, 2, 36, 22, 'blue'],
    ];
    for (const [x1, y1, x2, y2, tone] of links) {
      out.push(W(at([x1, y1, 10]), at([x2, y2, 10]), { tone, flow: true }));
    }

    for (const n of nodes) {
      out.push(
        S(k.slabOf({ x: n.x - 10, y: n.y - 7, w: 20, d: 14, r: 2 }, 0, n.h, P, 3, 0.4), {
          tone: n.lit ? 'hi' : 'mid',
          lit: n.lit,
        })
      );
      out.push(D([at([n.x, n.y, n.h + 0.5])], { size: n.lit ? 1.5 : 1.0, tone: n.lit ? 'hi' : 'mid', pulse: n.lit }));
    }

    cachedMindmapRigSvg = k.figureSvg({
      width: DOM_W,
      height: DOM_H,
      label: 'Isometrische Physik-Vernetzungsmatrix mit 9 Fachbereichen',
      body: out.join(''),
      className: 'mm-anatomy-svg',
    });
  }
  return className === 'mm-anatomy-svg'
    ? cachedMindmapRigSvg
    : cachedMindmapRigSvg.replace('mm-anatomy-svg', className);
}

const DOMAIN_FIG_NUM: Record<DomainId, string> = {
  ef: 'FIG 01',
  rel: 'FIG 02',
  if1: 'FIG 03',
  if2: 'FIG 04',
  if3: 'FIG 05',
  if4: 'FIG 06',
  thermo: 'FIG 07',
  astro: 'FIG 08',
  aero: 'FIG 09',
};

export function getDomainFigCode(domain: DomainId): string {
  return DOMAIN_FIG_NUM[domain];
}

// ============================================================================
// 3D ISOMETRIC ANATOMY WORDMARK OBJECT ("PHYSIK LAB" ON MACHINED NAMEPLATE)
// ============================================================================

const WORDMARK_GLYPHS: Record<string, Array<[number, number, number, number]>> = {
  // Each letter in a 3x5 unit grid: [gx, gy, gw, gh]
  P: [
    [0, 0, 1, 5],
    [1, 0, 2, 1],
    [1, 2, 2, 1],
    [2, 1, 1, 1],
  ],
  H: [
    [0, 0, 1, 5],
    [2, 0, 1, 5],
    [1, 2, 1, 1],
  ],
  Y: [
    [0, 0, 1, 2.5],
    [2, 0, 1, 2.5],
    [1, 2, 1, 3],
  ],
  S: [
    [0, 0, 3, 1],
    [0, 1, 1, 1],
    [0, 2, 3, 1],
    [2, 3, 1, 1],
    [0, 4, 3, 1],
  ],
  I: [[1, 0, 1, 5]],
  K: [
    [0, 0, 1, 5],
    [1, 2, 1, 1],
    [2, 0, 1, 2],
    [2, 3, 1, 2],
  ],
  L: [
    [0, 0, 1, 5],
    [1, 4, 2, 1],
  ],
  A: [
    [0, 1, 1, 4],
    [2, 1, 1, 4],
    [1, 0, 1, 1],
    [1, 2, 1, 1],
  ],
  B: [
    [0, 0, 1, 5],
    [1, 0, 1.8, 1],
    [1, 2, 1.8, 1],
    [1, 4, 1.8, 1],
    [2, 1, 1, 1],
    [2, 3, 1, 1],
  ],
};

let cachedWordmarkSvg: string | null = null;

export function renderAnatomyWordmarkSvg(): string {
  if (cachedWordmarkSvg) return cachedWordmarkSvg;
  const W = 520;
  const H = 132;
  const plate: k.Plan = { x: -124, y: -26, w: 248, d: 52, r: 4 };
  const P = k.fitProjection(
    [...k.boxCorners(plate, -8, 11)],
    W,
    H,
    { pad: 10, azimuth: 38, elevation: 28 }
  );

  const out: string[] = [benchBase(plate, 6.5, 3, P, true)];
  const letters = ['P', 'H', 'Y', 'S', 'I', 'K', ' ', 'L', 'A', 'B'];
  const unit = 4.6;
  const pitch = 21.5;
  const startX = -102;
  const baseY = -12;

  letters.forEach((ch, idx) => {
    if (ch === ' ') {
      // Engraved divider bar between PHYSIK and LAB
      const divX = startX + idx * pitch + 5;
      out.push(
        S(k.slabOf({ x: divX, y: baseY + 2, w: 2.2, d: 19, r: 0.6 }, 0, 6.5, P, 2, 0.35), {
          tone: 'mid',
        })
      );
      return;
    }
    const isLab = idx >= 7;
    const rects = WORDMARK_GLYPHS[ch] ?? [];
    const gx0 = startX + idx * pitch;
    for (const [rx, ry, rw, rh] of rects) {
      out.push(
        S(
          k.slabOf(
            {
              x: gx0 + rx * unit,
              y: baseY + ry * unit,
              w: rw * unit - 0.35,
              d: rh * unit - 0.35,
              r: 0.55,
            },
            0,
            isLab ? 9.2 : 7.8,
            P,
            2,
            0.55
          ),
          { tone: 'hi', lit: isLab }
        )
      );
    }
  });

  cachedWordmarkSvg = k.figureSvg({
    width: W,
    height: H,
    label: 'Physik Lab',
    body: out.join(''),
    className: 'anatomy-wordmark-svg',
  });
  return cachedWordmarkSvg;
}
