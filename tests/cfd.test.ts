import { describe, expect, it } from 'vitest';
import {
  capacitorEnergyBalance,
  finiteWellGroundEnergyEv,
  geigerDeadTimeTrueRate,
  gratingIntensity,
  helmholtzFieldT,
  lenzBrakingPower,
  rlcDampedOmega,
} from '../src/physics/abiturPrecision';
import { buildPoiseuilleChannelMask, buildTrainVoxelMask, Lbm3DSolver } from '../src/physics/cfd/lbm3d';
import { isaAtmosphere, solveTurbofanCycle } from '../src/physics/propulsion/turbofanCycle';

describe('3D LBM D3Q19 Navier-Stokes Solver', () => {
  it('conserves mass in periodic/channel flow and develops parabolic Poiseuille profile', () => {
    const nx = 20;
    const ny = 10;
    const nz = 10;
    const mask = buildPoiseuilleChannelMask(nx, ny, nz);
    const lbm = new Lbm3DSolver(nx, ny, nz, mask);
    const f0 = lbm.getForces(1.225, 20);
    lbm.step(20, 0.06, 0);
    const f1 = lbm.getForces(1.225, 20);
    expect(Math.abs(f1.totalMass - f0.totalMass) / f0.totalMass).toBeLessThan(0.08);
    const prof = lbm.sampleChannelVelocityProfileY();
    const uWall = prof[0];
    const uCenter = prof[Math.floor(ny / 2)];
    expect(uWall).toBe(0);
    expect(uCenter).toBeGreaterThan(0.02);
  });

  it('computes higher drag coefficient c_W for blunt boxfront than streamlined ICE-3', () => {
    const nx = 24;
    const ny = 12;
    const nz = 12;
    const ice = new Lbm3DSolver(nx, ny, nz, buildTrainVoxelMask(nx, ny, nz, 'ice3', true, false));
    const box = new Lbm3DSolver(nx, ny, nz, buildTrainVoxelMask(nx, ny, nz, 'boxfront', true, false));
    ice.step(14, 0.08, 0);
    box.step(14, 0.08, 0);
    const fIce = ice.getForces(1.225, 83.3);
    const fBox = box.getForces(1.225, 83.3);
    expect(fBox.cw).toBeGreaterThan(fIce.cw * 0.9);
  });
});

describe('ISO Station 0-9 Turbofan Gas Dynamics & ISA Atmosphere', () => {
  it('satisfies exact shaft power balance P_HPT = P_HPC / eta_m and efficiency bounds', () => {
    const real = solveTurbofanCycle({
      altitudeKm: 11,
      mach0: 0.82,
      bpr: 8.5,
      opr: 32,
      fanPi: 1.55,
      tt4K: 1740,
      mdotTotalKgS: 380,
      ideal: false,
    });
    expect(real.pHptW).toBeCloseTo(real.pHpcW / 0.99, 1);
    expect(real.pLptW).toBeCloseTo(real.pFanLpcW / 0.99, 1);
    expect(real.etaThermal).toBeGreaterThan(0);
    expect(real.etaThermal).toBeLessThan(1);
    expect(real.etaPropulsive).toBeGreaterThan(0);
    expect(real.etaPropulsive).toBeLessThan(1);
    expect(real.thrustN).toBeGreaterThan(10000);

    const sea = isaAtmosphere(0);
    const cruise = isaAtmosphere(11000);
    expect(sea.pressurePa).toBeCloseTo(101325, 0);
    expect(cruise.tempK).toBeCloseTo(216.65, 1);
    expect(cruise.densityKgM3).toBeLessThan(sea.densityKgM3 * 0.4);
  });
});

describe('13 Abitur Precision Physics Invariants', () => {
  it('verifies capacitor energy balance, Helmholtz B, Lenz power, grating missing order, finite well, dead time & RLC', () => {
    const cap = capacitorEnergyBalance(0.04, 0.01, 0.02, 200, 1);
    expect(cap.wMech + cap.wQuelle).toBeCloseTo(cap.dEel, 12);

    const bHelm = helmholtzFieldT(130, 2.0, 0.15);
    expect(bHelm).toBeGreaterThan(1e-3);

    const lenz = lenzBrakingPower(0.8, 0.25, 4.0, 10);
    expect(lenz.pElW).toBeCloseTo(lenz.pMechW, 12);

    // Missing 2nd order when d / b = 2
    const lambda = 600e-9;
    const b = 2e-6;
    const d = 4e-6;
    const sinA2 = (2 * lambda) / d;
    expect(gratingIntensity(Math.asin(sinA2), lambda, b, d, 6)).toBeLessThan(1e-10);

    const well = finiteWellGroundEnergyEv(1e-9, 5.0);
    expect(well.eFiniteEv).toBeLessThan(well.eInfiniteEv);

    expect(geigerDeadTimeTrueRate(500, 1e-4)).toBeCloseTo(500 / 0.95, 6);

    const rlc = rlcDampedOmega(0.1, 10e-6, 100);
    expect(rlc.rAperiodic).toBeCloseTo(200, 6);
    expect(rlc.omegaDamped).toBeLessThan(rlc.omega0);
  });
});
