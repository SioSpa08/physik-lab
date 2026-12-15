import { CONST } from '../constants';
import { stepCircuitMNA, type CircuitElement } from '../circuits/mnaSolver';
import type {
  ExperimentRuntime,
  ExperimentSnapshot,
  ParamValues,
  SceneBody3D,
  Trail3D,
  Vec3,
  Vector3D,
} from '../simulations/types';

export type SandboxBenchMode = 'circuit' | 'optics' | 'mechanics';
export type CircuitTopology = 'custom' | 'rlc' | 'seriesR' | 'parallelR';
export type BreadboardPartKind = 'wire' | 'resistor' | 'capacitor' | 'inductor' | 'lamp' | 'open';
export type OpticElementKind = 'grating' | 'double' | 'single' | 'none';

export interface BreadboardSlotSpec {
  id: 'A' | 'B' | 'C' | 'D';
  kind: BreadboardPartKind;
  /** Numeric value in component's natural unit: R/lamp in Ohm, C in mF, L in H */
  value: number;
}

export interface SandboxState {
  benchMode: SandboxBenchMode;
  circuitTopology: CircuitTopology;
  circuitPreset: string;
  voltageV: number;
  resistanceOhm: number;
  resistance2Ohm: number;
  capacitanceMf: number;
  inductanceH: number;
  switchClosed: boolean;
  includeCapacitor: boolean;
  includeInductor: boolean;
  includeMillikan: boolean;
  includeHallProbe: boolean;
  bFieldMt: number;
  /** Free modular 3D/2D breadboard slots: A (top), B (right), C (bottom load) + D (parallel across C) */
  slots: [BreadboardSlotSpec, BreadboardSlotSpec, BreadboardSlotSpec];
  parallelSlot: BreadboardSlotSpec;
  // Optics bench
  laserNm: number;
  opticElement: OpticElementKind;
  opticSlitUm: number;
  polAngleDeg: number;
  hasPolFilter: boolean;
  hasAperture: boolean;
  screenDistM: number;
  // Mechanics bench
  hasRamp: boolean;
  hasSpring: boolean;
  rampDeg: number;
  springD: number;
  cartMass: number;
  frictionMu: number;
  gate1X: number;
  gate2X: number;
}

export const DEFAULT_SLOTS: [BreadboardSlotSpec, BreadboardSlotSpec, BreadboardSlotSpec] = [
  { id: 'A', kind: 'resistor', value: 47 },
  { id: 'B', kind: 'inductor', value: 1.5 },
  { id: 'C', kind: 'capacitor', value: 10 },
];

export const DEFAULT_PARALLEL_SLOT: BreadboardSlotSpec = {
  id: 'D',
  kind: 'lamp',
  value: 120,
};

export const DEFAULT_SANDBOX_STATE: SandboxState = {
  benchMode: 'circuit',
  circuitTopology: 'rlc',
  circuitPreset: 'rlc-millikan',
  voltageV: 12,
  resistanceOhm: 45,
  resistance2Ohm: 68,
  capacitanceMf: 10,
  inductanceH: 1.5,
  switchClosed: true,
  includeCapacitor: true,
  includeInductor: true,
  includeMillikan: true,
  includeHallProbe: true,
  bFieldMt: 240,
  slots: DEFAULT_SLOTS.map((x) => ({ ...x })) as [BreadboardSlotSpec, BreadboardSlotSpec, BreadboardSlotSpec],
  parallelSlot: { ...DEFAULT_PARALLEL_SLOT },
  laserNm: 532,
  opticElement: 'grating',
  opticSlitUm: 10,
  polAngleDeg: 25,
  hasPolFilter: true,
  hasAperture: true,
  screenDistM: 1.4,
  hasRamp: true,
  hasSpring: true,
  rampDeg: 20,
  springD: 14,
  cartMass: 1.2,
  frictionMu: 0.03,
  gate1X: 0.2,
  gate2X: 1.4,
};

export function defaultValueForPart(kind: BreadboardPartKind): number {
  if (kind === 'resistor') return 68;
  if (kind === 'lamp') return 90;
  if (kind === 'capacitor') return 10;
  if (kind === 'inductor') return 1.5;
  return 0;
}

export function formatSlotValue(slot: BreadboardSlotSpec): string {
  if (slot.kind === 'resistor') return `${Math.round(slot.value)} Ω`;
  if (slot.kind === 'lamp') return `${Math.round(slot.value)} Ω`;
  if (slot.kind === 'capacitor') return `${slot.value.toFixed(0)} mF`;
  if (slot.kind === 'inductor') return `${slot.value.toFixed(1)} H`;
  if (slot.kind === 'wire') return 'Brücke';
  return 'Offen';
}

export const SANDBOX_PRESETS: Array<{
  id: string;
  label: string;
  category: string;
  patch: Partial<SandboxState>;
}> = [
  {
    id: 'custom-lab',
    label: 'Freies Steckbrett ($R$ + $L$ + $C$ ∥ Lampe)',
    category: 'Eigenbau',
    patch: {
      benchMode: 'circuit',
      circuitTopology: 'custom',
      voltageV: 12,
      switchClosed: true,
      includeMillikan: true,
      includeHallProbe: true,
      slots: [
        { id: 'A', kind: 'resistor', value: 47 },
        { id: 'B', kind: 'inductor', value: 1.4 },
        { id: 'C', kind: 'capacitor', value: 10 },
      ],
      parallelSlot: { id: 'D', kind: 'lamp', value: 120 },
    },
  },
  {
    id: 'r-series',
    label: 'Reihenschaltung ($R_1 + R_2$)',
    category: 'Grundschaltung',
    patch: {
      benchMode: 'circuit',
      circuitTopology: 'seriesR',
      voltageV: 12,
      resistanceOhm: 47,
      resistance2Ohm: 68,
      includeCapacitor: false,
      includeInductor: false,
      includeMillikan: false,
      includeHallProbe: false,
      switchClosed: true,
    },
  },
  {
    id: 'r-parallel',
    label: 'Parallelschaltung ($R_1 \\parallel R_2$)',
    category: 'Grundschaltung',
    patch: {
      benchMode: 'circuit',
      circuitTopology: 'parallelR',
      voltageV: 12,
      resistanceOhm: 60,
      resistance2Ohm: 120,
      includeCapacitor: false,
      includeInductor: false,
      includeMillikan: false,
      includeHallProbe: false,
      switchClosed: true,
    },
  },
  {
    id: 'rc-millikan',
    label: 'RC-Auf-/Entladung + Millikan-Kammer',
    category: 'Kombination',
    patch: {
      benchMode: 'circuit',
      circuitTopology: 'rlc',
      voltageV: 15,
      resistanceOhm: 100,
      capacitanceMf: 12,
      includeCapacitor: true,
      includeInductor: false,
      includeMillikan: true,
      includeHallProbe: false,
      switchClosed: true,
    },
  },
  {
    id: 'rlc-millikan',
    label: 'RLC-Schwingkreis + Millikan + Hall-Sonde',
    category: 'Kombination',
    patch: {
      benchMode: 'circuit',
      circuitTopology: 'rlc',
      voltageV: 12,
      resistanceOhm: 35,
      capacitanceMf: 10,
      inductanceH: 1.5,
      includeCapacitor: true,
      includeInductor: true,
      includeMillikan: true,
      includeHallProbe: true,
      bFieldMt: 240,
      switchClosed: true,
    },
  },
  {
    id: 'rl-hall',
    label: 'Spule $L$ + Hall-Sonde ($B$-Feld-Messung)',
    category: 'Kombination',
    patch: {
      benchMode: 'circuit',
      circuitTopology: 'rlc',
      voltageV: 14,
      resistanceOhm: 50,
      inductanceH: 2.2,
      includeCapacitor: false,
      includeInductor: true,
      includeMillikan: false,
      includeHallProbe: true,
      bFieldMt: 320,
      switchClosed: true,
    },
  },
  {
    id: 'optics-combo',
    label: 'Optische Bank (Laser + Gitter + Polfilter)',
    category: 'Optik',
    patch: {
      benchMode: 'optics',
      laserNm: 532,
      opticElement: 'grating',
      opticSlitUm: 10,
      polAngleDeg: 30,
      hasPolFilter: true,
      hasAperture: true,
      screenDistM: 1.4,
    },
  },
  {
    id: 'mech-combo',
    label: 'Mechanik-Schiene (Rampe + Feder + Lichtschranken)',
    category: 'Mechanik',
    patch: {
      benchMode: 'mechanics',
      hasRamp: true,
      hasSpring: true,
      rampDeg: 22,
      springD: 16,
      cartMass: 1.2,
      frictionMu: 0.03,
      gate1X: 0.2,
      gate2X: 1.4,
    },
  },
];

/** Returns an experiment-appropriate modular Workbench preset when entering Workbench from a topic. */
export function sandboxPresetForExperiment(expId: string, domain: string): Partial<SandboxState> {
  if (expId === 'em-millikan') {
    const p = SANDBOX_PRESETS.find((x) => x.id === 'rc-millikan')!;
    return { ...p.patch, circuitPreset: p.id };
  }
  if (expId === 'em-hall-coil' || expId === 'em-induction' || expId === 'em-transformer') {
    const p = SANDBOX_PRESETS.find((x) => x.id === 'rl-hall')!;
    return { ...p.patch, circuitPreset: p.id };
  }
  if (expId === 'em-capacitor' || expId === 'em-rc-rl') {
    const p = SANDBOX_PRESETS.find((x) => x.id === 'custom-lab')!;
    return { ...p.patch, circuitPreset: p.id };
  }
  if (expId === 'wave-oscillator') {
    const p = SANDBOX_PRESETS.find((x) => x.id === 'rlc-millikan')!;
    return { ...p.patch, circuitPreset: p.id };
  }
  if (expId === 'wave-standing-pol') {
    return {
      benchMode: 'optics',
      circuitPreset: 'optics-combo',
      opticElement: 'single',
      hasPolFilter: true,
      polAngleDeg: 45,
      laserNm: 632,
    };
  }
  if (expId === 'q-doubleslit' || expId === 'wave-optics') {
    return {
      benchMode: 'optics',
      circuitPreset: 'optics-combo',
      opticElement: expId === 'q-doubleslit' ? 'double' : 'grating',
      hasPolFilter: false,
      laserNm: 532,
    };
  }
  if (domain === 'ef') {
    const p = SANDBOX_PRESETS.find((x) => x.id === 'mech-combo')!;
    return { ...p.patch, circuitPreset: p.id };
  }
  if (domain === 'if2' || domain === 'if3') {
    const p = SANDBOX_PRESETS.find((x) => x.id === 'optics-combo')!;
    return { ...p.patch, circuitPreset: p.id };
  }
  return { benchMode: 'circuit' };
}

function appendSlotBodies(
  bodies: SceneBody3D[],
  vectors: Vector3D[],
  slot: BreadboardSlotSpec,
  pos: Vec3,
  axis: 'x' | 'z',
  uDrop: number,
  iBranch: number,
  includeMillikan: boolean,
  includeHallProbe: boolean,
  dropY: number
): void {
  const [x, y, z] = pos;
  const rot: Vec3 = axis === 'x' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0];
  const dx = axis === 'x' ? 0.67 : 0;
  const dz = axis === 'z' ? 0.67 : 0;

  if (slot.kind === 'wire') {
    bodies.push({
      id: `sb-slot-${slot.id}-wire`,
      kind: 'cylinder',
      position: [x, 0.42, z],
      rotation: rot,
      scale: [0.045, 1.5, 0.045],
      material: 'brushedCopper',
      layer: 'apparatus',
    });
    return;
  }

  if (slot.kind === 'open') {
    bodies.push(
      { id: `sb-slot-${slot.id}-post1`, kind: 'cylinder', position: [x - dx, 0.42, z - dz], scale: [0.06, 0.24, 0.06], material: 'brass', layer: 'apparatus' },
      { id: `sb-slot-${slot.id}-post2`, kind: 'cylinder', position: [x + dx, 0.42, z + dz], scale: [0.06, 0.24, 0.06], material: 'brass', layer: 'apparatus' }
    );
    return;
  }

  if (slot.kind === 'resistor') {
    bodies.push(
      { id: `sb-slot-${slot.id}-res`, kind: 'cylinder', position: [x, y, z], rotation: rot, scale: [0.22, 1.22, 0.22], material: 'ceramicWhite', layer: 'apparatus' },
      { id: `sb-slot-${slot.id}-c1`, kind: 'cylinder', position: [x - dx, y, z - dz], rotation: rot, scale: [0.235, 0.12, 0.235], material: 'brass', layer: 'apparatus' },
      { id: `sb-slot-${slot.id}-c2`, kind: 'cylinder', position: [x + dx, y, z + dz], rotation: rot, scale: [0.235, 0.12, 0.235], material: 'brass', layer: 'apparatus' }
    );
    return;
  }

  if (slot.kind === 'lamp') {
    const powerW = Math.abs(uDrop * iBranch);
    const bright = powerW > 0.35;
    const warm = powerW > 0.06 && !bright;
    bodies.push(
      { id: `sb-slot-${slot.id}-sock`, kind: 'cylinder', position: [x, 0.42, z], scale: [0.34, 0.34, 0.34], material: 'brass', layer: 'apparatus' },
      { id: `sb-slot-${slot.id}-fil`, kind: 'helix', position: [x, 0.86, z], scale: [0.1, 0.26, 0.1], material: bright ? 'tungstenHot' : warm ? 'tungstenWarm' : 'darkSteel', geo: { turns: 5, tubeRadius: 0.12 }, layer: 'apparatus' },
      { id: `sb-slot-${slot.id}-bulb`, kind: 'sphere', position: [x, 0.92, z], scale: [0.38, 0.42, 0.38], material: bright ? 'glow:electric' : 'labGlass', opacity: bright ? 0.62 : 0.34, castShadow: false, layer: 'housing' }
    );
    return;
  }

  if (slot.kind === 'inductor') {
    bodies.push(
      { id: `sb-slot-${slot.id}-coil`, kind: 'helix', position: [x, 0.84, z], rotation: rot, scale: [0.42, 1.7, 0.42], material: 'brushedCopper', geo: { turns: 11, tubeRadius: 0.08 }, layer: 'apparatus' },
      { id: `sb-slot-${slot.id}-core`, kind: 'cylinder', position: [x, 0.84, z], rotation: rot, scale: [0.19, 1.9, 0.19], material: 'ironCore', layer: 'apparatus' }
    );
    if (Math.abs(iBranch) > 0.01) {
      vectors.push({
        id: `sb-slot-${slot.id}-bvec`,
        origin: [x, 0.84, axis === 'z' ? z + 0.95 : z],
        dir: axis === 'z' ? [0, 0, -1] : [1, 0, 0],
        length: Math.min(1.9, 0.4 + Math.abs(iBranch) * 4.5),
        accent: 'magnetic',
        label: '\\vec{B}',
        layer: 'fieldVectors',
      });
    }
    if (includeHallProbe) {
      bodies.push(
        { id: `sb-slot-${slot.id}-hall-stick`, kind: 'box', position: [x, 0.84, z - 1.45], scale: [0.26, 0.08, 0.86], material: 'accent:forceEl', layer: 'apparatus' },
        { id: `sb-slot-${slot.id}-hall-tip`, kind: 'box', position: [x, 0.84, z - 0.98], scale: [0.16, 0.1, 0.14], material: 'glow:magnetic', layer: 'apparatus' }
      );
    }
    return;
  }

  if (slot.kind === 'capacitor') {
    bodies.push(
      { id: `sb-slot-${slot.id}-top`, kind: 'box', position: [x, 2.25, z], scale: [1.85, 0.11, 1.35], material: 'brushedAlu', layer: 'apparatus' },
      { id: `sb-slot-${slot.id}-bot`, kind: 'box', position: [x, 0.85, z], scale: [1.85, 0.11, 1.35], material: 'brushedAlu', layer: 'apparatus' },
      { id: `sb-slot-${slot.id}-field`, kind: 'box', position: [x, 1.55, z], scale: [1.65, 1.26, 1.18], material: 'translucent:electric', layer: 'fieldVectors' }
    );
    if (Math.abs(uDrop) > 0.2) {
      vectors.push({
        id: `sb-slot-${slot.id}-evec`,
        origin: [x, 2.12, z],
        dir: [0, -1, 0],
        length: Math.min(1.2, Math.abs(uDrop) / 14),
        accent: 'electric',
        label: '\\vec{E}',
        layer: 'fieldVectors',
      });
    }
    if (includeMillikan) {
      bodies.push({
        id: `sb-slot-${slot.id}-drop`,
        kind: 'sphere',
        position: [x, dropY, z],
        scale: [0.13, 0.13, 0.13],
        material: 'glow:forceEl',
        layer: 'micro',
      });
    }
  }
}

/**
 * Pure 3D/2D Modular Experimentierwerkbank Engine emitting standard ExperimentSnapshot.
 * Dynamically compiles custom breadboard slot networks into exact Modified Nodal Analysis (MNA)
 * and simulates configurable Optics and Mechanics benches with moveable light gates.
 */
export function createSandboxRuntime(getState: () => SandboxState): ExperimentRuntime {
  let elements: CircuitElement[] = [];
  let nodeCount = 5;
  let t = 0;
  let lastSig = '';
  let histU: Array<[number, number]> = [];
  let histI: Array<[number, number]> = [];
  let uCapNow = 0;
  let uR1Now = 0;
  let uR2Now = 0;
  let uSlots: [number, number, number] = [0, 0, 0];
  let iLoopNow = 0;
  let iBranch1Now = 0;
  let iBranch2Now = 0;
  let dropY = 1.55;
  let dropVy = 0;

  // Mechanics + moveable light gates
  let cartS = -2.6;
  let cartV = 0;
  let prevCartS = -2.6;
  let gate1Time: number | null = null;
  let gate2Time: number | null = null;
  let measuredDt = 0;
  let measuredAvgV = 0;

  const sigOf = (s: SandboxState): string =>
    `${s.benchMode}|${s.circuitTopology}|${s.includeCapacitor}|${s.includeInductor}|${s.slots.map((x) => x.kind).join(',')}|${s.parallelSlot.kind}`;

  const addSlotElement = (
    els: CircuitElement[],
    id: string,
    slot: BreadboardSlotSpec,
    nodeA: number,
    nodeB: number
  ): void => {
    if (slot.kind === 'open') {
      els.push({ id, type: 'resistor', nodeA, nodeB, value: 1e7, prevVoltage: 0, prevCurrent: 0 });
    } else if (slot.kind === 'wire') {
      els.push({ id, type: 'resistor', nodeA, nodeB, value: 0.05, prevVoltage: 0, prevCurrent: 0 });
    } else if (slot.kind === 'resistor' || slot.kind === 'lamp') {
      els.push({ id, type: 'resistor', nodeA, nodeB, value: Math.max(5, slot.value), prevVoltage: 0, prevCurrent: 0 });
    } else if (slot.kind === 'capacitor') {
      els.push(
        { id, type: 'capacitor', nodeA, nodeB, value: Math.max(0.001, slot.value * 1e-3), prevVoltage: 0, prevCurrent: 0 },
        { id: `${id}_bleed`, type: 'resistor', nodeA, nodeB, value: 8000, prevVoltage: 0, prevCurrent: 0 }
      );
    } else if (slot.kind === 'inductor') {
      els.push({ id, type: 'inductor', nodeA, nodeB, value: Math.max(0.1, slot.value), prevVoltage: 0, prevCurrent: 0 });
    }
  };

  const buildCircuit = (s: SandboxState): { els: CircuitElement[]; nodes: number } => {
    const r1 = Math.max(5, s.resistanceOhm);
    const r2 = Math.max(5, s.resistance2Ohm ?? 68);

    if (s.circuitTopology === 'custom') {
      const els: CircuitElement[] = [
        { id: 'V1', type: 'voltage', nodeA: 1, nodeB: 0, value: s.voltageV, prevVoltage: s.voltageV, prevCurrent: 0 },
        { id: 'SW1', type: 'switch', nodeA: 1, nodeB: 2, value: 0, closed: s.switchClosed, prevVoltage: 0, prevCurrent: 0 },
      ];
      addSlotElement(els, 'SLOT_A', s.slots[0], 2, 3);
      addSlotElement(els, 'SLOT_B', s.slots[1], 3, 4);
      addSlotElement(els, 'SLOT_C', s.slots[2], 4, 0);
      addSlotElement(els, 'SLOT_D', s.parallelSlot, 4, 0);
      // Small safety shunt so floating interior nodes never go singular when all slots are open
      els.push(
        { id: 'G_SAFE3', type: 'resistor', nodeA: 3, nodeB: 0, value: 1e7, prevVoltage: 0, prevCurrent: 0 },
        { id: 'G_SAFE4', type: 'resistor', nodeA: 4, nodeB: 0, value: 1e7, prevVoltage: 0, prevCurrent: 0 }
      );
      return { els, nodes: 5 };
    }

    if (s.circuitTopology === 'seriesR') {
      return {
        els: [
          { id: 'V1', type: 'voltage', nodeA: 1, nodeB: 0, value: s.voltageV, prevVoltage: s.voltageV, prevCurrent: 0 },
          { id: 'SW1', type: 'switch', nodeA: 1, nodeB: 2, value: 0, closed: s.switchClosed, prevVoltage: 0, prevCurrent: 0 },
          { id: 'R1', type: 'resistor', nodeA: 2, nodeB: 3, value: r1, prevVoltage: 0, prevCurrent: 0 },
          { id: 'R2', type: 'resistor', nodeA: 3, nodeB: 0, value: r2, prevVoltage: 0, prevCurrent: 0 },
        ],
        nodes: 4,
      };
    }

    if (s.circuitTopology === 'parallelR') {
      return {
        els: [
          { id: 'V1', type: 'voltage', nodeA: 1, nodeB: 0, value: s.voltageV, prevVoltage: s.voltageV, prevCurrent: 0 },
          { id: 'SW1', type: 'switch', nodeA: 1, nodeB: 2, value: 0, closed: s.switchClosed, prevVoltage: 0, prevCurrent: 0 },
          { id: 'R1', type: 'resistor', nodeA: 2, nodeB: 0, value: r1, prevVoltage: 0, prevCurrent: 0 },
          { id: 'R2', type: 'resistor', nodeA: 2, nodeB: 0, value: r2, prevVoltage: 0, prevCurrent: 0 },
        ],
        nodes: 3,
      };
    }

    const els: CircuitElement[] = [
      { id: 'V1', type: 'voltage', nodeA: 1, nodeB: 0, value: s.voltageV, prevVoltage: s.voltageV, prevCurrent: 0 },
      { id: 'SW1', type: 'switch', nodeA: 1, nodeB: 2, value: 0, closed: s.switchClosed, prevVoltage: 0, prevCurrent: 0 },
      { id: 'R1', type: 'resistor', nodeA: 2, nodeB: 3, value: r1, prevVoltage: 0, prevCurrent: 0 },
    ];
    if (s.includeInductor && s.includeCapacitor) {
      els.push(
        { id: 'L1', type: 'inductor', nodeA: 3, nodeB: 4, value: Math.max(0.1, s.inductanceH), prevVoltage: 0, prevCurrent: 0 },
        { id: 'C1', type: 'capacitor', nodeA: 4, nodeB: 0, value: Math.max(0.001, s.capacitanceMf * 1e-3), prevVoltage: 0, prevCurrent: 0 },
        { id: 'Rbleed', type: 'resistor', nodeA: 4, nodeB: 0, value: 5000, prevVoltage: 0, prevCurrent: 0 }
      );
      return { els, nodes: 5 };
    }
    if (s.includeCapacitor) {
      els.push(
        { id: 'C1', type: 'capacitor', nodeA: 3, nodeB: 0, value: Math.max(0.001, s.capacitanceMf * 1e-3), prevVoltage: 0, prevCurrent: 0 },
        { id: 'Rbleed', type: 'resistor', nodeA: 3, nodeB: 0, value: 500, prevVoltage: 0, prevCurrent: 0 }
      );
      return { els, nodes: 4 };
    }
    if (s.includeInductor) {
      els.push({ id: 'L1', type: 'inductor', nodeA: 3, nodeB: 0, value: Math.max(0.1, s.inductanceH), prevVoltage: 0, prevCurrent: 0 });
      return { els, nodes: 4 };
    }
    els.push({ id: 'Rload', type: 'resistor', nodeA: 3, nodeB: 0, value: 100, prevVoltage: 0, prevCurrent: 0 });
    return { els, nodes: 4 };
  };

  return {
    reset() {
      const s = getState();
      t = 0;
      const built = buildCircuit(s);
      elements = built.els;
      nodeCount = built.nodes;
      lastSig = sigOf(s);
      histU = [[0, 0]];
      histI = [[0, 0]];
      uCapNow = 0;
      uR1Now = 0;
      uR2Now = 0;
      uSlots = [0, 0, 0];
      iLoopNow = 0;
      iBranch1Now = 0;
      iBranch2Now = 0;
      dropY = 1.55;
      dropVy = 0;
      cartS = -2.6;
      prevCartS = -2.6;
      cartV = s.hasRamp ? 0 : 2.8;
      gate1Time = null;
      gate2Time = null;
      measuredDt = 0;
      measuredAvgV = 0;
    },
    step(dt) {
      const s = getState();
      t += dt;

      if (s.benchMode === 'circuit') {
        const sig = sigOf(s);
        if (sig !== lastSig || elements.length === 0) {
          const built = buildCircuit(s);
          elements = built.els;
          nodeCount = built.nodes;
          lastSig = sig;
          histU = [[t, 0]];
          histI = [[t, 0]];
        }
        for (const el of elements) {
          if (el.id === 'V1') el.value = s.voltageV;
          if (el.id === 'SW1') el.closed = s.switchClosed;
          if (el.id === 'R1') el.value = Math.max(5, s.resistanceOhm);
          if (el.id === 'R2') el.value = Math.max(5, s.resistance2Ohm ?? 68);
          if (el.id === 'C1') el.value = Math.max(0.001, s.capacitanceMf * 1e-3);
          if (el.id === 'L1') el.value = Math.max(0.1, s.inductanceH);
          if (el.id === 'SLOT_A' && s.slots[0].kind !== 'wire' && s.slots[0].kind !== 'open') {
            el.value = s.slots[0].kind === 'capacitor' ? Math.max(0.001, s.slots[0].value * 1e-3) : Math.max(0.1, s.slots[0].value);
          }
          if (el.id === 'SLOT_B' && s.slots[1].kind !== 'wire' && s.slots[1].kind !== 'open') {
            el.value = s.slots[1].kind === 'capacitor' ? Math.max(0.001, s.slots[1].value * 1e-3) : Math.max(0.1, s.slots[1].value);
          }
          if (el.id === 'SLOT_C' && s.slots[2].kind !== 'wire' && s.slots[2].kind !== 'open') {
            el.value = s.slots[2].kind === 'capacitor' ? Math.max(0.001, s.slots[2].value * 1e-3) : Math.max(0.1, s.slots[2].value);
          }
          if (el.id === 'SLOT_D' && s.parallelSlot.kind !== 'wire' && s.parallelSlot.kind !== 'open') {
            el.value = s.parallelSlot.kind === 'capacitor' ? Math.max(0.001, s.parallelSlot.value * 1e-3) : Math.max(0.1, s.parallelSlot.value);
          }
        }
        const res = stepCircuitMNA(elements, nodeCount, t, dt);

        if (s.circuitTopology === 'custom') {
          const v2 = res.nodeVoltages[2] ?? 0;
          const v3 = res.nodeVoltages[3] ?? 0;
          const v4 = res.nodeVoltages[4] ?? 0;
          uSlots = [Math.abs(v2 - v3), Math.abs(v3 - v4), Math.abs(v4)];
          uR1Now = uSlots[0];
          uR2Now = uSlots[2];
          uCapNow = uSlots[2];
          iBranch1Now = Math.abs(res.branchCurrents['SLOT_C'] ?? 0);
          iBranch2Now = s.parallelSlot.kind === 'open' ? 0 : Math.abs(res.branchCurrents['SLOT_D'] ?? 0);
          iLoopNow = Math.abs(res.branchCurrents['SLOT_A'] ?? iBranch1Now + iBranch2Now);

          const hasCap = s.slots.some((sl) => sl.kind === 'capacitor') || s.parallelSlot.kind === 'capacitor';
          if (hasCap && s.includeMillikan) {
            const capIdx = s.slots.findIndex((sl) => sl.kind === 'capacitor');
            const uForDrop = capIdx >= 0 ? uSlots[capIdx] : uSlots[2];
            const uHover = Math.max(4, s.voltageV * 0.65);
            const aDrop = ((uForDrop - uHover) / uHover) * 3.8 - 2.2 * dropVy;
            dropVy += aDrop * dt;
            dropY = Math.max(0.95, Math.min(2.15, dropY + dropVy * dt));
          }
        } else if (s.circuitTopology === 'seriesR') {
          const v2 = res.nodeVoltages[2] ?? 0;
          const v3 = res.nodeVoltages[3] ?? 0;
          uR1Now = Math.abs(v2 - v3);
          uR2Now = Math.abs(v3);
          uCapNow = uR2Now;
          iLoopNow = Math.abs(res.branchCurrents['R1'] ?? 0);
          iBranch1Now = iLoopNow;
          iBranch2Now = iLoopNow;
        } else if (s.circuitTopology === 'parallelR') {
          const v2 = res.nodeVoltages[2] ?? 0;
          uR1Now = Math.abs(v2);
          uR2Now = Math.abs(v2);
          uCapNow = uR1Now;
          iBranch1Now = Math.abs(res.branchCurrents['R1'] ?? 0);
          iBranch2Now = Math.abs(res.branchCurrents['R2'] ?? 0);
          iLoopNow = iBranch1Now + iBranch2Now;
        } else {
          const capNode = s.includeInductor && s.includeCapacitor ? 4 : 3;
          uCapNow = res.nodeVoltages[capNode] ?? 0;
          uR1Now = Math.abs((res.nodeVoltages[2] ?? 0) - (res.nodeVoltages[3] ?? 0));
          uR2Now = Math.abs(uCapNow);
          iLoopNow = Math.abs(res.branchCurrents['R1'] ?? 0);
          iBranch1Now = iLoopNow;
          iBranch2Now = 0;

          if (s.includeCapacitor && s.includeMillikan) {
            const uHover = Math.max(4, s.voltageV * 0.72);
            const aDrop = ((uCapNow - uHover) / uHover) * 3.8 - 2.2 * dropVy;
            dropVy += aDrop * dt;
            dropY = Math.max(0.95, Math.min(2.25, dropY + dropVy * dt));
          }
        }

        histU.push([t, uCapNow]);
        histI.push([t, iLoopNow * 20]);
        if (histU.length > 260) {
          histU.shift();
          histI.shift();
        }
      } else if (s.benchMode === 'mechanics') {
        prevCartS = cartS;
        const rad = s.hasRamp ? (s.rampDeg * Math.PI) / 180 : 0;
        const aGravity = s.hasRamp && cartS < 0.8 ? CONST.g * Math.sin(rad) * 0.36 : 0;
        const springCompression = s.hasSpring ? Math.max(0, cartS - 1.55) : 0;
        const aSpring = s.hasSpring ? -(s.springD / Math.max(0.3, s.cartMass)) * springCompression : 0;
        const aFriction = Math.abs(cartV) > 0.02 ? -Math.sign(cartV) * s.frictionMu * CONST.g * 0.45 : 0;
        cartV += (aGravity + aSpring + aFriction) * dt;
        cartS += cartV * dt;

        if (!s.hasSpring && cartS > 3.15) {
          cartS = 3.15;
          cartV = -Math.abs(cartV) * 0.85;
        }
        if (cartS < -3.0) {
          cartS = -3.0;
          cartV = Math.abs(cartV) * 0.88;
        }

        // Photoelectric Light Gate 1 & Gate 2 triggers
        const g1 = Math.min(s.gate1X, s.gate2X);
        const g2 = Math.max(s.gate1X, s.gate2X);
        if (prevCartS < g1 && cartS >= g1) {
          gate1Time = t;
          gate2Time = null;
        }
        if (gate1Time !== null && prevCartS < g2 && cartS >= g2) {
          gate2Time = t;
          measuredDt = Math.max(0.001, gate2Time - gate1Time);
          measuredAvgV = Math.abs(g2 - g1) / measuredDt;
        }

        histU.push([t, cartS]);
        histI.push([t, cartV]);
        if (histU.length > 240) {
          histU.shift();
          histI.shift();
        }
      }
    },
    snapshot(_params: ParamValues): ExperimentSnapshot {
      const s = getState();

      if (s.benchMode === 'optics') {
        const malus = s.hasPolFilter ? Math.pow(Math.cos((s.polAngleDeg * Math.PI) / 180), 2) : 1;
        const screenX = 0.9 + Math.min(3.1, s.screenDistM * 1.45);
        const bodies: SceneBody3D[] = [
          { id: 'sb-bench', kind: 'box', position: [0, 0.14, 0], scale: [9.2, 0.28, 2.0], material: 'darkSteel' },
          { id: 'sb-laser', kind: 'cylinder', position: [-3.9, 1.3, 0], rotation: [0, 0, Math.PI / 2], scale: [0.22, 1.1, 0.22], material: 'matteObsidian' },
          { id: 'sb-screen', kind: 'box', position: [screenX, 1.3, 0], scale: [0.14, 2.2, 5.2], material: 'matteObsidian' },
        ];
        if (s.hasAperture) {
          bodies.push({
            id: 'sb-iris',
            kind: 'apertureDisk',
            position: [-2.45, 1.3, 0],
            rotation: [0, 0, Math.PI / 2],
            scale: [0.75, 0.08, 0.75],
            material: 'darkSteel',
            geo: { innerRadius: 0.24 },
          });
        }
        if (s.opticElement !== 'none') {
          bodies.push({
            id: 'sb-grating',
            kind: 'box',
            position: [-1.1, 1.3, 0],
            scale: [0.1, 1.9, 1.9],
            material: s.opticElement === 'grating' ? 'brushedAlu' : s.opticElement === 'double' ? 'brushedCopper' : 'brass',
          });
        }
        if (s.hasPolFilter) {
          bodies.push({
            id: 'sb-pol',
            kind: 'torus',
            position: [0.35, 1.3, 0],
            rotation: [0, Math.PI / 2, (s.polAngleDeg * Math.PI) / 180],
            scale: [0.85, 0.85, 0.2],
            material: 'accent:magnetic',
          });
        }
        const curve: Array<[number, number]> = [];
        const dM = s.opticSlitUm * 1e-6;
        const lamM = s.laserNm * 1e-9;
        for (let zCm = -12; zCm <= 12; zCm += 0.25) {
          const zM = zCm * 1e-2;
          const sinA = zM / Math.hypot(s.screenDistM, zM);
          let val = 1;
          if (s.opticElement === 'none') {
            val = Math.exp(-(zCm * zCm) / 0.65);
          } else if (s.opticElement === 'single') {
            const beta = (Math.PI * dM * sinA) / lamM;
            val = Math.abs(beta) < 1e-4 ? 1 : Math.pow(Math.sin(beta) / beta, 2);
          } else if (s.opticElement === 'double') {
            const phi = (Math.PI * dM * sinA) / lamM;
            const envArg = phi * 0.25;
            const env = Math.abs(envArg) < 1e-4 ? 1 : Math.pow(Math.sin(envArg) / envArg, 2);
            val = Math.pow(Math.cos(phi), 2) * env;
          } else {
            const phi = (Math.PI * dM * sinA) / lamM;
            const N = 6;
            const denS = Math.sin(phi);
            val = Math.abs(denS) < 1e-4 ? 1 : Math.pow(Math.sin(N * phi) / (N * denS), 2);
          }
          curve.push([zCm, val * malus * 100]);
        }
        const alpha1Rad = Math.asin(Math.min(0.88, lamM / Math.max(1e-7, dM)));
        const zOrder1 = Math.min(2.1, Math.tan(alpha1Rad) * (screenX + 1.1));
        const trails: Trail3D[] = [
          { id: 'sb-ray0', points: [[-3.3, 1.3, 0], [screenX - 0.08, 1.3, 0]], accent: 'motion', spectralNm: s.laserNm },
        ];
        if (s.opticElement !== 'none') {
          trails.push(
            { id: 'sb-ray1', points: [[-1.1, 1.3, 0], [screenX - 0.08, 1.3, zOrder1]], accent: 'motion', spectralNm: s.laserNm },
            { id: 'sb-ray2', points: [[-1.1, 1.3, 0], [screenX - 0.08, 1.3, -zOrder1]], accent: 'motion', spectralNm: s.laserNm }
          );
        }
        return {
          experimentId: 'sandbox-optics',
          time: t,
          bodies,
          vectors: [],
          trails,
          cameraPresets: [
            { id: 'overview', label: 'Gesamt', position: [0.6, 3.8, 7.6], target: [0, 1.3, 0] },
            { id: 'screen', label: 'Schirm', position: [screenX - 2.6, 1.9, 3.6], target: [screenX, 1.3, 0] },
          ],
          coordinateLegend: { xAxis: '+x: Optische Achse', yAxis: '+y: Höhe', zAxis: '+z: Schirmkoordinate' },
          plot: {
            title: 'Optische Bank: Schirmintensität I(z)',
            xLabel: 'Schirmposition z [cm]',
            yLabel: 'Intensität [%]',
            xMin: -12,
            xMax: 12,
            yMin: 0,
            yMax: 108,
            series: [{ id: 'sb-opt', label: 'Beugung × Malus', accent: 'motion', points: curve }],
          },
          readouts: [
            { label: 'Laser $\\lambda$', value: `${s.laserNm}`, unit: 'nm', accent: 'motion' },
            { label: 'Schirmabstand $L$', value: s.screenDistM.toFixed(1).replace('.', ','), unit: 'm', accent: 'magnetic' },
            { label: 'Polfilter (Malus)', value: `${(malus * 100).toFixed(0)}`, unit: '%', accent: 'electric' },
            { label: '1. Ordnung $\\alpha_1$', value: ((alpha1Rad * 180) / Math.PI).toFixed(2).replace('.', ','), unit: '°', accent: 'forceEl' },
          ],
          causalStepIndex: 2,
          statusText: `Optische Bank: ${s.opticElement === 'grating' ? 'Gitter' : s.opticElement === 'double' ? 'Doppelspalt' : s.opticElement === 'single' ? 'Einzelspalt' : 'Freier Strahl'} ($d = ${s.opticSlitUm}\\,\\mu\\text{m}$, $L = ${s.screenDistM.toFixed(1).replace('.', ',')}\\,\\text{m}$).`,
          metrics: { malus },
        };
      }

      if (s.benchMode === 'mechanics') {
        const rad = s.hasRamp ? (s.rampDeg * Math.PI) / 180 : 0;
        const yCart = s.hasRamp && cartS < 0.8 ? 0.55 + (0.8 - cartS) * Math.sin(rad) * 0.55 : 0.55;
        const eKin = 0.5 * s.cartMass * cartV * cartV;
        const eSpann = s.hasSpring ? 0.5 * s.springD * Math.pow(Math.max(0, cartS - 1.55), 2) : 0;
        const ePot = s.cartMass * CONST.g * Math.max(0, yCart - 0.55);

        const g1 = Math.min(s.gate1X, s.gate2X);
        const g2 = Math.max(s.gate1X, s.gate2X);
        const g1Hit = Math.abs(cartS - g1) < 0.25;
        const g2Hit = Math.abs(cartS - g2) < 0.25;

        const bodies: SceneBody3D[] = [
          {
            id: 'sb-ramp',
            kind: 'box',
            position: [-1.1, s.hasRamp ? 0.9 : 0.25, 0],
            rotation: [0, 0, s.hasRamp ? -rad * 0.55 : 0],
            scale: [4.2, 0.16, 1.4],
            material: 'brushedAlu',
          },
          { id: 'sb-flat', kind: 'box', position: [2.1, 0.25, 0], scale: [3.2, 0.16, 1.4], material: 'darkSteel' },
          { id: 'sb-wall', kind: 'box', position: [3.6, 0.9, 0], scale: [0.2, 1.4, 1.4], material: 'brushedCopper' },
          // Moveable Light Gate 1 & Gate 2 arches
          { id: 'sb-g1-l', kind: 'box', position: [g1, 0.72, 0.72], scale: [0.09, 0.95, 0.09], material: g1Hit ? 'glow:forceEl' : 'darkSteel' },
          { id: 'sb-g1-r', kind: 'box', position: [g1, 0.72, -0.72], scale: [0.09, 0.95, 0.09], material: g1Hit ? 'glow:forceEl' : 'darkSteel' },
          { id: 'sb-g1-t', kind: 'box', position: [g1, 1.18, 0], scale: [0.09, 0.09, 1.52], material: g1Hit ? 'glow:forceEl' : 'enamelRed' },
          { id: 'sb-g2-l', kind: 'box', position: [g2, 0.72, 0.72], scale: [0.09, 0.95, 0.09], material: g2Hit ? 'glow:forceEl' : 'darkSteel' },
          { id: 'sb-g2-r', kind: 'box', position: [g2, 0.72, -0.72], scale: [0.09, 0.95, 0.09], material: g2Hit ? 'glow:forceEl' : 'darkSteel' },
          { id: 'sb-g2-t', kind: 'box', position: [g2, 1.18, 0], scale: [0.09, 0.09, 1.52], material: g2Hit ? 'glow:forceEl' : 'enamelBlue' },
          { id: 'sb-cart', kind: 'box', position: [cartS, yCart, 0], scale: [0.75, 0.44, 0.65], material: 'accent:electric' },
        ];
        if (s.hasSpring) {
          bodies.push({
            id: 'sb-spring',
            kind: 'helix',
            position: [2.85 + Math.max(0, cartS - 1.55) * 0.3, 0.58, 0],
            rotation: [0, 0, Math.PI / 2],
            scale: [0.16, Math.max(0.3, 1.45 - Math.max(0, cartS - 1.55)), 0.16],
            material: 'brass',
            geo: { turns: 8, tubeRadius: 0.12 },
          });
        }
        return {
          experimentId: 'sandbox-mechanics',
          time: t,
          bodies,
          vectors: [
            { id: 'sb-vel', origin: [cartS, yCart + 0.35, 0], dir: [Math.sign(cartV || 1), 0, 0], length: Math.min(2.0, Math.abs(cartV) * 0.4), accent: 'motion', label: '\\vec{v}', layer: 'kinematicVectors' },
          ],
          trails: [],
          cameraPresets: [
            { id: 'overview', label: 'Gesamt', position: [0.5, 3.6, 8.2], target: [0.4, 0.8, 0] },
            { id: 'gates', label: 'Lichtschranken', position: [(g1 + g2) * 0.5, 2.2, 4.2], target: [(g1 + g2) * 0.5, 0.7, 0] },
          ],
          coordinateLegend: { xAxis: '+x: Fahrbahn', yAxis: '+y: Höhe (h)', zAxis: '+z: Querachse' },
          plot: {
            title: 'Mechanik-Schiene: Energiebilanz',
            xLabel: 'Energieform',
            yLabel: 'Energie [J]',
            xMin: 0,
            xMax: 3,
            yMin: 0,
            yMax: 15,
            series: [],
            bars: [
              { label: 'E_pot', value: ePot, max: 14, accent: 'electric' },
              { label: 'E_kin', value: eKin, max: 14, accent: 'motion' },
              { label: 'E_Spann', value: eSpann, max: 14, accent: 'lorentz' },
            ],
          },
          readouts: [
            { label: 'Tempo $v$', value: cartV.toFixed(2).replace('.', ','), unit: 'm/s', accent: 'motion' },
            { label: 'Messzeit $\\Delta t$', value: measuredDt > 0 ? measuredDt.toFixed(2).replace('.', ',') : '–', unit: 's', accent: 'magnetic' },
            { label: 'Mess-Tempo $\\bar{v}$', value: measuredAvgV > 0 ? measuredAvgV.toFixed(2).replace('.', ',') : '–', unit: 'm/s', accent: 'forceEl' },
            { label: 'Gesamtenergie $E_{\\text{ges}}$', value: (ePot + eKin + eSpann).toFixed(2).replace('.', ','), unit: 'J', accent: 'electric' },
          ],
          causalStepIndex: 1,
          statusText: `Mechanik-Schiene: Lichtschranken bei $x_1 = ${g1.toFixed(1).replace('.', ',')}\\,\\text{m}$ und $x_2 = ${g2.toFixed(1).replace('.', ',')}\\,\\text{m}$ ($\\mu = ${s.frictionMu.toFixed(2).replace('.', ',')}$).`,
          metrics: { ePot, eKin, eSpann, measuredDt, measuredAvgV },
        };
      }

      // =====================================================================
      // 3D SCHALTSTECKBRETT (FREIER BAUKASTEN + GRUND- & KOMBI-SCHALTUNGEN)
      // =====================================================================
      const topo = s.circuitTopology ?? 'rlc';
      const isRlc = topo === 'rlc';
      const isCustom = topo === 'custom';
      const hasAnyInductor = isCustom
        ? s.slots.some((sl) => sl.kind === 'inductor') || s.parallelSlot.kind === 'inductor'
        : isRlc && s.includeInductor;
      const hasAnyCap = isCustom
        ? s.slots.some((sl) => sl.kind === 'capacitor') || s.parallelSlot.kind === 'capacitor'
        : isRlc && s.includeCapacitor;
      const bCoilMt = hasAnyInductor ? s.bFieldMt * Math.min(1.5, 0.25 + iLoopNow * 2.5) : 0;
      const hallUv = hasAnyInductor && s.includeHallProbe ? iLoopNow * bCoilMt * 0.085 : 0;

      const bodies: SceneBody3D[] = [
        { id: 'sb-board', kind: 'box', position: [0, 0.12, 0], scale: [8.8, 0.24, 5.4], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'sb-rail-pos', kind: 'box', position: [0, 0.25, 2.2], scale: [7.6, 0.03, 0.09], material: 'enamelRed', layer: 'apparatus' },
        { id: 'sb-rail-neg', kind: 'box', position: [0, 0.25, -2.2], scale: [7.6, 0.03, 0.09], material: 'enamelBlue', layer: 'apparatus' },
        { id: 'sb-psu', kind: 'box', position: [-3.3, 0.82, 1.35], scale: [1.15, 1.15, 0.95], material: 'darkSteel', layer: 'apparatus' },
        { id: 'sb-psu-jpos', kind: 'cylinder', position: [-2.95, 0.65, 1.85], rotation: [Math.PI / 2, 0, 0], scale: [0.055, 0.12, 0.055], material: 'enamelRed', layer: 'apparatus' },
        { id: 'sb-psu-jneg', kind: 'cylinder', position: [-3.55, 0.65, 1.85], rotation: [Math.PI / 2, 0, 0], scale: [0.055, 0.12, 0.055], material: 'enamelBlue', layer: 'apparatus' },
        { id: 'sb-ammeter', kind: 'box', position: [-1.85, 0.56, 1.35], scale: [0.76, 0.64, 0.62], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'sb-ammeter-dial', kind: 'box', position: [-1.85, 0.68, 1.67], scale: [0.58, 0.28, 0.03], material: 'accent:motion', layer: 'apparatus' },
        {
          id: 'sb-sw',
          kind: 'box',
          position: [-0.65, 0.48, 1.35],
          rotation: [0, 0, s.switchClosed ? 0 : 0.62],
          scale: [0.78, 0.08, 0.18],
          material: s.switchClosed ? 'glow:motion' : 'enamelSilver',
          layer: 'apparatus',
        },
        { id: 'sb-voltmeter', kind: 'box', position: [-3.25, 0.62, -1.25], scale: [0.88, 0.74, 0.68], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'sb-voltmeter-dial', kind: 'box', position: [-3.25, 0.76, -0.9], scale: [0.68, 0.28, 0.03], material: 'accent:electric', layer: 'apparatus' },
      ];

      const vectors: Vector3D[] = [];
      const trails: Trail3D[] = [
        {
          id: 'sb-loop',
          points: [
            [-3.3, 0.42, 1.35],
            [2.95, 0.42, 1.35],
            [2.95, 0.42, -1.25],
            [-3.3, 0.42, -1.25],
            [-3.3, 0.42, 1.35],
          ],
          accent: s.switchClosed ? 'motion' : 'neutral',
          layer: 'trajectory',
        },
      ];

      if (isCustom) {
        // Render all 3 main series slots (A top-right, B right, C bottom) + parallel branch slot D (middle)
        appendSlotBodies(bodies, vectors, s.slots[0], [1.1, 0.62, 1.35], 'x', uSlots[0], iLoopNow, s.includeMillikan, s.includeHallProbe, dropY);
        appendSlotBodies(bodies, vectors, s.slots[1], [2.95, 0.62, 0.05], 'z', uSlots[1], iLoopNow, s.includeMillikan, s.includeHallProbe, dropY);
        appendSlotBodies(bodies, vectors, s.slots[2], [-0.35, 0.62, -1.25], 'x', uSlots[2], iBranch1Now, s.includeMillikan, s.includeHallProbe, dropY);
        if (s.parallelSlot.kind !== 'open') {
          appendSlotBodies(bodies, vectors, s.parallelSlot, [0.55, 0.62, 0.05], 'x', uSlots[2], iBranch2Now, false, false, dropY);
          trails.push({
            id: 'sb-par-branch',
            points: [
              [2.95, 0.42, -1.25],
              [1.95, 0.42, 0.05],
              [-1.4, 0.42, 0.05],
              [-1.95, 0.42, -1.25],
            ],
            accent: s.switchClosed ? 'electric' : 'neutral',
            layer: 'trajectory',
          });
        }
      } else {
        // Fixed Primary Resistor R1 on front-right rail for seriesR / parallelR / rlc
        bodies.push(
          { id: 'sb-res', kind: 'cylinder', position: [1.05, 0.62, 1.35], rotation: [0, 0, Math.PI / 2], scale: [0.22, 1.25, 0.22], material: 'ceramicWhite', layer: 'apparatus' },
          { id: 'sb-res-cap1', kind: 'cylinder', position: [0.38, 0.62, 1.35], rotation: [0, 0, Math.PI / 2], scale: [0.235, 0.12, 0.235], material: 'brass', layer: 'apparatus' },
          { id: 'sb-res-cap2', kind: 'cylinder', position: [1.72, 0.62, 1.35], rotation: [0, 0, Math.PI / 2], scale: [0.235, 0.12, 0.235], material: 'brass', layer: 'apparatus' }
        );

        if (topo === 'seriesR' || topo === 'parallelR') {
          const r2Pos: Vec3 = topo === 'seriesR' ? [1.05, 0.62, -1.25] : [1.05, 0.62, 0.0];
          bodies.push(
            { id: 'sb-res2', kind: 'cylinder', position: r2Pos, rotation: [0, 0, Math.PI / 2], scale: [0.22, 1.25, 0.22], material: 'ceramicWhite', layer: 'apparatus' },
            { id: 'sb-res2-c1', kind: 'cylinder', position: [r2Pos[0] - 0.67, r2Pos[1], r2Pos[2]], rotation: [0, 0, Math.PI / 2], scale: [0.235, 0.12, 0.235], material: 'brushedCopper', layer: 'apparatus' },
            { id: 'sb-res2-c2', kind: 'cylinder', position: [r2Pos[0] + 0.67, r2Pos[1], r2Pos[2]], rotation: [0, 0, Math.PI / 2], scale: [0.235, 0.12, 0.235], material: 'brushedCopper', layer: 'apparatus' }
          );
          if (topo === 'parallelR') {
            trails.push({
              id: 'sb-branch2',
              points: [
                [-0.1, 0.42, 1.35],
                [-0.1, 0.42, 0.0],
                [2.95, 0.42, 0.0],
              ],
              accent: s.switchClosed ? 'electric' : 'neutral',
              layer: 'trajectory',
            });
          }
        } else {
          if (s.includeInductor) {
            bodies.push(
              { id: 'sb-coil-helix', kind: 'helix', position: [2.95, 0.85, -0.05], rotation: [Math.PI / 2, 0, 0], scale: [0.46, 2.0, 0.46], material: 'brushedCopper', geo: { turns: 12, tubeRadius: 0.08 }, layer: 'apparatus' },
              { id: 'sb-coil-core', kind: 'cylinder', position: [2.95, 0.85, -0.05], rotation: [Math.PI / 2, 0, 0], scale: [0.22, 2.2, 0.22], material: 'ironCore', layer: 'apparatus' }
            );
            if (iLoopNow > 0.01) {
              vectors.push({
                id: 'sb-bvec',
                origin: [2.95, 0.85, 1.05],
                dir: [0, 0, -1],
                length: Math.min(2.2, 0.4 + iLoopNow * 4.5),
                accent: 'magnetic',
                label: '\\vec{B}',
                layer: 'fieldVectors',
              });
            }
          }
          if (s.includeCapacitor) {
            bodies.push(
              { id: 'sb-cap-top', kind: 'box', position: [-0.5, 2.35, -1.25], scale: [2.1, 0.12, 1.45], material: 'brushedAlu', layer: 'apparatus' },
              { id: 'sb-cap-bot', kind: 'box', position: [-0.5, 0.85, -1.25], scale: [2.1, 0.12, 1.45], material: 'brushedAlu', layer: 'apparatus' },
              { id: 'sb-cap-field', kind: 'box', position: [-0.5, 1.6, -1.25], scale: [1.9, 1.35, 1.28], material: 'translucent:electric', layer: 'fieldVectors' }
            );
            if (Math.abs(uCapNow) > 0.2) {
              vectors.push({
                id: 'sb-evec',
                origin: [-0.5, 2.2, -1.25],
                dir: [0, -1, 0],
                length: Math.min(1.25, Math.abs(uCapNow) / 14),
                accent: 'electric',
                label: '\\vec{E}',
                layer: 'fieldVectors',
              });
            }
            if (s.includeMillikan) {
              bodies.push({
                id: 'sb-droplet',
                kind: 'sphere',
                position: [-0.5, dropY, -1.25],
                scale: [0.14, 0.14, 0.14],
                material: 'glow:forceEl',
                layer: 'micro',
              });
            }
          }
          if (s.includeHallProbe) {
            bodies.push(
              { id: 'sb-hall-stick', kind: 'box', position: [2.95, 0.85, -1.7], scale: [0.3, 0.08, 1.05], material: 'accent:forceEl', layer: 'apparatus' },
              { id: 'sb-hall-tip', kind: 'box', position: [2.95, 0.85, -1.16], scale: [0.18, 0.1, 0.16], material: 'glow:magnetic', layer: 'apparatus' }
            );
          }
        }
      }

      const xMax = Math.max(4, t + 0.4);
      const xMin = Math.max(0, xMax - 6);

      return {
        experimentId: 'sandbox-circuit',
        time: t,
        bodies,
        vectors,
        trails,
        annotations: [
          { id: 'sb-ann-psu', position: [-3.3, 1.6, 1.35], title: `Labor-Netzgerät ($U_0 = ${s.voltageV}\\,\\text{V}$)`, detail: 'Gleichspannungsquelle speist das Schaltsteckbrett.' },
          { id: 'sb-ann-amp', position: [-1.85, 1.08, 1.35], title: 'Amperemeter (Reihe)', detail: `Gesamtstrom $I = ${(iLoopNow * 1000).toFixed(1).replace('.', ',')}\\,\\text{mA}$.` },
          { id: 'sb-ann-volt', position: [-3.25, 1.15, -1.25], title: 'Voltmeter (parallel)', detail: `Spannung $U = ${uCapNow.toFixed(2).replace('.', ',')}\\,\\text{V}$.` },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.5, 5.2, 9.6], target: [0, 0.9, 0] },
          { id: 'meters', label: 'Messgeräte', position: [-2.6, 2.8, 4.4], target: [-2.4, 0.7, 0.3] },
          ...(hasAnyCap
            ? [{ id: 'cap', label: 'Kondensator', position: [-0.5, 2.4, 2.4] as Vec3, target: [-0.5, 1.5, -1.25] as Vec3 }]
            : []),
          ...(hasAnyInductor
            ? [{ id: 'coil', label: 'Spule & Hall', position: [3.4, 2.2, 2.6] as Vec3, target: [2.95, 0.85, -0.5] as Vec3 }]
            : []),
        ],
        coordinateLegend: { xAxis: '+x: Steckbrett-Breite', yAxis: '+y: Aufbauhöhe', zAxis: '+z: Stromkreis-Tiefe' },
        view2D: {
          kind: 'schematic',
          title: '2D-DIN-Schaltplan (synchron zum 3D-Steckbrett)',
          topology: topo,
          voltageV: s.voltageV,
          resistanceOhm: s.resistanceOhm,
          resistance2Ohm: s.resistance2Ohm,
          capacitanceMf: s.capacitanceMf,
          inductanceH: s.inductanceH,
          switchClosed: s.switchClosed,
          hasC: hasAnyCap,
          hasL: hasAnyInductor,
          hasMillikan: hasAnyCap && s.includeMillikan,
          hasHall: hasAnyInductor && s.includeHallProbe,
          uCap: uCapNow,
          uR1: uR1Now,
          uR2: uR2Now,
          iLoop: iLoopNow,
          iBranch1: iBranch1Now,
          iBranch2: iBranch2Now,
          bMt: bCoilMt,
          ...(isCustom
            ? {
                customSlots: s.slots.map((sl, idx) => ({
                  slotLabel: sl.id,
                  kind: sl.kind,
                  valueText: formatSlotValue(sl),
                  uDropV: uSlots[idx],
                })),
                parallelSlot: {
                  kind: s.parallelSlot.kind,
                  valueText: formatSlotValue(s.parallelSlot),
                  currentMa: iBranch2Now * 1000,
                },
              }
            : {}),
        },
        plot: {
          title:
            topo === 'seriesR'
              ? 'Oszilloskop: Teilspannung U_2(t) & Strom I(t)'
              : topo === 'parallelR'
                ? 'Oszilloskop: Zweigspannung U(t) & Gesamtstrom I_ges(t)'
                : 'Oszilloskop: Lastspannung U_C(t) & Strom I(t)',
          xLabel: 'Zeit t [s]',
          yLabel: 'U [V] / 20·I [A]',
          xMin,
          xMax,
          yMin: -s.voltageV * 0.35,
          yMax: s.voltageV * 1.45,
          series: [
            { id: 'sb-u', label: 'Spannung U(t) [V]', accent: 'electric', points: histU },
            { id: 'sb-i', label: '20 · Strom I(t) [A]', accent: 'motion', points: histI },
          ],
        },
        readouts:
          topo === 'seriesR'
            ? [
                { label: 'Teilspannung $U_1$', value: uR1Now.toFixed(2).replace('.', ','), unit: 'V', accent: 'electric' },
                { label: 'Teilspannung $U_2$', value: uR2Now.toFixed(2).replace('.', ','), unit: 'V', accent: 'forceEl' },
                { label: 'Stromstärke $I$', value: (iLoopNow * 1000).toFixed(1).replace('.', ','), unit: 'mA', accent: 'motion' },
                { label: 'Gesamtwiderstand $R_{\\text{ges}}$', value: `${s.resistanceOhm + s.resistance2Ohm}`, unit: 'Ω', accent: 'neutral' },
              ]
            : topo === 'parallelR'
              ? [
                  { label: 'Zweigstrom $I_1$', value: (iBranch1Now * 1000).toFixed(1).replace('.', ','), unit: 'mA', accent: 'motion' },
                  { label: 'Zweigstrom $I_2$', value: (iBranch2Now * 1000).toFixed(1).replace('.', ','), unit: 'mA', accent: 'electric' },
                  { label: 'Gesamtstrom $I_{\\text{ges}}$', value: (iLoopNow * 1000).toFixed(1).replace('.', ','), unit: 'mA', accent: 'forceEl' },
                  { label: 'Ersatzwiderstand $R_{\\text{ges}}$', value: ((s.resistanceOhm * s.resistance2Ohm) / (s.resistanceOhm + s.resistance2Ohm)).toFixed(1).replace('.', ','), unit: 'Ω', accent: 'neutral' },
                ]
              : [
                  { label: isCustom ? 'Lastspannung $U_{\\text{C}}$' : 'Kondensator $U_{\\text{C}}$', value: uCapNow.toFixed(2).replace('.', ','), unit: 'V', accent: 'electric' },
                  { label: 'Gesamtstrom $I$', value: (iLoopNow * 1000).toFixed(1).replace('.', ','), unit: 'mA', accent: 'motion' },
                  { label: 'Spulenfeld $B$', value: bCoilMt.toFixed(0), unit: 'mT', accent: 'magnetic' },
                  { label: isCustom && s.parallelSlot.kind !== 'open' ? 'Parallelstrom $I_{\\text{D}}$' : 'Hall-Sonde $U_{\\text{H}}$', value: isCustom && s.parallelSlot.kind !== 'open' ? (iBranch2Now * 1000).toFixed(1).replace('.', ',') : hallUv.toFixed(2).replace('.', ','), unit: isCustom && s.parallelSlot.kind !== 'open' ? 'mA' : 'mV', accent: 'forceEl' },
                ],
        causalStepIndex: s.switchClosed ? 2 : 1,
        statusText:
          topo === 'custom'
            ? `Steckbrett-Eigenbau: A (${formatSlotValue(s.slots[0])}) → B (${formatSlotValue(s.slots[1])}) → C (${formatSlotValue(s.slots[2])})${s.parallelSlot.kind !== 'open' ? ` ∥ D (${formatSlotValue(s.parallelSlot)})` : ''}.`
            : topo === 'seriesR'
              ? `Reihenschaltung: $U_1 + U_2 = ${uR1Now.toFixed(2).replace('.', ',')}\\,\\text{V} + ${uR2Now.toFixed(2).replace('.', ',')}\\,\\text{V}$.`
              : topo === 'parallelR'
                ? `Parallelschaltung: $I_1 + I_2 = ${(iBranch1Now * 1000).toFixed(1).replace('.', ',')}\\,\\text{mA} + ${(iBranch2Now * 1000).toFixed(1).replace('.', ',')}\\,\\text{mA}$.`
                : `Steckbrett: ${s.includeCapacitor ? '$C$' : ''}${s.includeInductor ? ' + $L$' : ''}${s.includeMillikan ? ' + Millikan' : ''}${s.includeHallProbe ? ' + Hall-Sonde' : ''}.`,
        metrics: { uCapNow, uR1Now, uR2Now, iLoopNow, iBranch1Now, iBranch2Now, bCoilMt, hallUv },
      };
    },
  };
}
