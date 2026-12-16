/**
 * Pure SI Abitur-Präzisions-Module für alle 13 zentralen Q1/Q2-Experimente.
 * Zero DOM / Three.js dependencies.
 */
import { CONST } from './constants';

export function capacitorEnergyBalance(
  areaM2: number,
  d1M: number,
  d2M: number,
  uConstV: number,
  epsR = 1,
): { c1: number; c2: number; dEel: number; wQuelle: number; wMech: number } {
  const c1 = CONST.epsilon0 * epsR * (areaM2 / d1M);
  const c2 = CONST.epsilon0 * epsR * (areaM2 / d2M);
  const dEel = 0.5 * (c2 - c1) * uConstV * uConstV;
  const dQ = (c2 - c1) * uConstV;
  const wQuelle = uConstV * dQ;
  const wMech = dEel - wQuelle;
  return { c1, c2, dEel, wQuelle, wMech };
}

export function helmholtzFieldT(turnsN: number, currentA: number, radiusM: number): number {
  return Math.pow(4 / 5, 1.5) * CONST.mu0 * ((turnsN * currentA) / Math.max(1e-4, radiusM));
}

export function lenzBrakingPower(bT: number, lengthM: number, vMs: number, rLoadOhm: number): { fLenzN: number; pElW: number; pMechW: number } {
  const fLenzN = (bT * bT * lengthM * lengthM * vMs) / Math.max(1e-6, rLoadOhm);
  const pElW = fLenzN * vMs;
  return { fLenzN, pElW, pMechW: fLenzN * vMs };
}

export function gratingIntensity(alphaRad: number, lambdaM: number, slitWidthM: number, slitSpacingM: number, nSlits = 6): number {
  const sinA = Math.sin(alphaRad);
  const beta = (Math.PI * slitWidthM * sinA) / lambdaM;
  const gamma = (Math.PI * slitSpacingM * sinA) / lambdaM;
  const single = Math.abs(beta) < 1e-9 ? 1 : Math.pow(Math.sin(beta) / beta, 2);
  const multi = Math.abs(Math.sin(gamma)) < 1e-9 ? 1 : Math.pow(Math.sin(nSlits * gamma) / (nSlits * Math.sin(gamma)), 2);
  return single * multi;
}

export function finiteWellGroundEnergyEv(widthM: number, depthEv: number): { eFiniteEv: number; eInfiniteEv: number } {
  const me = 9.1093837015e-31;
  const hbar = CONST.h / (2 * Math.PI);
  const eInfJ = (CONST.h * CONST.h) / (8 * me * widthM * widthM);
  const eInfiniteEv = eInfJ / CONST.e;
  const v0J = depthEv * CONST.e;
  const z0 = (widthM * 0.5 * Math.sqrt(2 * me * v0J)) / hbar;
  // Bisection for even-parity ground state: z * tan(z) = sqrt(z0^2 - z^2)
  let lo = 1e-4;
  let hi = Math.min(Math.PI * 0.499, z0 - 1e-4);
  for (let i = 0; i < 40; i++) {
    const mid = 0.5 * (lo + hi);
    const lhs = mid * Math.tan(mid);
    const rhs = Math.sqrt(Math.max(0, z0 * z0 - mid * mid));
    if (lhs < rhs) lo = mid;
    else hi = mid;
  }
  const z = 0.5 * (lo + hi);
  const eFiniteJ = (2 * hbar * hbar * z * z) / (me * widthM * widthM);
  return { eFiniteEv: eFiniteJ / CONST.e, eInfiniteEv };
}

export function geigerDeadTimeTrueRate(nMeasuredHz: number, tauS: number): number {
  return nMeasuredHz / Math.max(1e-6, 1 - nMeasuredHz * tauS);
}

export function rlcDampedOmega(lH: number, cF: number, rOhm: number): { omega0: number; omegaDamped: number; rAperiodic: number } {
  const omega0 = 1 / Math.sqrt(lH * cF);
  const rAperiodic = 2 * Math.sqrt(lH / cF);
  const disc = 1 / (lH * cF) - (rOhm * rOhm) / (4 * lH * lH);
  const omegaDamped = disc > 0 ? Math.sqrt(disc) : 0;
  return { omega0, omegaDamped, rAperiodic };
}
