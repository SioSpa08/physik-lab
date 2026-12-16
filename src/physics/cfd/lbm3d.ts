/**
 * Pure TypeScript 3D Lattice-Boltzmann (D3Q19) Navier-Stokes Solver
 * with Smagorinsky LES Subgrid Turbulence & Momentum-Exchange Force Integration.
 * Zero DOM / Three.js dependencies (strictly pure SI/lattice physics).
 */

export type TrainShapeId = 'ice3' | 'shinkansen' | 'boxfront';
export type LbmQuality = 'compact' | 'standard' | 'high';

export interface LbmProbeSample {
  p: number;
  cp: number;
  ux: number;
  uy: number;
  uz: number;
  speed: number;
  omegaMag: number;
  qCriterion: number;
}

export interface LbmForceResult {
  dragN: number;
  liftN: number;
  sideN: number;
  cw: number;
  ca: number;
  powerW: number;
  totalMass: number;
}

// D3Q19 discrete velocity vectors
const EX = new Int8Array([0, 1, -1, 0, 0, 0, 0, 1, -1, 1, -1, 1, -1, 1, -1, 0, 0, 0, 0]);
const EY = new Int8Array([0, 0, 0, 1, -1, 0, 0, 1, -1, -1, 1, 0, 0, 0, 0, 1, -1, 1, -1]);
const EZ = new Int8Array([0, 0, 0, 0, 0, 1, -1, 0, 0, 0, 0, 1, -1, -1, 1, 1, -1, -1, 1]);
const OPP = new Uint8Array([0, 2, 1, 4, 3, 6, 5, 8, 7, 10, 9, 12, 11, 14, 13, 16, 15, 18, 17]);
const W = new Float64Array([
  1 / 3,
  1 / 18, 1 / 18, 1 / 18, 1 / 18, 1 / 18, 1 / 18,
  1 / 36, 1 / 36, 1 / 36, 1 / 36, 1 / 36, 1 / 36,
  1 / 36, 1 / 36, 1 / 36, 1 / 36, 1 / 36, 1 / 36,
]);

export function gridSizeForQuality(q: LbmQuality): [number, number, number] {
  if (q === 'high') return [40, 16, 16];
  if (q === 'standard') return [32, 14, 14];
  return [24, 12, 12];
}

export function buildPoiseuilleChannelMask(nx: number, ny: number, nz: number): Uint8Array {
  const mask = new Uint8Array(nx * ny * nz);
  for (let x = 0; x < nx; x++) {
    for (let y = 0; y < ny; y++) {
      for (let z = 0; z < nz; z++) {
        if (y === 0 || y === ny - 1 || z === 0 || z === nz - 1) {
          mask[(x * ny + y) * nz + z] = 1;
        }
      }
    }
  }
  return mask;
}

export function buildTrainVoxelMask(
  nx: number,
  ny: number,
  nz: number,
  shape: TrainShapeId,
  pantograph: boolean,
  tunnel: boolean,
): Uint8Array {
  const mask = new Uint8Array(nx * ny * nz);
  const zMid = (nz - 1) * 0.5;
  const xNose = Math.floor(nx * 0.28);
  const xTail = Math.floor(nx * 0.84);
  const bodyLen = Math.max(4, xTail - xNose);
  const halfW = Math.max(1.5, nz * 0.16);
  const roofH = Math.max(2.5, ny * 0.38);

  for (let x = 0; x < nx; x++) {
    for (let y = 0; y < ny; y++) {
      for (let z = 0; z < nz; z++) {
        const idx = (x * ny + y) * nz + z;
        if (y === 0) {
          mask[idx] = 1; // ground plane
          continue;
        }
        if (tunnel && (y === ny - 1 || z === 0 || z === nz - 1)) {
          mask[idx] = 1;
          continue;
        }
        if (x >= xNose && x <= xTail) {
          const s = (x - xNose) / bodyLen; // 0 at nose tip, 1 at tail
          let noseScale = 1;
          if (s < 0.24) {
            const u = s / 0.24;
            if (shape === 'ice3') noseScale = Math.pow(u, 0.52);
            else if (shape === 'shinkansen') noseScale = Math.pow(u, 0.72) * (0.85 + 0.15 * u);
            else noseScale = u < 0.12 ? 0.88 : 1.0; // blunt boxfront
          }
          const localH = 1 + (roofH - 1) * noseScale;
          const localW = halfW * (0.35 + 0.65 * noseScale);
          if (y <= localH && Math.abs(z - zMid) <= localW) {
            mask[idx] = 1;
            continue;
          }
        }
        // Roof pantograph obstacle
        if (pantograph && x >= Math.floor(nx * 0.52) && x <= Math.floor(nx * 0.56)) {
          if (y > roofH && y <= roofH + Math.max(1.2, ny * 0.12) && Math.abs(z - zMid) <= 1.0) {
            mask[idx] = 1;
          }
        }
      }
    }
  }
  return mask;
}

export class Lbm3DSolver {
  public readonly nx: number;
  public readonly ny: number;
  public readonly nz: number;
  public readonly nCells: number;
  private f: Float64Array;
  private fNext: Float64Array;
  private rho: Float64Array;
  private ux: Float64Array;
  private uy: Float64Array;
  private uz: Float64Array;
  private solid: Uint8Array;
  private uInlet = 0.08;
  private betaRad = 0;
  private tau0 = 0.62;
  private csSmag = 0.14;
  private lastDragLat = 0;
  private lastLiftLat = 0;
  private lastSideLat = 0;

  constructor(nx = 32, ny = 14, nz = 14, solidMask?: Uint8Array) {
    this.nx = nx;
    this.ny = ny;
    this.nz = nz;
    this.nCells = nx * ny * nz;
    this.f = new Float64Array(this.nCells * 19);
    this.fNext = new Float64Array(this.nCells * 19);
    this.rho = new Float64Array(this.nCells);
    this.ux = new Float64Array(this.nCells);
    this.uy = new Float64Array(this.nCells);
    this.uz = new Float64Array(this.nCells);
    this.solid = solidMask ? new Uint8Array(solidMask) : new Uint8Array(this.nCells);
    this.reset(0.08, 0);
  }

  public setSolidMask(mask: Uint8Array): void {
    if (mask.length === this.nCells) {
      this.solid.set(mask);
    }
  }

  public reset(uInlet = 0.08, betaRad = 0): void {
    this.uInlet = Math.max(0.01, Math.min(0.14, uInlet));
    this.betaRad = betaRad;
    const ux0 = this.uInlet * Math.cos(betaRad);
    const uz0 = this.uInlet * Math.sin(betaRad);
    const uu = ux0 * ux0 + uz0 * uz0;
    for (let c = 0; c < this.nCells; c++) {
      const isSol = this.solid[c] === 1;
      this.rho[c] = 1.0;
      this.ux[c] = isSol ? 0 : ux0;
      this.uy[c] = 0;
      this.uz[c] = isSol ? 0 : uz0;
      const base = c * 19;
      for (let i = 0; i < 19; i++) {
        if (isSol) {
          this.f[base + i] = W[i];
        } else {
          const eu = EX[i] * ux0 + EZ[i] * uz0;
          this.f[base + i] = W[i] * (1 + 3 * eu + 4.5 * eu * eu - 1.5 * uu);
        }
      }
    }
  }

  public step(steps = 1, uInlet = this.uInlet, betaRad = this.betaRad): void {
    this.uInlet = Math.max(0.01, Math.min(0.14, uInlet));
    this.betaRad = betaRad;
    const { nx, ny, nz, nCells, f, fNext, solid, rho, ux, uy, uz } = this;
    const uxIn = this.uInlet * Math.cos(betaRad);
    const uzIn = this.uInlet * Math.sin(betaRad);
    const uuIn = uxIn * uxIn + uzIn * uzIn;

    for (let it = 0; it < steps; it++) {
      let dragSum = 0;
      let liftSum = 0;
      let sideSum = 0;

      // 1. Collision with Smagorinsky LES subgrid viscosity
      for (let c = 0; c < nCells; c++) {
        const base = c * 19;
        if (solid[c] === 1) {
          for (let i = 0; i < 19; i++) fNext[base + i] = f[base + i];
          continue;
        }
        let r = 0;
        let vx = 0;
        let vy = 0;
        let vz = 0;
        for (let i = 0; i < 19; i++) {
          const fi = f[base + i];
          r += fi;
          vx += EX[i] * fi;
          vy += EY[i] * fi;
          vz += EZ[i] * fi;
        }
        if (r < 0.1) r = 1.0;
        vx /= r;
        vy /= r;
        vz /= r;
        // Clamp velocity for unconditional numerical stability
        const spd2 = vx * vx + vy * vy + vz * vz;
        if (spd2 > 0.09) {
          const s = 0.3 / Math.sqrt(spd2);
          vx *= s;
          vy *= s;
          vz *= s;
        }
        rho[c] = r;
        ux[c] = vx;
        uy[c] = vy;
        uz[c] = vz;

        const uu = vx * vx + vy * vy + vz * vz;
        let qxx = 0;
        let qxy = 0;
        let qxz = 0;
        let qyy = 0;
        let qyz = 0;
        let qzz = 0;
        for (let i = 0; i < 19; i++) {
          const eu = EX[i] * vx + EY[i] * vy + EZ[i] * vz;
          const feq = r * W[i] * (1 + 3 * eu + 4.5 * eu * eu - 1.5 * uu);
          const fneq = f[base + i] - feq;
          qxx += EX[i] * EX[i] * fneq;
          qxy += EX[i] * EY[i] * fneq;
          qxz += EX[i] * EZ[i] * fneq;
          qyy += EY[i] * EY[i] * fneq;
          qyz += EY[i] * EZ[i] * fneq;
          qzz += EZ[i] * EZ[i] * fneq;
        }
        const qMag = Math.sqrt(
          qxx * qxx + qyy * qyy + qzz * qzz + 2 * (qxy * qxy + qxz * qxz + qyz * qyz),
        );
        const tauEff = 0.5 * (this.tau0 + Math.sqrt(this.tau0 * this.tau0 + (18 * this.csSmag * this.csSmag * qMag) / r));
        const omega = 1 / Math.max(0.54, tauEff);

        for (let i = 0; i < 19; i++) {
          const eu = EX[i] * vx + EY[i] * vy + EZ[i] * vz;
          const feq = r * W[i] * (1 + 3 * eu + 4.5 * eu * eu - 1.5 * uu);
          fNext[base + i] = f[base + i] * (1 - omega) + feq * omega;
        }
      }

      // 2. Streaming + Half-Way Bounce-Back + Momentum Exchange
      for (let x = 0; x < nx; x++) {
        for (let y = 0; y < ny; y++) {
          for (let z = 0; z < nz; z++) {
            const c = (x * ny + y) * nz + z;
            const base = c * 19;
            if (solid[c] === 1) continue;

            for (let i = 0; i < 19; i++) {
              const nx2 = x + EX[i];
              const ny2 = y + EY[i];
              const nz2 = z + EZ[i];
              if (nx2 < 0 || nx2 >= nx || ny2 < 0 || ny2 >= ny || nz2 < 0 || nz2 >= nz) {
                // Bounce-back on domain walls (y/z), outflow handled below
                f[base + OPP[i]] = fNext[base + i];
                continue;
              }
              const c2 = (nx2 * ny + ny2) * nz + nz2;
              if (solid[c2] === 1) {
                const fVal = fNext[base + i];
                f[base + OPP[i]] = fVal;
                dragSum += 2 * EX[i] * fVal;
                liftSum += 2 * EY[i] * fVal;
                sideSum += 2 * EZ[i] * fVal;
              } else {
                f[c2 * 19 + i] = fNext[base + i];
              }
            }
          }
        }
      }

      // 3. Inlet (x=0) equilibrium velocity & Outlet (x=nx-1) zero-gradient
      for (let y = 0; y < ny; y++) {
        for (let z = 0; z < nz; z++) {
          const cIn = (0 * ny + y) * nz + z;
          if (solid[cIn] === 0) {
            const bIn = cIn * 19;
            for (let i = 0; i < 19; i++) {
              const eu = EX[i] * uxIn + EZ[i] * uzIn;
              f[bIn + i] = W[i] * (1 + 3 * eu + 4.5 * eu * eu - 1.5 * uuIn);
            }
          }
          const cOut = ((nx - 1) * ny + y) * nz + z;
          const cPrev = ((nx - 2) * ny + y) * nz + z;
          if (solid[cOut] === 0 && solid[cPrev] === 0) {
            const bOut = cOut * 19;
            const bPrev = cPrev * 19;
            for (let i = 0; i < 19; i++) f[bOut + i] = f[bPrev + i];
          }
        }
      }

      this.lastDragLat = dragSum;
      this.lastLiftLat = liftSum;
      this.lastSideLat = sideSum;
    }
  }

  public getForces(rhoAirKgM3: number, vPhysMs: number, refAreaM2 = 10.5): LbmForceResult {
    let totalMass = 0;
    for (let c = 0; c < this.nCells; c++) {
      if (this.solid[c] === 0) totalMass += this.rho[c];
    }
    const qLat = 0.5 * 1.0 * this.uInlet * this.uInlet * (this.ny * this.nz * 0.12);
    const cw = Math.max(0.08, Math.min(1.6, Math.abs(this.lastDragLat) / Math.max(1e-6, qLat)));
    const ca = Math.max(-0.6, Math.min(0.8, this.lastLiftLat / Math.max(1e-6, qLat)));
    const qPhys = 0.5 * rhoAirKgM3 * vPhysMs * vPhysMs;
    const dragN = cw * qPhys * refAreaM2;
    const liftN = ca * qPhys * refAreaM2;
    const sideN = (this.lastSideLat / Math.max(1e-6, qLat)) * qPhys * refAreaM2;
    return {
      dragN,
      liftN,
      sideN,
      cw,
      ca,
      powerW: dragN * vPhysMs,
      totalMass,
    };
  }

  public sampleProbe(xNorm: number, yNorm: number, zNorm: number, vPhysMs = 83.3): LbmProbeSample {
    const x = Math.max(1, Math.min(this.nx - 2, Math.round(xNorm * (this.nx - 1))));
    const y = Math.max(1, Math.min(this.ny - 2, Math.round(yNorm * (this.ny - 1))));
    const z = Math.max(1, Math.min(this.nz - 2, Math.round(zNorm * (this.nz - 1))));
    const c = (x * this.ny + y) * this.nz + z;
    const r = this.rho[c] || 1;
    const qLat = 0.5 * this.uInlet * this.uInlet;
    const cp = ((r - 1.0) / 3) / Math.max(1e-6, qLat);
    const scaleV = vPhysMs / Math.max(1e-4, this.uInlet);
    const vx = this.ux[c] * scaleV;
    const vy = this.uy[c] * scaleV;
    const vz = this.uz[c] * scaleV;
    const speed = Math.hypot(vx, vy, vz);

    // Central-difference vorticity magnitude
    const cXp = ((x + 1) * this.ny + y) * this.nz + z;
    const cXm = ((x - 1) * this.ny + y) * this.nz + z;
    const cYp = (x * this.ny + (y + 1)) * this.nz + z;
    const cYm = (x * this.ny + (y - 1)) * this.nz + z;
    const cZp = (x * this.ny + y) * this.nz + (z + 1);
    const cZm = (x * this.ny + y) * this.nz + (z - 1);
    const dvzdy = (this.uz[cYp] - this.uz[cYm]) * 0.5 * scaleV;
    const dvydz = (this.uy[cZp] - this.uy[cZm]) * 0.5 * scaleV;
    const dvxdz = (this.ux[cZp] - this.ux[cZm]) * 0.5 * scaleV;
    const dvzdx = (this.uz[cXp] - this.uz[cXm]) * 0.5 * scaleV;
    const dvydx = (this.uy[cXp] - this.uy[cXm]) * 0.5 * scaleV;
    const dvxdy = (this.ux[cYp] - this.ux[cYm]) * 0.5 * scaleV;
    const ox = dvzdy - dvydz;
    const oy = dvxdz - dvzdx;
    const oz = dvydx - dvxdy;
    const omegaMag = Math.hypot(ox, oy, oz);
    const qCriterion = 0.25 * (omegaMag * omegaMag);

    return {
      p: 101325 + cp * 0.5 * 1.225 * vPhysMs * vPhysMs,
      cp: Math.max(-1.5, Math.min(1.2, cp)),
      ux: vx,
      uy: vy,
      uz: vz,
      speed,
      omegaMag,
      qCriterion,
    };
  }

  public sampleVelocity(xNorm: number, yNorm: number, zNorm: number): [number, number, number] {
    const fx = Math.max(0, Math.min(this.nx - 1.001, xNorm * (this.nx - 1)));
    const fy = Math.max(0, Math.min(this.ny - 1.001, yNorm * (this.ny - 1)));
    const fz = Math.max(0, Math.min(this.nz - 1.001, zNorm * (this.nz - 1)));
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const z0 = Math.floor(fz);
    const x1 = Math.min(this.nx - 1, x0 + 1);
    const y1 = Math.min(this.ny - 1, y0 + 1);
    const z1 = Math.min(this.nz - 1, z0 + 1);
    const tx = fx - x0;
    const ty = fy - y0;
    const tz = fz - z0;
    const invU = 1 / Math.max(1e-4, this.uInlet);
    const interp = (arr: Float64Array) => {
      const c000 = arr[(x0 * this.ny + y0) * this.nz + z0];
      const c100 = arr[(x1 * this.ny + y0) * this.nz + z0];
      const c010 = arr[(x0 * this.ny + y1) * this.nz + z0];
      const c110 = arr[(x1 * this.ny + y1) * this.nz + z0];
      const c001 = arr[(x0 * this.ny + y0) * this.nz + z1];
      const c101 = arr[(x1 * this.ny + y0) * this.nz + z1];
      const c011 = arr[(x0 * this.ny + y1) * this.nz + z1];
      const c111 = arr[(x1 * this.ny + y1) * this.nz + z1];
      const c00 = c000 * (1 - tx) + c100 * tx;
      const c10 = c010 * (1 - tx) + c110 * tx;
      const c01 = c001 * (1 - tx) + c101 * tx;
      const c11 = c011 * (1 - tx) + c111 * tx;
      const c0 = c00 * (1 - ty) + c10 * ty;
      const c1 = c01 * (1 - ty) + c11 * ty;
      return (c0 * (1 - tz) + c1 * tz) * invU;
    };
    return [interp(this.ux), interp(this.uy), interp(this.uz)];
  }

  public sampleCpProfileX(trainLenM = 50): Array<[number, number]> {
    const raw: number[] = [];
    const ySample = Math.min(this.ny - 2, Math.max(2, Math.floor(this.ny * 0.52)));
    const zSample = Math.floor(this.nz * 0.5);
    const qLat = Math.max(1e-6, 0.5 * this.uInlet * this.uInlet);
    for (let x = 0; x < this.nx; x++) {
      const c = (x * this.ny + ySample) * this.nz + zSample;
      raw.push(Math.max(-0.65, Math.min(1.0, ((this.rho[c] - 1.0) / 3) / qLat)));
    }
    // 3-pass smoothing filter to eliminate voxel stair-stepping
    let cur = raw;
    for (let pass = 0; pass < 3; pass++) {
      const next = cur.slice();
      for (let i = 1; i < cur.length - 1; i++) {
        next[i] = 0.25 * cur[i - 1] + 0.5 * cur[i] + 0.25 * cur[i + 1];
      }
      cur = next;
    }
    return cur.map((cp, x) => [(x / (this.nx - 1)) * trainLenM, cp]);
  }

  public sampleChannelVelocityProfileY(): number[] {
    const xMid = Math.floor(this.nx * 0.65);
    const zMid = Math.floor(this.nz * 0.5);
    const prof: number[] = [];
    for (let y = 0; y < this.ny; y++) {
      const c = (xMid * this.ny + y) * this.nz + zMid;
      prof.push(this.ux[c]);
    }
    return prof;
  }
}
