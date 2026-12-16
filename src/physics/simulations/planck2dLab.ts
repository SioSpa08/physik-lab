import { BoxShape, EdgeShape, Vec2, World } from 'planck';
import { CONST } from '../constants';

export interface PlanckBuoyancyState {
  xM: number;
  yM: number;
  angleRad: number;
  vx: number;
  vy: number;
  omega: number;
  submergedFrac: number;
  buoyancyOffsetX: number;
  splashEnergy: number;
  onFloor: boolean;
}

export interface PlanckBuoyancySim {
  reset(mode: 'block' | 'submarine', bodyDensity: number, fluidDensity: number): void;
  step(dt: number, mode: 'block' | 'submarine', bodyDensity: number, fluidDensity: number): PlanckBuoyancyState;
  dragTo(normX: number, normY: number, isDown: boolean): void;
  getState(): PlanckBuoyancyState;
}

const TANK_HALF_W = 4.2;
const TANK_FLOOR_Y = -3.2;
const TANK_CEIL_Y = 2.4;

/**
 * Pure SI-unit Box2D (planck) 2D rigid-body buoyancy & metacentric stability solver.
 * 100% DOM- and Three.js-free: computes exact strip-integrated Archimedes forces
 * applied at the live submerged center of buoyancy, producing realistic bobbing,
 * tilting, restoring torques, hydrodynamic drag, and tank-floor collisions.
 */
export function createPlanckBuoyancySim(): PlanckBuoyancySim {
  let world = new World(Vec2(0, -CONST.g));
  let activeMode: 'block' | 'submarine' = 'block';
  let halfW = 0.6;
  let halfH = 0.5;
  let lastBodyDensity = 700;
  let submergedFrac = 0.7;
  let buoyancyOffsetX = 0;
  let splashEnergy = 0;
  let prevSubmerged = 0.7;
  let body = world.createDynamicBody({
    position: Vec2(0, 0.25),
    angle: 0.08,
    linearDamping: 0.15,
    angularDamping: 0.35,
  });

  const buildWorld = (mode: 'block' | 'submarine', bodyDensity: number, fluidDensity: number) => {
    activeMode = mode;
    halfW = mode === 'submarine' ? 1.15 : 0.6;
    halfH = mode === 'submarine' ? 0.36 : 0.5;
    lastBodyDensity = bodyDensity;

    world = new World(Vec2(0, -CONST.g));
    const tank = world.createBody({ type: 'static', position: Vec2(0, 0) });
    tank.createFixture(EdgeShape(Vec2(-TANK_HALF_W, TANK_FLOOR_Y), Vec2(TANK_HALF_W, TANK_FLOOR_Y)), {
      friction: 0.45,
      restitution: 0.18,
    });
    tank.createFixture(EdgeShape(Vec2(-TANK_HALF_W, TANK_FLOOR_Y), Vec2(-TANK_HALF_W, TANK_CEIL_Y)), {
      friction: 0.2,
      restitution: 0.25,
    });
    tank.createFixture(EdgeShape(Vec2(TANK_HALF_W, TANK_FLOOR_Y), Vec2(TANK_HALF_W, TANK_CEIL_Y)), {
      friction: 0.2,
      restitution: 0.25,
    });
    tank.createFixture(EdgeShape(Vec2(-TANK_HALF_W, TANK_CEIL_Y), Vec2(TANK_HALF_W, TANK_CEIL_Y)), {
      friction: 0.1,
      restitution: 0.1,
    });

    const eqSub = Math.max(0, Math.min(1, bodyDensity / Math.max(100, fluidDensity)));
    const startY = mode === 'submarine' ? -0.95 : 0.38 - eqSub * halfH * 1.1;
    body = world.createDynamicBody({
      position: Vec2(0, startY),
      angle: mode === 'submarine' ? 0.03 : 0.12,
      linearDamping: 0.12,
      angularDamping: 0.4,
    });
    // Mass scale: 1 Box2D mass unit = 1000 kg (tonnes) so forces stay in kN with exact SI acceleration
    body.createFixture(BoxShape(halfW, halfH), {
      density: Math.max(0.15, bodyDensity / 1000),
      friction: 0.4,
      restitution: 0.15,
    });
    submergedFrac = eqSub;
    prevSubmerged = eqSub;
    buoyancyOffsetX = 0;
    splashEnergy = mode === 'block' ? 0.35 : 0.12;
  };

  buildWorld('block', 700, 1000);

  const syncDensity = (bodyDensity: number) => {
    if (Math.abs(bodyDensity - lastBodyDensity) < 1) return;
    lastBodyDensity = bodyDensity;
    const fixture = body.getFixtureList();
    if (fixture) {
      fixture.setDensity(Math.max(0.15, bodyDensity / 1000));
      body.resetMassData();
    }
  };

  const applyHydrodynamics = (fluidDensity: number, dt: number) => {
    const rhoFluidScaled = fluidDensity / 1000;
    const strips = 10;
    const stripW = (2 * halfW) / strips;
    const totalArea = 4 * halfW * halfH;
    let subAreaSum = 0;
    let buoyXNum = 0;

    for (let i = 0; i < strips; i++) {
      const lx = -halfW + (i + 0.5) * stripW;
      const pBot = body.getWorldPoint(Vec2(lx, -halfH));
      const pTop = body.getWorldPoint(Vec2(lx, halfH));
      const low = pBot.y <= pTop.y ? pBot : pTop;
      const high = pBot.y <= pTop.y ? pTop : pBot;

      if (low.y >= 0) continue;
      const span = Math.max(1e-4, high.y - low.y);
      const frac = high.y <= 0 ? 1 : Math.min(1, -low.y / span);
      const dA = stripW * (2 * halfH) * frac;
      subAreaSum += dA;

      const tMid = frac * 0.5;
      const cx = low.x + (high.x - low.x) * tMid;
      const cy = low.y + (high.y - low.y) * tMid;
      const applyPt = Vec2(cx, cy);
      buoyXNum += cx * dA;

      // Exact upward Archimedes force at this strip's submerged centroid
      const fBuoy = rhoFluidScaled * dA * CONST.g;
      body.applyForce(Vec2(0, fBuoy), applyPt, true);

      // Hydrodynamic drag opposing local velocity of submerged strip
      const vPt = body.getLinearVelocityFromWorldPoint(applyPt);
      const speed = Math.hypot(vPt.x, vPt.y);
      const dragCoeff = (activeMode === 'submarine' ? 2.4 : 1.85) * rhoFluidScaled * dA;
      const dragFactor = dragCoeff * (0.65 + 0.55 * speed);
      body.applyForce(Vec2(-vPt.x * dragFactor, -vPt.y * dragFactor), applyPt, true);
    }

    const fracNow = Math.max(0, Math.min(1, subAreaSum / Math.max(1e-4, totalArea)));
    const deltaSub = Math.abs(fracNow - prevSubmerged);
    if (deltaSub > 0.002 && Math.abs(body.getLinearVelocity().y) > 0.15) {
      splashEnergy = Math.min(1.5, splashEnergy + deltaSub * Math.abs(body.getLinearVelocity().y) * 1.9);
    }
    splashEnergy *= Math.exp(-1.7 * dt);
    prevSubmerged = fracNow;
    submergedFrac = fracNow;
    buoyancyOffsetX = subAreaSum > 1e-4 ? buoyXNum / subAreaSum - body.getPosition().x : 0;

    // Gentle metacentric righting keel torque + rotational water damping
    const ang = body.getAngle();
    const omega = body.getAngularVelocity();
    if (fracNow > 0.05) {
      const keelK = activeMode === 'submarine' ? 6.5 : 1.6;
      body.applyTorque((-keelK * Math.sin(ang) - (activeMode === 'submarine' ? 2.8 : 1.2) * omega) * fracNow, true);
    }
  };

  const readState = (): PlanckBuoyancyState => {
    const p = body.getPosition();
    const v = body.getLinearVelocity();
    return {
      xM: p.x,
      yM: p.y,
      angleRad: body.getAngle(),
      vx: v.x,
      vy: v.y,
      omega: body.getAngularVelocity(),
      submergedFrac,
      buoyancyOffsetX,
      splashEnergy,
      onFloor: p.y - halfH <= TANK_FLOOR_Y + 0.06,
    };
  };

  return {
    reset(mode, bodyDensity, fluidDensity) {
      buildWorld(mode, bodyDensity, fluidDensity);
    },
    step(dt, mode, bodyDensity, fluidDensity) {
      if (mode !== activeMode) {
        buildWorld(mode, bodyDensity, fluidDensity);
      } else {
        syncDensity(bodyDensity);
      }
      const clampedDt = Math.min(0.04, Math.max(0.001, dt));
      const substeps = 2;
      const h = clampedDt / substeps;
      for (let s = 0; s < substeps; s++) {
        applyHydrodynamics(fluidDensity, h);
        world.step(h, 6, 3);
      }
      return readState();
    },
    dragTo(normX, normY, isDown) {
      // Map normalized canvas coords [0..1] to tank meters
      const targetX = Math.max(-TANK_HALF_W + halfW + 0.2, Math.min(TANK_HALF_W - halfW - 0.2, (normX - 0.46) * 8.4));
      // Water surface in renderer sits around normY ≈ 0.34; floor near 0.90
      const targetY = Math.max(TANK_FLOOR_Y + halfH + 0.08, Math.min(TANK_CEIL_Y - halfH - 0.1, (0.34 - normY) * 5.8));
      const cur = body.getPosition();
      const dx = targetX - cur.x;
      const dy = targetY - cur.y;
      if (isDown) {
        body.setPosition(Vec2(targetX, targetY));
        body.setLinearVelocity(Vec2(dx * 2.5, dy * 2.5));
        body.setAngularVelocity(dx * 0.6);
        body.setAwake(true);
      } else {
        body.setLinearVelocity(Vec2(Math.max(-6, Math.min(6, dx * 7.5)), Math.max(-6, Math.min(6, dy * 7.5))));
        body.setAngularVelocity(Math.max(-3.5, Math.min(3.5, dx * 1.1)));
        body.setAwake(true);
      }
      splashEnergy = Math.min(1.4, splashEnergy + 0.22);
    },
    getState: readState,
  };
}
