import type { DomainId } from '../physics/curriculum/catalogTypes';
import { renderDomainAnatomySvg } from './anatomy/domainInstruments';
import * as k from './anatomy/isoKit';

const S = (paths: k.SolidPaths, style?: k.SolidStyle) => k.solidSvg(paths, style);
const L = (d: string, style?: k.LineStyle) => k.lineSvg(d, style);
const D = (points: Array<k.Flat | [number, number, number]>, style?: { size?: number; tone?: k.Tone; pulse?: boolean }) =>
  k.dotsSvg(points, style);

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

type ThumbKind = 'wave' | 'orbit' | 'fall' | 'pulse' | 'beam' | 'rig';

const THUMB_W = 240;
const THUMB_H = 120;
const BASE_PLAN: k.Plan = { x: -64, y: -32, w: 128, d: 64, r: 4.5 };

function byDepth(points: k.Plane[], P: k.Projection): k.Plane[] {
  return [...points].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
}

function benchMini(plan: k.Plan, P: k.Projection): string {
  const out: string[] = [`<path class="iso-halo" d="${k.haloOf(plan, -9, 6, P)}"/>`];
  for (const [fx, fy] of byDepth(k.corners(plan, 12), P)) {
    out.push(S(k.cylinder(fx, fy, 3.4, -9, 2.8, P, 14), { tone: 'lo' }));
  }
  out.push(S(k.slabOf(plan, -6, 6, P, 4, 0.9), { tone: 'mid' }));
  out.push(L(k.planOutline(k.insetPlan(plan, 3.5), 0, P, 3), { tone: 'faint' }));
  const screws = k.corners(plan, 6.5);
  out.push(D(screws.map(([sx, sy]) => k.iso([sx, sy, 0], P)), { size: 0.45, tone: 'lo' }));
  return out.join('');
}

function isoThumb(
  kind: ThumbKind,
  label: string,
  extraBounds: k.Point3[],
  build: (P: k.Projection, out: string[]) => void
): string {
  const P = k.fitProjection(
    [...k.boxCorners(BASE_PLAN, -9, 34), ...extraBounds],
    THUMB_W,
    THUMB_H,
    { pad: 10, azimuth: 42, elevation: 29 }
  );
  const out: string[] = [benchMini(BASE_PLAN, P)];
  build(P, out);
  return `<svg class="iso-svg sim-thumb-svg sim-thumb-anatomy thumb-kind-${kind}" viewBox="0 0 ${THUMB_W} ${THUMB_H}" aria-label="${label}" role="img">${out.join('')}</svg>`;
}

function buildArchetype(arch: string, expId: string): string {
  switch (arch) {
    case 'fall-tower':
      return isoThumb('fall', 'Fallturm', [[0, 0, 54]], (P, out) => {
        out.push(S(k.cylinder(0, 0, 14, 0, 48, P, 28, 0.6), { tone: 'mid' }));
        out.push(L(k.sideArc(0, 0, 14, 18, P, 18), { tone: 'red', dashed: true }));
        out.push(L(k.sideArc(0, 0, 14, 34, P, 18), { tone: 'red', dashed: true }));
        out.push(`<g class="thumb-motion">${S(k.cylinder(-3, 0, 3.5, 22, 6, P, 16), { tone: 'hi', lit: true })}</g>`);
      });

    case 'air-track':
      return isoThumb('beam', 'Luftkissenfahrbahn', [], (P, out) => {
        out.push(S(k.slabOf({ x: -54, y: -8, w: 108, d: 16, r: 1.5 }, 0, 6, P, 3, 0.5), { tone: 'mid' }));
        out.push(`<g class="thumb-motion">${S(k.slabOf({ x: -24, y: -10, w: 22, d: 20, r: 2 }, 6, 8, P, 3, 0.5), { tone: 'hi', lit: true })}</g>`);
        if (expId === 'ef-collision') {
          out.push(S(k.slabOf({ x: 12, y: -10, w: 22, d: 20, r: 2 }, 6, 8, P, 3, 0.5), { tone: 'hi' }));
          out.push(L(k.lineOnTop([-2, 0], [10, 0], 10, P), { tone: 'red' }));
        } else {
          out.push(S(k.cylinder(54, 0, 4.5, 4, 4, P, 16), { tone: 'hi' }));
          out.push(L(k.lineOnTop([-2, 0], [54, 0], 10, P), { tone: 'blue' }));
        }
      });

    case 'projectile-launcher':
      return isoThumb('fall', 'Wurfmaschine', [[0, 0, 44]], (P, out) => {
        out.push(S(k.slabOf({ x: -50, y: -12, w: 24, d: 24, r: 3 }, 0, 10, P, 3, 0.5), { tone: 'mid' }));
        out.push(S(k.cylinder(-38, 0, 5, 10, 10, P, 16), { tone: 'hi' }));
        const pts: k.Flat[] = [];
        for (let i = 0; i <= 10; i++) {
          const f = i / 10;
          pts.push(k.iso([-32 + f * 78, 0, 16 + Math.sin(f * Math.PI) * 24], P));
        }
        out.push(L(k.pathOf(pts), { tone: 'blue', dashed: true }));
        out.push(`<g class="thumb-motion">${S(k.cylinder(6, 0, 3.6, 36, 5, P, 14), { tone: 'hi', lit: true })}</g>`);
        out.push(S(k.cylinder(46, 0, 8, 0, 2, P, 18), { tone: 'lo' }));
      });

    case 'incline-plane':
      return isoThumb('fall', 'Schiefe Ebene', [[0, 0, 42]], (P, out) => {
        out.push(S(k.slabOf({ x: -48, y: -18, w: 96, d: 36, r: 2 }, 0, 5, P, 2, 0.4), { tone: 'lo' }));
        out.push(S(k.slabOf({ x: -24, y: -16, w: 68, d: 32, r: 2 }, 5, 10, P, 2, 0.4), { tone: 'mid' }));
        out.push(S(k.slabOf({ x: 6, y: -14, w: 36, d: 28, r: 2 }, 15, 12, P, 2, 0.4), { tone: 'mid' }));
        out.push(`<g class="thumb-motion">${S(k.slabOf({ x: -8, y: -9, w: 18, d: 18, r: 2 }, 15, 9, P, 3, 0.5), { tone: 'hi', lit: true })}</g>`);
        out.push(L(k.lineOnTop([-8, 0], [-36, 0], 18, P), { tone: 'red' }));
      });

    case 'gyro-rotor':
      return isoThumb('orbit', 'Kreisel & Drehimpuls', [[0, 0, 48]], (P, out) => {
        out.push(S(k.cylinder(0, 0, 14, 0, 4, P, 24), { tone: 'lo' }));
        out.push(S(k.cylinder(0, 0, 2.6, 4, 34, P, 16), { tone: 'mid' }));
        out.push(`<g class="thumb-motion">${S(k.cylinder(0, 0, 22, 16, 7, P, 32, 0.6), { tone: 'hi', lit: true })}</g>`);
        out.push(L(k.ring(0, 0, 26, 20, P, 28), { tone: 'blue', dashed: true }));
      });

    case 'looping-track':
      return isoThumb('orbit', 'Looping', [[0, 0, 48]], (P, out) => {
        out.push(S(k.slabOf({ x: -54, y: -10, w: 108, d: 20, r: 2 }, 0, 4, P, 2), { tone: 'lo' }));
        out.push(S(k.cylinder(0, 0, 22, 4, 34, P, 28), { tone: 'mid' }));
        out.push(S(k.cylinder(0, 0, 15, 4, 34.4, P, 24), { tone: 'lo' }));
        out.push(`<g class="thumb-motion">${S(k.slabOf({ x: -6, y: -6, w: 12, d: 12, r: 2 }, 38, 6, P, 2), { tone: 'hi', lit: true })}</g>`);
      });

    case 'lever-balance':
      return isoThumb('rig', 'Hebel & Drehmoment', [[0, 0, 38]], (P, out) => {
        out.push(S(k.cylinder(0, 0, 8, 0, 14, P, 6), { tone: 'mid' }));
        out.push(S(k.slabOf({ x: -48, y: -6, w: 96, d: 12, r: 1.5 }, 14, 4, P, 2), { tone: 'hi' }));
        out.push(S(k.cylinder(-34, 0, 7, 18, 9, P, 18), { tone: 'hi', lit: true }));
        out.push(S(k.cylinder(34, 0, 5.5, 18, 6, P, 18), { tone: 'mid' }));
      });

    case 'orbit-table':
      return isoThumb('orbit', 'Bahnen & Gravitation', [[0, 0, 40]], (P, out) => {
        out.push(S(k.cylinder(-10, 0, 10, 0, 14, P, 24), { tone: 'hi', lit: true }));
        out.push(L(k.ring(4, 0, 38, 8, P, 36), { tone: 'mid', dashed: true }));
        out.push(`<g class="thumb-motion">${S(k.cylinder(36, 12, 5.2, 5, 8, P, 18), { tone: 'hi' })}</g>`);
      });

    case 'torsion-balance':
      return isoThumb('orbit', 'Drehwaage', [[0, 0, 48]], (P, out) => {
        out.push(S(k.cylinder(0, 0, 3, 0, 40, P, 16), { tone: 'mid' }));
        out.push(S(k.slabOf({ x: -34, y: -3, w: 68, d: 6, r: 1 }, 24, 3, P, 2), { tone: 'hi' }));
        out.push(S(k.cylinder(-30, 0, 6, 18, 8, P, 18), { tone: 'hi', lit: true }));
        out.push(S(k.cylinder(30, 0, 6, 18, 8, P, 18), { tone: 'hi', lit: true }));
        out.push(S(k.cylinder(-30, 16, 8.5, 0, 12, P, 20), { tone: 'lo' }));
        out.push(S(k.cylinder(30, -16, 8.5, 0, 12, P, 20), { tone: 'lo' }));
      });

    case 'gravity-well':
      return isoThumb('orbit', 'Potenzialtrichter', [[0, 0, 36]], (P, out) => {
        for (let i = 0; i < 4; i++) {
          out.push(S(k.cylinder(0, 0, 42 - i * 8, i * 4, 4, P, 32), { tone: i === 3 ? 'hi' : 'mid' }));
        }
        out.push(`<g class="thumb-motion">${L(k.ring(0, 0, 26, 14, P, 28), { tone: 'lit' })}</g>`);
      });

    case 'spacetime-cone':
      return isoThumb('beam', 'Raumzeit-Kegel', [[0, 0, 44]], (P, out) => {
        out.push(S(k.cylinder(0, 0, 16, 0, 5, P, 24), { tone: 'mid' }));
        out.push(S(k.cylinder(0, 0, 22, 24, 3, P, 24), { tone: 'lo' }));
        const o = k.iso([0, 0, 5], P);
        out.push(L(k.pathOf([o, k.iso([-20, 0, 24], P)]), { tone: 'red', dashed: true }));
        out.push(L(k.pathOf([o, k.iso([20, 0, 24], P)]), { tone: 'red', dashed: true }));
        out.push(L(k.pathOf([o, k.iso([8, -6, 32], P)]), { tone: 'lit' }));
      });

    case 'gps-orbit':
      return isoThumb('orbit', 'Satellitenbahn', [[0, 0, 44]], (P, out) => {
        out.push(S(k.cylinder(0, 0, 14, 2, 18, P, 26), { tone: 'hi' }));
        out.push(L(k.ring(0, 0, 34, 14, P, 32), { tone: 'mid', dashed: true }));
        out.push(`<g class="thumb-motion">${S(k.slabOf({ x: 26, y: -5, w: 12, d: 10, r: 1.5 }, 16, 6, P, 2), { tone: 'hi', lit: true })}</g>`);
      });

    case 'coulomb-dipole':
      return isoThumb('pulse', 'Coulomb-Dipol', [[0, 0, 40]], (P, out) => {
        out.push(S(k.cylinder(-26, 0, 3.2, 0, 20, P, 14), { tone: 'mid' }));
        out.push(S(k.cylinder(26, 0, 3.2, 0, 20, P, 14), { tone: 'mid' }));
        out.push(S(k.cylinder(-26, 0, 8.5, 20, 11, P, 20), { tone: 'hi', lit: true }));
        out.push(S(k.cylinder(26, 0, 8.5, 20, 11, P, 20), { tone: 'hi' }));
        out.push(`<g class="thumb-motion">${L(k.lineOnTop([-17, 0], [17, 0], 25, P), { tone: 'red', dashed: true })}</g>`);
      });

    case 'capacitor-bench':
      return isoThumb('pulse', 'Plattenkondensator', [[0, 0, 40]], (P, out) => {
        out.push(S(k.slabOf({ x: -30, y: -18, w: 60, d: 36, r: 2 }, 4, 5, P, 3), { tone: 'hi' }));
        out.push(S(k.slabOf({ x: -16, y: -14, w: 32, d: 28, r: 1.5 }, 10, 9, P, 3), { tone: 'mid' }));
        out.push(S(k.slabOf({ x: -30, y: -18, w: 60, d: 36, r: 2 }, 22, 5, P, 3), { tone: 'hi', lit: true }));
      });

    case 'millikan-chamber':
      return isoThumb('fall', 'Millikan-Kammer', [[0, 0, 44]], (P, out) => {
        out.push(S(k.cylinder(0, 0, 22, 0, 6, P, 28), { tone: 'hi' }));
        out.push(S(k.cylinder(0, 0, 18, 6, 24, P, 28), { tone: 'mid' }));
        out.push(S(k.cylinder(0, 0, 22, 30, 5, P, 28), { tone: 'hi' }));
        out.push(`<g class="thumb-motion">${S(k.cylinder(0, 0, 3.2, 16, 4, P, 14), { tone: 'hi', lit: true })}</g>`);
      });

    case 'braun-crt':
      return isoThumb('beam', 'Elektronenstrahlröhre', [[0, 0, 42]], (P, out) => {
        out.push(S(k.slabOf({ x: -50, y: -12, w: 22, d: 24, r: 2 }, 4, 20, P, 3), { tone: 'mid' }));
        out.push(S(k.slabOf({ x: -12, y: -12, w: 24, d: 24, r: 2 }, 6, 4, P, 2), { tone: 'hi' }));
        out.push(S(k.slabOf({ x: -12, y: -12, w: 24, d: 24, r: 2 }, 22, 4, P, 2), { tone: 'hi' }));
        out.push(S(k.slabOf({ x: 42, y: -18, w: 8, d: 36, r: 2 }, 2, 28, P, 3), { tone: 'hi' }));
        out.push(`<g class="thumb-motion">${L(k.pathOf([k.iso([-28, 0, 16], P), k.iso([0, 0, 16], P), k.iso([42, 0, 23], P)]), { tone: 'lit' })}</g>`);
      });

    case 'fadenstrahl':
      return isoThumb('orbit', 'Fadenstrahlrohr', [[0, 0, 44]], (P, out) => {
        out.push(S(k.cylinder(-18, 0, 20, 2, 30, P, 26), { tone: 'mid' }));
        out.push(S(k.cylinder(18, 0, 20, 2, 30, P, 26), { tone: 'mid' }));
        out.push(S(k.cylinder(0, 0, 12, 8, 18, P, 24), { tone: 'lo' }));
        out.push(`<g class="thumb-motion">${L(k.ring(0, 0, 9, 17, P, 24), { tone: 'lit' })}</g>`);
      });

    case 'cyclotron':
      return isoThumb('orbit', 'Zyklotron', [[0, 0, 38]], (P, out) => {
        out.push(S(k.cylinder(-3, 0, 24, 4, 14, P, 24), { tone: 'mid' }));
        out.push(S(k.cylinder(3, 0, 24, 4, 14, P, 24), { tone: 'hi' }));
        out.push(`<g class="thumb-motion">${L(k.ring(0, 0, 16, 18.5, P, 28), { tone: 'lit', dashed: true })}</g>`);
      });

    case 'mass-spec':
      return isoThumb('beam', 'Massenspektrometer', [[0, 0, 38]], (P, out) => {
        out.push(S(k.slabOf({ x: -34, y: -22, w: 50, d: 44, r: 4 }, 2, 16, P, 4), { tone: 'mid' }));
        out.push(S(k.slabOf({ x: 30, y: -20, w: 12, d: 40, r: 2 }, 2, 20, P, 3), { tone: 'hi' }));
        out.push(`<g class="thumb-motion">${L(k.pathOf([k.iso([-44, 0, 12], P), k.iso([0, -6, 19], P), k.iso([30, -10, 19], P)]), { tone: 'red' })}${L(k.pathOf([k.iso([-44, 0, 12], P), k.iso([0, 6, 19], P), k.iso([30, 10, 19], P)]), { tone: 'lit' })}</g>`);
      });

    case 'induction-coil':
      return isoThumb('pulse', 'Induktionsspule', [[0, 0, 38]], (P, out) => {
        out.push(S(k.cylinder(-8, 0, 13, 4, 20, P, 24), { tone: 'mid' }));
        out.push(L(k.coil(-22, 10, [0, 14], 14, 7, 'x', P).front, { tone: 'red' }));
        out.push(`<g class="thumb-motion">${S(k.slabOf({ x: 18, y: -6, w: 28, d: 12, r: 1.5 }, 10, 8, P, 2), { tone: 'hi', lit: true })}</g>`);
      });

    case 'transformer':
      return isoThumb('pulse', 'Transformator', [[0, 0, 42]], (P, out) => {
        out.push(S(k.slabOf({ x: -36, y: -14, w: 72, d: 28, r: 2 }, 2, 26, P, 3), { tone: 'mid' }));
        out.push(S(k.slabOf({ x: -20, y: -14.5, w: 40, d: 29, r: 1.5 }, 8, 14, P, 2), { tone: 'lo' }));
        out.push(L(k.coil(-36, -22, [0, 15], 10, 5, 'x', P).front, { tone: 'red' }));
        out.push(L(k.coil(22, 36, [0, 15], 10, 5, 'x', P).front, { tone: 'lit' }));
      });

    case 'hall-lorentz':
      return isoThumb('beam', 'Magnetfeld & Lorentzkraft', [[0, 0, 40]], (P, out) => {
        out.push(S(k.slabOf({ x: -22, y: -18, w: 44, d: 36, r: 3 }, 2, 6, P, 3), { tone: 'mid' }));
        out.push(S(k.slabOf({ x: -22, y: -18, w: 44, d: 36, r: 3 }, 20, 6, P, 3), { tone: 'hi' }));
        out.push(`<g class="thumb-motion">${S(k.slabOf({ x: -34, y: -6, w: 68, d: 12, r: 1.5 }, 11, 5, P, 2), { tone: 'hi', lit: true })}</g>`);
      });

    case 'superconductor':
      return isoThumb('pulse', 'Supraleitung / Wirbelstrom', [[0, 0, 38]], (P, out) => {
        out.push(S(k.cylinder(0, 0, 26, 2, 8, P, 28), { tone: 'mid' }));
        out.push(`<g class="thumb-motion">${S(k.slabOf({ x: -12, y: -12, w: 24, d: 24, r: 2 }, 18, 8, P, 3), { tone: 'hi', lit: true })}</g>`);
        out.push(L(k.ring(0, 0, 22, 13, P, 24), { tone: 'blue', dashed: true }));
      });

    case 'bldc-motor':
      return isoThumb('orbit', 'Elektromotor', [[0, 0, 40]], (P, out) => {
        out.push(S(k.cylinder(0, 0, 24, 2, 18, P, 28), { tone: 'mid' }));
        out.push(S(k.cylinder(0, 0, 13, 2, 22, P, 24), { tone: 'hi', lit: true }));
        out.push(S(k.cylinder(0, 0, 4, 22, 12, P, 16), { tone: 'hi' }));
      });

    case 'circuit-board':
      return isoThumb('pulse', 'Schaltkreis-Platine', [[0, 0, 34]], (P, out) => {
        out.push(S(k.slabOf({ x: -48, y: -22, w: 96, d: 44, r: 2.5 }, 2, 4, P, 3), { tone: 'lo' }));
        out.push(S(k.slabOf({ x: -38, y: -12, w: 18, d: 20, r: 1.5 }, 6, 10, P, 2), { tone: 'hi' }));
        out.push(S(k.cylinder(0, 0, 8, 6, 12, P, 18), { tone: 'mid' }));
        out.push(S(k.slabOf({ x: 20, y: -12, w: 18, d: 20, r: 1.5 }, 6, 12, P, 2), { tone: 'hi', lit: true }));
        out.push(`<g class="thumb-motion">${L(k.lineOnTop([-20, 0], [20, 0], 6.5, P), { tone: 'lit', flow: true })}</g>`);
      });

    case 'pendulum-spring':
      return isoThumb('wave', 'Pendel & Schwinger', [[0, 0, 48]], (P, out) => {
        out.push(S(k.slabOf({ x: -4, y: -20, w: 8, d: 40, r: 1.5 }, 0, 38, P, 2), { tone: 'mid' }));
        out.push(S(k.slabOf({ x: -4, y: -4, w: 38, d: 8, r: 1.5 }, 34, 4, P, 2), { tone: 'hi' }));
        out.push(`<g class="thumb-motion">${L(k.coil(12, 26, [22, 22], 4, 5, 'y', P).front, { tone: 'mid' })}${S(k.cylinder(22, 0, 7, 10, 8, P, 18), { tone: 'hi', lit: true })}</g>`);
      });

    case 'ripple-tank':
      return isoThumb('wave', 'Wellenwanne', [[0, 0, 34]], (P, out) => {
        out.push(S(k.slabOf({ x: -46, y: -24, w: 92, d: 48, r: 3 }, 2, 10, P, 3), { tone: 'mid' }));
        out.push(`<g class="thumb-motion">${L(k.ring(0, 0, 10, 12.5, P, 24), { tone: 'lit' })}${L(k.ring(0, 0, 20, 12.5, P, 28), { tone: 'blue' })}</g>`);
      });

    case 'optical-bench':
      return isoThumb('beam', 'Optische Bank', [[0, 0, 40]], (P, out) => {
        out.push(S(k.slabOf({ x: -48, y: -10, w: 18, d: 20, r: 2 }, 4, 18, P, 2), { tone: 'mid' }));
        out.push(S(k.cylinder(0, 0, 14, 4, 22, P, 22), { tone: 'hi' }));
        out.push(S(k.slabOf({ x: 38, y: -14, w: 8, d: 28, r: 1.5 }, 4, 24, P, 2), { tone: 'mid' }));
        out.push(`<g class="thumb-motion">${L(k.pathOf([k.iso([-30, 0, 16], P), k.iso([0, 0, 16], P), k.iso([38, 0, 16], P)]), { tone: 'red' })}</g>`);
      });

    case 'interferometer':
      return isoThumb('beam', 'Interferometer', [[0, 0, 38]], (P, out) => {
        out.push(S(k.slabOf({ x: -8, y: -8, w: 16, d: 16, r: 1.5 }, 4, 14, P, 2), { tone: 'hi', lit: true }));
        out.push(S(k.slabOf({ x: 32, y: -10, w: 8, d: 20, r: 1.5 }, 4, 16, P, 2), { tone: 'mid' }));
        out.push(S(k.slabOf({ x: -10, y: -26, w: 20, d: 8, r: 1.5 }, 4, 16, P, 2), { tone: 'mid' }));
        out.push(`<g class="thumb-motion">${L(k.lineOnTop([-42, 0], [32, 0], 11, P), { tone: 'red' })}${L(k.lineOnTop([0, -20], [0, 22], 11, P), { tone: 'red' })}</g>`);
      });

    case 'fiber-optics':
      return isoThumb('beam', 'Glasfaser', [[0, 0, 34]], (P, out) => {
        out.push(S(k.slabOf({ x: -50, y: -12, w: 100, d: 24, r: 6 }, 4, 14, P, 4), { tone: 'mid' }));
        out.push(`<g class="thumb-motion">${L(k.pathOf([k.iso([-46, -4, 12], P), k.iso([-16, 6, 12], P), k.iso([16, -6, 12], P), k.iso([46, 4, 12], P)]), { tone: 'lit' })}</g>`);
      });

    case 'wave-analyzer':
      return isoThumb('wave', 'Wellen-Spektrum', [[0, 0, 42]], (P, out) => {
        const heights = [12, 24, 18, 28, 14, 9];
        heights.forEach((h, i) => {
          out.push(
            S(k.slabOf({ x: -42 + i * 15, y: -8, w: 10, d: 16, r: 1.5 }, 2, h, P, 2), {
              tone: i === 3 ? 'hi' : 'mid',
              lit: i === 3,
            })
          );
        });
      });

    case 'photo-xray':
      return isoThumb('beam', 'Photoeffekt & Röntgen', [[0, 0, 42]], (P, out) => {
        out.push(S(k.cylinder(-22, 0, 12, 4, 22, P, 20), { tone: 'mid' }));
        out.push(S(k.cylinder(24, 0, 10, 4, 22, P, 20), { tone: 'hi', lit: true }));
        out.push(`<g class="thumb-motion">${L(k.lineOnTop([-44, -8], [-22, 0], 18, P), { tone: 'red', dashed: true })}${L(k.lineOnTop([-14, 0], [22, 0], 18, P), { tone: 'blue' })}</g>`);
      });

    case 'slit-crystal':
      return isoThumb('wave', 'Doppelspalt & Beugung', [[0, 0, 40]], (P, out) => {
        out.push(S(k.slabOf({ x: -16, y: -22, w: 6, d: 18, r: 1 }, 4, 22, P, 2), { tone: 'hi' }));
        out.push(S(k.slabOf({ x: -16, y: 4, w: 6, d: 18, r: 1 }, 4, 22, P, 2), { tone: 'hi' }));
        out.push(S(k.slabOf({ x: 34, y: -24, w: 8, d: 48, r: 1.5 }, 4, 24, P, 2), { tone: 'mid' }));
        out.push(`<g class="thumb-motion">${L(k.lineOnTop([34, -12], [34, 12], 16, P), { tone: 'lit' })}</g>`);
      });

    case 'tunnel-stm':
      return isoThumb('pulse', 'Tunneleffekt & STM', [[0, 0, 42]], (P, out) => {
        out.push(S(k.slabOf({ x: -6, y: -20, w: 12, d: 40, r: 1.5 }, 2, 26, P, 2), { tone: 'hi', lit: true }));
        out.push(`<g class="thumb-motion">${L(k.lineOnTop([-46, 0], [-6, 0], 16, P), { tone: 'blue' })}${L(k.lineOnTop([6, 0], [46, 0], 16, P), { tone: 'blue', dashed: true })}</g>`);
      });

    case 'stern-gerlach':
      return isoThumb('beam', 'Stern-Gerlach', [[0, 0, 40]], (P, out) => {
        out.push(S(k.slabOf({ x: -14, y: -16, w: 28, d: 32, r: 2 }, 4, 20, P, 3), { tone: 'mid' }));
        out.push(S(k.slabOf({ x: 34, y: -20, w: 8, d: 40, r: 1.5 }, 4, 22, P, 2), { tone: 'hi' }));
        out.push(`<g class="thumb-motion">${L(k.pathOf([k.iso([-44, 0, 14], P), k.iso([0, 0, 14], P), k.iso([34, -10, 18], P)]), { tone: 'red' })}${L(k.pathOf([k.iso([0, 0, 14], P), k.iso([34, 10, 10], P)]), { tone: 'lit' })}</g>`);
      });

    case 'atom-shells':
      return isoThumb('orbit', 'Energieniveaus', [[0, 0, 42]], (P, out) => {
        out.push(S(k.cylinder(0, 0, 7, 4, 10, P, 18), { tone: 'hi', lit: true }));
        out.push(L(k.ring(0, 0, 18, 9, P, 24), { tone: 'mid' }));
        out.push(L(k.ring(0, 0, 30, 9, P, 28), { tone: 'mid', dashed: true }));
      });

    case 'discharge-laser':
      return isoThumb('beam', 'Entladungsrohr & Laser', [[0, 0, 40]], (P, out) => {
        out.push(S(k.slabOf({ x: -44, y: -10, w: 88, d: 20, r: 5 }, 6, 16, P, 4), { tone: 'mid' }));
        out.push(S(k.slabOf({ x: -46, y: -12, w: 6, d: 24, r: 1 }, 4, 20, P, 2), { tone: 'hi' }));
        out.push(S(k.slabOf({ x: 40, y: -12, w: 6, d: 24, r: 1 }, 4, 20, P, 2), { tone: 'hi' }));
        out.push(`<g class="thumb-motion">${L(k.lineOnTop([-40, 0], [56, 0], 14, P), { tone: 'red' })}</g>`);
      });

    case 'rutherford-cloud':
      return isoThumb('beam', 'Streuung & Nebelkammer', [[0, 0, 38]], (P, out) => {
        out.push(S(k.slabOf({ x: -44, y: -12, w: 18, d: 24, r: 2 }, 4, 16, P, 2), { tone: 'mid' }));
        out.push(S(k.slabOf({ x: 0, y: -18, w: 4, d: 36, r: 1 }, 4, 22, P, 2), { tone: 'hi', lit: true }));
        out.push(`<g class="thumb-motion">${L(k.pathOf([k.iso([-26, 0, 14], P), k.iso([0, 0, 14], P), k.iso([38, -14, 18], P)]), { tone: 'red' })}</g>`);
      });

    case 'fission-decay':
      return isoThumb('pulse', 'Kernspaltung & Zerfall', [[0, 0, 40]], (P, out) => {
        out.push(S(k.cylinder(-18, 0, 9, 6, 14, P, 20), { tone: 'hi', lit: true }));
        out.push(S(k.cylinder(22, -12, 6.5, 6, 10, P, 16), { tone: 'mid' }));
        out.push(S(k.cylinder(22, 12, 6.5, 6, 10, P, 16), { tone: 'mid' }));
        out.push(`<g class="thumb-motion">${L(k.lineOnTop([-9, 0], [16, -12], 14, P), { tone: 'red' })}${L(k.lineOnTop([-9, 0], [16, 12], 14, P), { tone: 'red' })}</g>`);
      });

    case 'tokamak-fusion':
      return isoThumb('orbit', 'Tokamak Fusion', [[0, 0, 42]], (P, out) => {
        out.push(S(k.cylinder(0, 0, 30, 4, 16, P, 28), { tone: 'mid' }));
        out.push(S(k.cylinder(0, 0, 14, 4, 17, P, 20), { tone: 'lo' }));
        out.push(`<g class="thumb-motion">${L(k.ring(0, 0, 22, 20.5, P, 28), { tone: 'lit' })}</g>`);
      });

    case 'mri-gantry':
      return isoThumb('pulse', 'MRT / Bildgebung', [[0, 0, 42]], (P, out) => {
        out.push(S(k.cylinder(0, 0, 22, 4, 24, P, 28), { tone: 'mid' }));
        out.push(S(k.cylinder(0, 0, 12, 4, 24.5, P, 24), { tone: 'lo' }));
        out.push(S(k.slabOf({ x: -10, y: -30, w: 20, d: 60, r: 2 }, 4, 6, P, 2), { tone: 'hi', lit: true }));
      });

    case 'piston-thermo':
      return isoThumb('pulse', 'Thermodynamik-Zylinder', [[0, 0, 44]], (P, out) => {
        out.push(S(k.cylinder(0, 0, 18, 2, 28, P, 26), { tone: 'mid' }));
        out.push(`<g class="thumb-motion">${S(k.cylinder(0, 0, 16, 18, 5, P, 24), { tone: 'hi', lit: true })}</g>`);
        out.push(L(k.ring(0, 0, 14, 2, P, 20), { tone: 'red' }));
      });

    case 'heat-bridge':
      return isoThumb('pulse', 'Wärmeleitung', [[0, 0, 36]], (P, out) => {
        out.push(S(k.slabOf({ x: -46, y: -14, w: 22, d: 28, r: 2 }, 2, 18, P, 2), { tone: 'hi', lit: true }));
        out.push(S(k.slabOf({ x: 24, y: -14, w: 22, d: 28, r: 2 }, 2, 18, P, 2), { tone: 'mid' }));
        out.push(S(k.slabOf({ x: -24, y: -6, w: 48, d: 12, r: 1 }, 8, 6, P, 2), { tone: 'hi' }));
      });

    case 'brake-disc':
      return isoThumb('orbit', 'Bremsscheibe', [[0, 0, 40]], (P, out) => {
        out.push(S(k.cylinder(0, 0, 22, 4, 6, P, 28), { tone: 'mid' }));
        out.push(S(k.slabOf({ x: 10, y: -14, w: 16, d: 28, r: 2 }, 2, 12, P, 2), { tone: 'hi', lit: true }));
      });

    case 'climate-dome':
      return isoThumb('pulse', 'Klima & Strahlung', [[0, 0, 40]], (P, out) => {
        out.push(S(k.cylinder(0, 0, 22, 2, 12, P, 26), { tone: 'hi' }));
        out.push(L(k.ring(0, 0, 28, 14, P, 28), { tone: 'mid', dashed: true }));
        out.push(`<g class="thumb-motion">${L(k.lineOnTop([-34, -10], [-14, -4], 20, P), { tone: 'lit' })}</g>`);
      });

    case 'rocket-pad':
      return isoThumb('fall', 'Rakete & Startrampe', [[0, 0, 52]], (P, out) => {
        out.push(S(k.slabOf({ x: -24, y: -18, w: 12, d: 36, r: 1.5 }, 0, 36, P, 2), { tone: 'mid' }));
        out.push(`<g class="thumb-motion">${S(k.cylinder(4, 0, 7, 10, 32, P, 20), { tone: 'hi', lit: true })}</g>`);
      });

    case 'telescope-astro':
      return isoThumb('orbit', 'Astrophysik', [[0, 0, 44]], (P, out) => {
        out.push(S(k.cylinder(-18, 0, 5, 0, 16, P, 14), { tone: 'mid' }));
        out.push(S(k.slabOf({ x: -28, y: -6, w: 34, d: 12, r: 3 }, 14, 10, P, 3), { tone: 'hi' }));
        out.push(S(k.cylinder(28, 0, 10, 10, 14, P, 20), { tone: 'hi', lit: true }));
        out.push(L(k.ring(28, 0, 18, 17, P, 24), { tone: 'mid' }));
      });

    case 'wind-tunnel':
      return isoThumb('beam', 'Windkanal & Aerodynamik', [[0, 0, 38]], (P, out) => {
        out.push(S(k.slabOf({ x: -20, y: -14, w: 40, d: 28, r: 6 }, 8, 7, P, 4), { tone: 'hi', lit: true }));
        out.push(`<g class="thumb-motion">${L(k.lineOnTop([-46, -12], [46, -12], 12, P), { tone: 'blue', flow: true })}${L(k.lineOnTop([-46, 12], [46, 12], 12, P), { tone: 'blue', flow: true })}</g>`);
      });

    case 'turbofan':
      return isoThumb('orbit', 'Turbofan-Triebwerk', [[0, 0, 40]], (P, out) => {
        out.push(S(k.cylinder(0, 0, 20, 4, 24, P, 26), { tone: 'mid' }));
        out.push(`<g class="thumb-motion">${S(k.cylinder(0, 0, 12, 6, 20, P, 18), { tone: 'hi', lit: true })}</g>`);
      });

    case 'venturi-pipe':
      return isoThumb('beam', 'Venturi-Rohr', [[0, 0, 42]], (P, out) => {
        out.push(S(k.slabOf({ x: -46, y: -12, w: 32, d: 24, r: 4 }, 4, 14, P, 3), { tone: 'mid' }));
        out.push(S(k.slabOf({ x: -14, y: -7, w: 28, d: 14, r: 3 }, 7, 8, P, 3), { tone: 'hi', lit: true }));
        out.push(S(k.slabOf({ x: 14, y: -12, w: 32, d: 24, r: 4 }, 4, 14, P, 3), { tone: 'mid' }));
      });

    case 'buoyancy-tank':
      return isoThumb('fall', 'Auftrieb & Hydrostatik', [[0, 0, 42]], (P, out) => {
        out.push(S(k.slabOf({ x: -28, y: -20, w: 56, d: 40, r: 2 }, 2, 22, P, 3), { tone: 'mid' }));
        out.push(`<g class="thumb-motion">${S(k.slabOf({ x: -10, y: -10, w: 20, d: 20, r: 2 }, 10, 14, P, 2), { tone: 'hi', lit: true })}</g>`);
      });

    case 'highspeed-train':
      return isoThumb('beam', 'Hochgeschwindigkeitszug', [[0, 0, 36]], (P, out) => {
        out.push(S(k.slabOf({ x: -54, y: -12, w: 108, d: 24, r: 1 }, 0, 3, P, 2), { tone: 'lo' }));
        out.push(`<g class="thumb-motion">${S(k.slabOf({ x: -34, y: -9, w: 68, d: 18, r: 5 }, 3, 12, P, 4), { tone: 'hi', lit: true })}</g>`);
      });

    case 'ev-chassis':
      return isoThumb('beam', 'E-Antrieb & Fahrzeug', [[0, 0, 36]], (P, out) => {
        out.push(S(k.slabOf({ x: -38, y: -16, w: 76, d: 32, r: 3 }, 4, 10, P, 3), { tone: 'mid' }));
        out.push(S(k.slabOf({ x: -18, y: -10, w: 36, d: 20, r: 2 }, 14, 7, P, 2), { tone: 'hi', lit: true }));
      });

    default:
      return isoThumb('orbit', 'Windkraftanlage', [[0, 0, 50]], (P, out) => {
        out.push(S(k.cylinder(0, 0, 4, 0, 36, P, 16), { tone: 'mid' }));
        out.push(S(k.slabOf({ x: -6, y: -5, w: 16, d: 10, r: 2 }, 34, 7, P, 2), { tone: 'hi' }));
        out.push(`<g class="thumb-motion">${L(k.ring(10, 0, 16, 37, P, 24), { tone: 'lit' })}</g>`);
      });
  }
}

const EXP_TO_ARCH: Record<string, string> = {
  'ef-fall': 'fall-tower',
  'ef-track': 'air-track',
  'ef-collision': 'air-track',
  'found-forces-3d': 'air-track',
  'ef-throw': 'projectile-launcher',
  'ef-incline': 'incline-plane',
  'found-energy-skate': 'incline-plane',
  'ef-rotation': 'gyro-rotor',
  'ef-gyroscope': 'gyro-rotor',
  'ef-looping': 'looping-track',
  'found-lever-torque': 'lever-balance',
  'ef-circle-kepler': 'orbit-table',
  'ast-hohmann': 'orbit-table',
  'ast-swingby-lagrange': 'orbit-table',
  'ast-tides-roche': 'orbit-table',
  'ef-cavendish': 'torsion-balance',
  'ef-coriolis': 'torsion-balance',
  'ef-grav-potential': 'gravity-well',
  'ast-blackhole': 'gravity-well',
  'rel-lorentz-muons': 'spacetime-cone',
  'rel-minkowski': 'spacetime-cone',
  'rel-energy-mass': 'spacetime-cone',
  'app-gps-relativity': 'gps-orbit',
  'cap-aurora': 'gps-orbit',
  'em-coulomb': 'coulomb-dipole',
  'found-ohm-water': 'capacitor-bench',
  'em-millikan': 'millikan-chamber',
  'em-braun': 'braun-crt',
  'em-electron-microscope': 'braun-crt',
  'em-fadenstrahl': 'fadenstrahl',
  'em-cyclotron': 'cyclotron',
  'em-mass-spec': 'mass-spec',
  'cap-cern-detector': 'mass-spec',
  'em-induction': 'induction-coil',
  'em-thomson-ring': 'induction-coil',
  'app-induction-cooktop': 'induction-coil',
  'em-transformer': 'transformer',
  'em-hall-coil': 'hall-lorentz',
  'em-leiterschaukel': 'hall-lorentz',
  'found-magnet': 'hall-lorentz',
  'em-superconductor': 'superconductor',
  'app-ice-brake': 'superconductor',
  'em-bldc-motor': 'bldc-motor',
  'em-rc-rl': 'circuit-board',
  'em-kirchhoff': 'circuit-board',
  'em-rlc-ac': 'circuit-board',
  'found-current': 'circuit-board',
  'found-circuit-2d': 'circuit-board',
  'elec-pn-diode': 'circuit-board',
  'elec-transistor': 'circuit-board',
  'elec-nyquist': 'circuit-board',
  'elec-pid': 'circuit-board',
  'app-led-diode': 'circuit-board',
  'app-solar-led': 'circuit-board',
  'cap-powergrid': 'circuit-board',
  'wave-pendulum': 'pendulum-spring',
  'wave-pohl': 'pendulum-spring',
  'wave-oscillator': 'pendulum-spring',
  'wave-coupled': 'pendulum-spring',
  'found-wave-basics': 'ripple-tank',
  'wave-optics': 'optical-bench',
  'found-optics-lens': 'optical-bench',
  'wave-optical-instruments': 'optical-bench',
  'wave-brewster': 'optical-bench',
  'wave-thin-film': 'optical-bench',
  'wave-michelson': 'interferometer',
  'q-machzehnder': 'interferometer',
  'cap-ligo': 'interferometer',
  'wave-fiber-optics': 'fiber-optics',
  'wave-fourier': 'wave-analyzer',
  'wave-doppler': 'wave-analyzer',
  'wave-standing-pol': 'wave-analyzer',
  'app-anc-headphones': 'wave-analyzer',
  'app-em-wave-3d': 'wave-analyzer',
  'q-photo': 'photo-xray',
  'q-xray': 'photo-xray',
  'q-compton': 'photo-xray',
  'q-bragg': 'slit-crystal',
  'q-tunnel': 'tunnel-stm',
  'q-stm': 'tunnel-stm',
  'q-stern-gerlach': 'stern-gerlach',
  'q-bb84': 'stern-gerlach',
  'nuc-bohr': 'atom-shells',
  'nuc-spectroscopy': 'atom-shells',
  'nuc-well': 'atom-shells',
  'nuc-franck-hertz': 'discharge-laser',
  'nuc-laser': 'discharge-laser',
  'nuc-radiation': 'rutherford-cloud',
  'nuc-cloud-chamber': 'rutherford-cloud',
  'nuc-fission': 'fission-decay',
  'nuc-decay': 'fission-decay',
  'nuc-standard-model': 'fission-decay',
  'nuc-fusion': 'tokamak-fusion',
  'app-mri-pet': 'mri-gantry',
  'app-mrt-scanner': 'mri-gantry',
  'cap-medical-imaging': 'mri-gantry',
  'th-pv-process': 'piston-thermo',
  'th-entropy': 'piston-thermo',
  'th-phase-diagram': 'piston-thermo',
  'th-heat-pump': 'heat-bridge',
  'th-heat-transfer': 'heat-bridge',
  'found-heat-conduction': 'heat-bridge',
  'th-car-brake': 'brake-disc',
  'aero-rto-brake': 'brake-disc',
  'th-greenhouse': 'climate-dome',
  'th-blackbody': 'climate-dome',
  'cap-climate-albedo': 'climate-dome',
  'ast-rocket': 'rocket-pad',
  'cap-rocket-orbit': 'rocket-pad',
  'cap-reentry': 'rocket-pad',
  'ast-hrd': 'telescope-astro',
  'ast-redshift': 'telescope-astro',
  'aero-ground-effect': 'wind-tunnel',
  'aero-supersonic': 'wind-tunnel',
  'aero-flight-stability': 'wind-tunnel',
  'aero-turbofan': 'turbofan',
  'fluid-venturi': 'venturi-pipe',
  'fluid-reynolds': 'venturi-pipe',
  'fluid-archimedes': 'buoyancy-tank',
  'fluid-magnus': 'buoyancy-tank',
  'cap-highspeed-train': 'highspeed-train',
  'cap-ev-powertrain': 'ev-chassis',
  'cap-car-highway': 'ev-chassis',
  'app-crumple-zone': 'ev-chassis',
  'cap-wind-turbine': 'wind-turbine',
};

const thumbCache = new Map<string, string>();

/**
 * Generates true 4-tone isometric Anatomy instrument thumbnails for all 133 experiments
 * in the Themen-Simulationsbibliothek.
 */
export function renderExperimentThumbnailSvg(expId: string): string {
  const anatomyDom = ANATOMY_CARD_EXPS[expId];
  if (anatomyDom) {
    return renderDomainAnatomySvg(anatomyDom, 'sim-thumb-svg sim-thumb-anatomy');
  }
  const cached = thumbCache.get(expId);
  if (cached) return cached;
  const arch = EXP_TO_ARCH[expId] ?? 'circuit-board';
  const svg = buildArchetype(arch, expId);
  thumbCache.set(expId, svg);
  return svg;
}
