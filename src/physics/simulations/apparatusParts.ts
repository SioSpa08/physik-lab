import type { Annotation3D, SceneBody3D, Vec3, Vector3D } from './types';

/**
 * Pure-data precision laboratory sub-assembly builders (ZERO Three.js imports).
 * Every dimension is derived mathematically so parts sit flush on y = 0 with zero clipping.
 */

/** Precision laboratory stand resting flush on bench surface y = 0 up to exact `topY`. */
export function buildLabStand(
  id: string,
  x: number,
  z: number,
  topY: number,
  footRadius = 0.34
): SceneBody3D[] {
  const footH = 0.06;
  const collarH = 0.08;
  const rodH = Math.max(0.08, topY - footH - collarH);
  return [
    {
      id: `${id}-pad`,
      kind: 'cylinder',
      position: [x, footH * 0.5, z],
      scale: [footRadius, footH, footRadius],
      material: 'bakeliteDark',
      layer: 'apparatus',
    },
    {
      id: `${id}-collar`,
      kind: 'cylinder',
      position: [x, footH + collarH * 0.5, z],
      scale: [footRadius * 0.34, collarH, footRadius * 0.34],
      material: 'brass',
      layer: 'apparatus',
    },
    {
      id: `${id}-rod`,
      kind: 'cylinder',
      position: [x, footH + collarH + rodH * 0.5, z],
      scale: [0.045, rodH, 0.045],
      material: 'enamelSilver',
      layer: 'apparatus',
    },
  ];
}

export interface ElectronGunOptions {
  idPrefix: string;
  /** Center X of the glowing tungsten cathode filament */
  cathodeX: number;
  /** Centerline Y of the beam axis */
  axisY: number;
  /** Centerline Z of the beam axis */
  axisZ?: number;
  /** Heater voltage U_H in V (0..10 V): controls incandescent filament brightness & thermionic electron cloud */
  heaterV: number;
  /** Optional acceleration voltage U_B for longitudinal field annotation */
  uAccel?: number;
  /** Simulation time for live thermal electron agitation around filament */
  time: number;
  /** Scale multiplier (1.0 for Elektronenablenkröhre, 0.72 for compact Fadenstrahl/Franck-Hertz gun) */
  scale?: number;
}

/**
 * Full articulated Electron Gun (Elektronenkanone) along +X axis:
 * 1. Bakelite octal socket with brass contact pins & glass pinch seal
 * 2. Ceramic insulator stem & dual insulated brass heater support posts
 * 3. Multi-turn helical glowing tungsten filament (Wolfram-Heizwendel -> Glühelektrischer Effekt)
 * 4. Oxide cathode collar & dynamic thermionic space-charge electron cloud boiling off the filament
 * 5. Auto-fading cutaway Wehnelt focusing cylinder with aperture bore
 * 6. Pre-focus ring + perforated accelerating Anode (Lochblende + cylinder sleeve)
 * 7. Longitudinal acceleration field vectors (E_Längs) & force vector (F_el)
 */
export function buildElectronGun(opts: ElectronGunOptions): {
  bodies: SceneBody3D[];
  vectors: Vector3D[];
  annotations: Annotation3D[];
  anodeExitX: number;
} {
  const s = opts.scale ?? 1.0;
  const cx = opts.cathodeX;
  const cy = opts.axisY;
  const cz = opts.axisZ ?? 0;
  const hot = opts.heaterV >= 3.5;
  const warm = opts.heaterV >= 1.5 && !hot;
  const filamentMat = hot ? 'tungstenHot' : warm ? 'tungstenWarm' : 'darkSteel';
  const bodies: SceneBody3D[] = [];
  const vectors: Vector3D[] = [];

  const cathodeFocus: Vec3 = [cx + 0.05 * s, cy, cz];

  // 1. Bakelite octal rear socket + brass contact pins
  bodies.push(
    {
      id: `${opts.idPrefix}-octal-base`,
      kind: 'cylinder',
      position: [cx - 0.88 * s, cy, cz],
      rotation: [0, 0, Math.PI / 2],
      scale: [0.46 * s, 0.28 * s, 0.46 * s],
      material: 'bakeliteDark',
      layer: 'apparatus',
    },
    {
      id: `${opts.idPrefix}-ceramic-base`,
      kind: 'cylinder',
      position: [cx - 0.56 * s, cy, cz],
      rotation: [0, 0, Math.PI / 2],
      scale: [0.34 * s, 0.26 * s, 0.34 * s],
      material: 'ceramicWhite',
      layer: 'apparatus',
    }
  );

  for (let p = 0; p < 6; p++) {
    const ang = (p / 6) * Math.PI * 2;
    bodies.push({
      id: `${opts.idPrefix}-pin-${p}`,
      kind: 'cylinder',
      position: [cx - 1.12 * s, cy + Math.sin(ang) * 0.24 * s, cz + Math.cos(ang) * 0.24 * s],
      rotation: [0, 0, Math.PI / 2],
      scale: [0.024 * s, 0.22 * s, 0.024 * s],
      material: 'brass',
      layer: 'apparatus',
    });
  }

  // 2. Dual brass heater support leads + ceramic spacer + glowing helical tungsten filament
  bodies.push(
    {
      id: `${opts.idPrefix}-lead-top`,
      kind: 'cylinder',
      position: [cx - 0.26 * s, cy + 0.1 * s, cz],
      rotation: [0, 0, Math.PI / 2],
      scale: [0.022 * s, 0.44 * s, 0.022 * s],
      material: 'brass',
      layer: 'apparatus',
    },
    {
      id: `${opts.idPrefix}-lead-bot`,
      kind: 'cylinder',
      position: [cx - 0.26 * s, cy - 0.1 * s, cz],
      rotation: [0, 0, Math.PI / 2],
      scale: [0.022 * s, 0.44 * s, 0.022 * s],
      material: 'brass',
      layer: 'apparatus',
    },
    {
      id: `${opts.idPrefix}-cathode-collar`,
      kind: 'hollowCylinder',
      position: [cx - 0.17 * s, cy, cz],
      rotation: [0, 0, Math.PI / 2],
      scale: [0.18 * s, 0.1 * s, 0.18 * s],
      material: 'enamelSilver',
      geo: { innerRadius: 0.72 },
      layer: 'apparatus',
    },
    // Multi-turn incandescent tungsten cathode filament (Glühwendel)
    {
      id: `${opts.idPrefix}-filament-helix`,
      kind: 'helix',
      position: [cx, cy, cz],
      rotation: [0, 0, Math.PI / 2],
      scale: [0.13 * s, 0.34 * s, 0.13 * s],
      material: filamentMat,
      geo: { turns: 9, tubeRadius: 0.085 },
      layer: 'apparatus',
    }
  );

  // 3. Live thermionic electron cloud around heated cathode (Glühelektrischer Effekt, toggleable via Micro layer!)
  if (opts.heaterV >= 2.0) {
    const emissionFactor = Math.min(1, (opts.heaterV - 2.0) / 5.5);
    const cloudCount = Math.min(20, Math.max(6, Math.round(6 + emissionFactor * 14)));
    for (let i = 0; i < cloudCount; i++) {
      const cycle = (opts.time * (0.9 + (i % 5) * 0.22) + i * 0.37) % 1;
      const ang = opts.time * (1.8 + (i % 3) * 0.6) + i * 2.13;
      // Electrons boil off radially from the helix, then converge smoothly toward Wehnelt aperture
      const driftX = (cycle < 0.5 ? -0.1 + cycle * 0.56 : 0.18 + (cycle - 0.5) * 1.15) * s;
      const radialEnv = cycle < 0.5 ? 0.11 + 0.14 * Math.sin(cycle * Math.PI) : 0.12 * (1 - (cycle - 0.5) * 1.6);
      const rad = Math.max(0.02, radialEnv) * s;
      const ex = cx + driftX;
      const ey = cy + Math.sin(ang) * rad;
      const ez = cz + Math.cos(ang * 1.15) * rad * 0.85;
      bodies.push({
        id: `${opts.idPrefix}-therm-e-${i}`,
        kind: 'sphere',
        position: [ex, ey, ez],
        scale: [0.024 * s, 0.024 * s, 0.024 * s],
        material: 'glow:electron',
        castShadow: false,
        layer: 'micro',
      });
    }
  }

  // 4. Auto-fading Wehnelt focusing cylinder surrounding filament
  // Becomes smoothly semi-transparent when user zooms into the Glühkathode!
  const wehneltX = cx + 0.14 * s;
  bodies.push(
    {
      id: `${opts.idPrefix}-wehnelt-shell`,
      kind: 'hollowCylinder',
      position: [wehneltX, cy, cz],
      rotation: [0, 0, Math.PI / 2],
      scale: [0.35 * s, 0.64 * s, 0.35 * s],
      material: 'darkSteel',
      geo: { innerRadius: 0.86, cutaway: true },
      layer: 'housing',
      autoFade: {
        focusPoint: cathodeFocus,
        nearDist: 1.4,
        farDist: 3.4,
        minOpacity: 0.16,
      },
    },
    {
      id: `${opts.idPrefix}-wehnelt-cap`,
      kind: 'apertureDisk',
      position: [wehneltX + 0.32 * s, cy, cz],
      rotation: [0, 0, Math.PI / 2],
      scale: [0.35 * s, 0.05 * s, 0.35 * s],
      material: 'darkSteel',
      geo: { innerRadius: 0.34 },
      layer: 'housing',
      autoFade: {
        focusPoint: cathodeFocus,
        nearDist: 1.4,
        farDist: 3.2,
        minOpacity: 0.22,
      },
    }
  );

  // 5. Two-stage accelerating Anode (Pre-focus ring + Perforated Anode aperture disk + sleeve)
  const preFocusX = cx + 0.72 * s;
  const anodeX = cx + 1.02 * s;
  bodies.push(
    {
      id: `${opts.idPrefix}-prefocus-ring`,
      kind: 'apertureDisk',
      position: [preFocusX, cy, cz],
      rotation: [0, 0, Math.PI / 2],
      scale: [0.32 * s, 0.04 * s, 0.32 * s],
      material: 'brass',
      geo: { innerRadius: 0.42 },
      layer: 'apparatus',
    },
    {
      id: `${opts.idPrefix}-anode-disk`,
      kind: 'apertureDisk',
      position: [anodeX, cy, cz],
      rotation: [0, 0, Math.PI / 2],
      scale: [0.39 * s, 0.075 * s, 0.39 * s],
      material: 'brushedAlu',
      geo: { innerRadius: 0.24 },
      layer: 'apparatus',
    },
    {
      id: `${opts.idPrefix}-anode-sleeve`,
      kind: 'hollowCylinder',
      position: [anodeX + 0.21 * s, cy, cz],
      rotation: [0, 0, Math.PI / 2],
      scale: [0.22 * s, 0.36 * s, 0.22 * s],
      material: 'brushedAlu',
      geo: { innerRadius: 0.78 },
      layer: 'apparatus',
    },
    // Insulated glass support rails connecting electrodes inside neck
    {
      id: `${opts.idPrefix}-rail-top`,
      kind: 'cylinder',
      position: [cx + 0.42 * s, cy + 0.41 * s, cz],
      rotation: [0, 0, Math.PI / 2],
      scale: [0.022 * s, 1.42 * s, 0.022 * s],
      material: 'ceramicWhite',
      layer: 'apparatus',
    },
    {
      id: `${opts.idPrefix}-rail-bot`,
      kind: 'cylinder',
      position: [cx + 0.42 * s, cy - 0.41 * s, cz],
      rotation: [0, 0, Math.PI / 2],
      scale: [0.022 * s, 1.42 * s, 0.022 * s],
      material: 'ceramicWhite',
      layer: 'apparatus',
    },
    // Laboratory 4mm banana jacks at base below gun (Blue = Kathode -, Red = Anode +)
    {
      id: `${opts.idPrefix}-jack-k`,
      kind: 'cylinder',
      position: [cx - 0.15 * s, 0.12, cz + 0.52 * s],
      scale: [0.06, 0.14, 0.06],
      material: 'enamelBlue',
      layer: 'apparatus',
    },
    {
      id: `${opts.idPrefix}-jack-a`,
      kind: 'cylinder',
      position: [anodeX, 0.12, cz + 0.52 * s],
      scale: [0.06, 0.14, 0.06],
      material: 'enamelRed',
      layer: 'apparatus',
    }
  );

  // 6. Longitudinal accelerating E-field (points Anode + -> Cathode -) & F_el on electron (+X)
  if ((opts.uAccel ?? 1000) > 10) {
    vectors.push(
      {
        id: `${opts.idPrefix}-elong-top`,
        origin: [anodeX - 0.08 * s, cy + 0.24 * s, cz],
        dir: [-1, 0, 0],
        length: 0.48 * s,
        accent: 'electric',
        label: '\\vec{E}_{\\text{Längs}}',
        layer: 'fieldVectors',
        detailOnly: true,
        thickness: 0.78,
        formula: 'E_{\\text{Längs}} \\approx \\frac{U_{\\text{B}}}{d_{\\text{KA}}}',
        description: 'Elektrisches Längsfeld zwischen positiver Anode und negativer Glühkathode (zeigt von + nach −).',
      },
      {
        id: `${opts.idPrefix}-fel-long`,
        origin: [wehneltX + 0.34 * s, cy - 0.18 * s, cz],
        dir: [1, 0, 0],
        length: 0.48 * s,
        accent: 'forceEl',
        label: '\\vec{F}_{\\text{el,Längs}}',
        layer: 'forceVectors',
        detailOnly: true,
        formula: 'W_{\\text{el}} = e \\cdot U_{\\text{B}} = \\frac{1}{2} m_{\\text{e}} v_0^2',
        description: 'Beschleunigende Kraft auf die negativ geladenen Elektronen entgegen dem Längsfeld Richtung Anode.',
      }
    );
  }

  const annotations: Annotation3D[] = [
    {
      id: `${opts.idPrefix}-ann-cathode`,
      position: [cx - 0.1 * s, cy - 0.52 * s, cz],
      title: 'Glühkathode (Wolfram-Heizwendel)',
      detail: `Glühelektrischer Effekt ($U_{\\text{H}} = ${opts.heaterV.toFixed(1).replace('.', ',')}\\,\\text{V}$): Freie Leitungselektronen überwinden die Austrittsarbeit und bilden eine Raumladungswolke um den glühenden Draht.`,
      focusPresetId: 'gun',
    },
    {
      id: `${opts.idPrefix}-ann-wehnelt`,
      position: [wehneltX + 0.15 * s, cy + 0.44 * s, cz],
      title: 'Wehnelt-Zylinder',
      detail: 'Negativ geladener Steuerzylinder bündelt die thermische Elektronenwolke zu einem feinen Strahl (Zoom blendet Mantel automatisch transparent aus).',
      focusPresetId: 'gun',
    },
    {
      id: `${opts.idPrefix}-ann-anode`,
      position: [anodeX - 0.1 * s, cy + 0.78 * s, cz],
      title: 'Lochblenden-Anode ($+U_{\\text{B}}$)',
      detail: 'Beschleunigt Elektronen im Längsfeld auf $v_0 = \\sqrt{\\frac{2 \\cdot e \\cdot U_{\\text{B}}}{m_{\\text{e}}}}$; der gebündelte Strahl tritt zentral durch die Bohrung aus.',
      focusPresetId: 'gun',
    },
  ];

  return {
    bodies,
    vectors,
    annotations,
    anodeExitX: anodeX + 0.39 * s,
  };
}

/** Precision banana-plug voltage terminal box sitting flush on bench y = 0. */
export function buildPowerBase(id: string, x: number, z: number, width = 1.1, depth = 0.85): SceneBody3D[] {
  return [
    {
      id: `${id}-base`,
      kind: 'box',
      position: [x, 0.07, z],
      scale: [width, 0.14, depth],
      material: 'bakeliteDark',
      layer: 'apparatus',
    },
    {
      id: `${id}-jpos`,
      kind: 'cylinder',
      position: [x + width * 0.26, 0.17, z + depth * 0.28],
      scale: [0.055, 0.09, 0.055],
      material: 'enamelRed',
      layer: 'apparatus',
    },
    {
      id: `${id}-jneg`,
      kind: 'cylinder',
      position: [x - width * 0.26, 0.17, z + depth * 0.28],
      scale: [0.055, 0.09, 0.055],
      material: 'enamelBlue',
      layer: 'apparatus',
    },
  ];
}

/** Precision 4 mm laboratory banana socket post (ceramic collar + brass nut + colored cap). */
export function buildBananaPost(
  id: string,
  x: number,
  yBase: number,
  z: number,
  polarity: 'pos' | 'neg' | 'neutral' = 'neutral'
): SceneBody3D[] {
  const capMat = polarity === 'pos' ? 'enamelRed' : polarity === 'neg' ? 'enamelBlue' : 'brass';
  return [
    {
      id: `${id}-iso`,
      kind: 'cylinder',
      position: [x, yBase + 0.04, z],
      scale: [0.068, 0.08, 0.068],
      material: 'ceramicWhite',
      layer: 'apparatus',
    },
    {
      id: `${id}-brass`,
      kind: 'cylinder',
      position: [x, yBase + 0.11, z],
      scale: [0.045, 0.07, 0.045],
      material: 'brass',
      layer: 'apparatus',
    },
    {
      id: `${id}-cap`,
      kind: 'cylinder',
      position: [x, yBase + 0.17, z],
      scale: [0.056, 0.06, 0.056],
      material: capMat,
      layer: 'apparatus',
    },
  ];
}

/**
 * Animated microscopic charge-carrier spheres drifting continuously along a 3D polyline.
 * Pass `phase` accumulated from live current integral ∫ I(t) dt so flow speeds up, slows down, and reverses cleanly!
 */
export function buildWireLoopCarriers(
  idPrefix: string,
  waypoints: Vec3[],
  count: number,
  phase: number,
  material: SceneBody3D['material'] = 'glow:electron',
  radius = 0.045
): SceneBody3D[] {
  if (waypoints.length < 2 || count <= 0) return [];
  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    segLens.push(len);
    totalLen += len;
  }
  if (totalLen < 1e-4) return [];

  const bodies: SceneBody3D[] = [];
  for (let k = 0; k < count; k++) {
    const uRaw = (phase + k / count) % 1;
    const u = uRaw < 0 ? uRaw + 1 : uRaw;
    let dist = u * totalLen;
    let segIdx = 0;
    while (segIdx < segLens.length - 1 && dist > segLens[segIdx]) {
      dist -= segLens[segIdx];
      segIdx++;
    }
    const segL = Math.max(1e-5, segLens[segIdx]);
    const frac = dist / segL;
    const a = waypoints[segIdx];
    const b = waypoints[segIdx + 1];
    bodies.push({
      id: `${idPrefix}-q-${k}`,
      kind: 'sphere',
      position: [
        a[0] + (b[0] - a[0]) * frac,
        a[1] + (b[1] - a[1]) * frac,
        a[2] + (b[2] - a[2]) * frac,
      ],
      scale: [radius, radius, radius],
      material,
      layer: 'micro',
    });
  }
  return bodies;
}

export function clampClearanceY(y: number, halfHeight: number): number {
  return Math.max(halfHeight, y);
}

export function linePointsAlong(start: Vec3, end: Vec3, segments = 12): Vec3[] {
  const pts: Vec3[] = [];
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    pts.push([
      start[0] + (end[0] - start[0]) * u,
      start[1] + (end[1] - start[1]) * u,
      start[2] + (end[2] - start[2]) * u,
    ]);
  }
  return pts;
}
