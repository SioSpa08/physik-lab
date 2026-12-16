export type SandboxBenchMode = 'circuit' | 'optics' | 'mechanics';
export type CircuitTopology = 'custom' | 'rlc' | 'seriesR' | 'parallelR';
export type BreadboardPartKind = 'wire' | 'resistor' | 'capacitor' | 'inductor' | 'lamp' | 'diode' | 'led' | 'open';
export type OpticElementKind = 'grating' | 'double' | 'single' | 'none';
export type SourceWaveform = 'sine' | 'square' | 'triangle';

export interface BreadboardSlotSpec {
  id: 'A' | 'B' | 'C' | 'D';
  kind: BreadboardPartKind;
  /** Numeric value in component's natural unit: R/lamp in Ohm, C in mF, L in H, diode/led Vf in V */
  value: number;
}

export interface SandboxState {
  benchMode: SandboxBenchMode;
  circuitTopology: CircuitTopology;
  circuitPreset: string;
  voltageV: number;
  /** Source AC frequency in Hz (0 = pure DC source). */
  sourceFreqHz: number;
  /** AC generator waveform when sourceFreqHz > 0. */
  sourceWaveform: SourceWaveform;
  /** Free 2-node Voltmeter probe terminals (0 = GND, 1..4 = circuit nodes). */
  voltNodeA: number;
  voltNodeB: number;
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
  sourceFreqHz: 0,
  sourceWaveform: 'sine',
  voltNodeA: 4,
  voltNodeB: 0,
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
  if (kind === 'diode') return 0.7;
  if (kind === 'led') return 2.0;
  return 0;
}

export function formatSlotValue(slot: BreadboardSlotSpec): string {
  if (slot.kind === 'resistor') return `${Math.round(slot.value)} Ω`;
  if (slot.kind === 'lamp') return `${Math.round(slot.value)} Ω`;
  if (slot.kind === 'capacitor') return `${slot.value.toFixed(0)} mF`;
  if (slot.kind === 'inductor') return `${slot.value.toFixed(1)} H`;
  if (slot.kind === 'diode') return `Si (${slot.value.toFixed(1).replace('.', ',')} V)`;
  if (slot.kind === 'led') return `LED (${slot.value.toFixed(1).replace('.', ',')} V)`;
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
      sourceFreqHz: 0,
      sourceWaveform: 'sine',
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
    id: 'ac-rectifier-led',
    label: 'AC-Einweggleichrichter (Diode + $C$ + LED)',
    category: 'Halbleiter',
    patch: {
      benchMode: 'circuit',
      circuitTopology: 'custom',
      voltageV: 8,
      sourceFreqHz: 0.8,
      sourceWaveform: 'sine',
      switchClosed: true,
      includeMillikan: false,
      includeHallProbe: false,
      slots: [
        { id: 'A', kind: 'diode', value: 0.7 },
        { id: 'B', kind: 'resistor', value: 68 },
        { id: 'C', kind: 'capacitor', value: 8 },
      ],
      parallelSlot: { id: 'D', kind: 'led', value: 2.0 },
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
      sourceFreqHz: 0,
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
      sourceFreqHz: 0,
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
      sourceFreqHz: 0,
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
      sourceFreqHz: 0,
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
      sourceFreqHz: 0,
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
  if (expId === 'elec-pn-diode' || expId === 'app-led-diode' || expId === 'app-solar-led') {
    const p = SANDBOX_PRESETS.find((x) => x.id === 'ac-rectifier-led')!;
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

/** Validates and parses an imported JSON Workbench configuration cleanly. */
export function parseSandboxJson(raw: string): Partial<SandboxState> | null {
  try {
    const obj = JSON.parse(raw) as Partial<SandboxState>;
    if (!obj || typeof obj !== 'object') return null;
    const validParts = new Set<BreadboardPartKind>([
      'wire',
      'resistor',
      'capacitor',
      'inductor',
      'lamp',
      'diode',
      'led',
      'open',
    ]);
    const out: Partial<SandboxState> = {};
    if (obj.benchMode === 'circuit' || obj.benchMode === 'optics' || obj.benchMode === 'mechanics') {
      out.benchMode = obj.benchMode;
    }
    if (
      obj.circuitTopology === 'custom' ||
      obj.circuitTopology === 'rlc' ||
      obj.circuitTopology === 'seriesR' ||
      obj.circuitTopology === 'parallelR'
    ) {
      out.circuitTopology = obj.circuitTopology;
    }
    if (typeof obj.voltageV === 'number' && Number.isFinite(obj.voltageV)) {
      out.voltageV = Math.max(1, Math.min(24, obj.voltageV));
    }
    if (typeof obj.sourceFreqHz === 'number' && Number.isFinite(obj.sourceFreqHz)) {
      out.sourceFreqHz = Math.max(0, Math.min(5, obj.sourceFreqHz));
    }
    if (obj.sourceWaveform === 'sine' || obj.sourceWaveform === 'square' || obj.sourceWaveform === 'triangle') {
      out.sourceWaveform = obj.sourceWaveform;
    }
    if (typeof obj.voltNodeA === 'number' && obj.voltNodeA >= 0 && obj.voltNodeA <= 4) {
      out.voltNodeA = Math.round(obj.voltNodeA);
    }
    if (typeof obj.voltNodeB === 'number' && obj.voltNodeB >= 0 && obj.voltNodeB <= 4) {
      out.voltNodeB = Math.round(obj.voltNodeB);
    }
    if (typeof obj.resistanceOhm === 'number' && Number.isFinite(obj.resistanceOhm)) {
      out.resistanceOhm = Math.max(5, Math.min(500, obj.resistanceOhm));
    }
    if (typeof obj.resistance2Ohm === 'number' && Number.isFinite(obj.resistance2Ohm)) {
      out.resistance2Ohm = Math.max(5, Math.min(500, obj.resistance2Ohm));
    }
    if (typeof obj.capacitanceMf === 'number' && Number.isFinite(obj.capacitanceMf)) {
      out.capacitanceMf = Math.max(1, Math.min(50, obj.capacitanceMf));
    }
    if (typeof obj.inductanceH === 'number' && Number.isFinite(obj.inductanceH)) {
      out.inductanceH = Math.max(0.1, Math.min(10, obj.inductanceH));
    }
    if (typeof obj.switchClosed === 'boolean') out.switchClosed = obj.switchClosed;
    if (Array.isArray(obj.slots) && obj.slots.length === 3) {
      const ids: Array<'A' | 'B' | 'C'> = ['A', 'B', 'C'];
      const cleaned = obj.slots.map((sl, i) => {
        const k = validParts.has(sl?.kind as BreadboardPartKind) ? (sl.kind as BreadboardPartKind) : 'wire';
        const v = typeof sl?.value === 'number' && Number.isFinite(sl.value) ? sl.value : defaultValueForPart(k);
        return { id: ids[i], kind: k, value: v };
      }) as [BreadboardSlotSpec, BreadboardSlotSpec, BreadboardSlotSpec];
      out.slots = cleaned;
    }
    if (obj.parallelSlot && validParts.has(obj.parallelSlot.kind as BreadboardPartKind)) {
      const k = obj.parallelSlot.kind as BreadboardPartKind;
      const v =
        typeof obj.parallelSlot.value === 'number' && Number.isFinite(obj.parallelSlot.value)
          ? obj.parallelSlot.value
          : defaultValueForPart(k);
      out.parallelSlot = { id: 'D', kind: k, value: v };
    }
    return Object.keys(out).length > 0 ? out : null;
  } catch {
    return null;
  }
}
