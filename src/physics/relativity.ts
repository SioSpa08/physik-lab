import { CONST } from './constants';

/**
 * Exact Special Relativity helper functions shared across particle accelerators,
 * electron beams, electron diffraction, X-ray tubes, and optical Doppler shifts.
 * Strictly SI units throughout.
 */

/** Lorentz factor gamma = 1 / sqrt(1 - beta^2) for |beta| < 1. */
export function lorentzGammaFromBeta(beta: number): number {
  const b = Math.min(0.9999999, Math.abs(beta));
  return 1 / Math.sqrt(Math.max(1e-14, 1 - b * b));
}

/** Lorentz factor gamma = 1 + (q * U) / (m0 * c^2) for a particle accelerated through U_B. */
export function lorentzGammaFromVoltage(
  uAccelV: number,
  restMassKg: number = CONST.m_e,
  chargeC: number = CONST.e
): number {
  const eKin = Math.max(0, chargeC * uAccelV);
  return 1 + eKin / (restMassKg * CONST.c * CONST.c);
}

/** Classical non-relativistic velocity v = sqrt(2 * q * U / m0). */
export function classicalVelocityFromVoltage(
  uAccelV: number,
  restMassKg: number = CONST.m_e,
  chargeC: number = CONST.e
): number {
  return Math.sqrt(Math.max(0, (2 * chargeC * uAccelV) / restMassKg));
}

/** Exact relativistic velocity v = c * sqrt(1 - 1 / gamma^2). */
export function relativisticVelocityFromVoltage(
  uAccelV: number,
  restMassKg: number = CONST.m_e,
  chargeC: number = CONST.e
): number {
  const gamma = lorentzGammaFromVoltage(uAccelV, restMassKg, chargeC);
  return CONST.c * Math.sqrt(Math.max(0, 1 - 1 / (gamma * gamma)));
}

/** Exact relativistic momentum p = sqrt(2 m0 E_kin + (E_kin / c)^2) = gamma * m0 * v. */
export function relativisticMomentumFromVoltage(
  uAccelV: number,
  restMassKg: number = CONST.m_e,
  chargeC: number = CONST.e
): number {
  const eKin = Math.max(0, chargeC * uAccelV);
  return Math.sqrt(2 * restMassKg * eKin + Math.pow(eKin / CONST.c, 2));
}

/**
 * De Broglie wavelength lambda = h / p for a particle accelerated through U_B.
 * Switches cleanly between classical (p = sqrt(2 m0 q U)) and exact relativistic momentum.
 */
export function deBroglieWavelength(
  uAccelV: number,
  relativistic = false,
  restMassKg: number = CONST.m_e,
  chargeC: number = CONST.e
): number {
  const u = Math.max(1e-6, uAccelV);
  const p = relativistic
    ? relativisticMomentumFromVoltage(u, restMassKg, chargeC)
    : Math.sqrt(2 * restMassKg * chargeC * u);
  return CONST.h / Math.max(1e-40, p);
}

/**
 * Exact relativistic optical Doppler ratio f_obs / f_src for source speed beta = v/c
 * at viewing angle thetaRad (0 = approaching head-on, pi/2 = transverse, pi = receding).
 */
export function relativisticDopplerRatio(beta: number, thetaRad = 0): number {
  const b = Math.min(0.999999, Math.max(0, beta));
  const gamma = lorentzGammaFromBeta(b);
  return 1 / (gamma * (1 - b * Math.cos(thetaRad)));
}
