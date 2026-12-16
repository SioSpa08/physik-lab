import type { AccentToken, MaterialToken } from '../../design/tokens';
import type { Expansion2DSpec } from './expansionTypes';

export type Vec3 = [number, number, number];

export type PrimitiveKind =
  | 'box'
  | 'sphere'
  | 'cylinder'
  | 'cone'
  | 'torus'
  | 'ring'
  | 'plane'
  | 'disc'
  | 'helix'
  | 'hollowCylinder'
  | 'apertureDisk'
  | 'dome';

export type VisualLayer =
  | 'apparatus'
  | 'housing'
  | 'micro'
  | 'forceVectors'
  | 'fieldVectors'
  | 'kinematicVectors'
  | 'trajectory'
  | 'measuring';

export interface AutoFadeSpec {
  /** World point that triggers smooth transparency when camera approaches */
  focusPoint: Vec3;
  /** Distance at which minimum opacity is reached */
  nearDist: number;
  /** Distance above which full normal opacity is kept */
  farDist: number;
  /** Target opacity (0.05..0.5) when zoomed in close */
  minOpacity: number;
}

export interface ProceduralGeometryParams {
  /** Helix: number of coil turns (default 7). */
  turns?: number;
  /** Helix / hollowCylinder / apertureDisk: tube or wall radius ratio. */
  tubeRadius?: number;
  /** hollowCylinder / apertureDisk: inner hole radius ratio (0..0.95). */
  innerRadius?: number;
  /** dome: vertical sweep fraction (0.5 = hemisphere). */
  arc?: number;
  /** hollowCylinder: true creates a 220-deg cutaway shell so internal glowing filaments are visible! */
  cutaway?: boolean;
}

export interface SceneBody3D {
  id: string;
  kind: PrimitiveKind;
  position: Vec3;
  rotation?: Vec3;
  scale: Vec3;
  /** Either a central MaterialToken OR overridden by a physical optical wavelength in nm. */
  material: MaterialToken;
  spectralNm?: number;
  castShadow?: boolean;
  /** Optional procedural parameters for helix, hollowCylinder, apertureDisk, dome. */
  geo?: ProceduralGeometryParams;
  /** Optional non-colliding tag for automated anti-clipping verification. */
  clearanceGroup?: string;
  /** Optional visibility layer for granular toggle & detail-level control. */
  layer?: VisualLayer;
  /** Optional proximity-based automatic cutaway transparency when zooming close. */
  autoFade?: AutoFadeSpec;
  /** Optional fixed opacity multiplier (0.05..1) resolved via central MaterialRegistry. */
  opacity?: number;
}

export interface Vector3D {
  id: string;
  origin: Vec3;
  dir: Vec3;
  length: number;
  accent: AccentToken;
  /** LaTeX label rendered near the arrow when vector labels are enabled (e.g. `\\vec{F}_{\\text{el}}`). */
  label?: string;
  layer?: 'forceVectors' | 'fieldVectors' | 'kinematicVectors';
  /** If true, only shown at `maximal` detail level (or when explicitly enabled). */
  detailOnly?: boolean;
  /** Plain-German explanation ("Warum wirkt dieser Vektor?") shown when clicking the arrow or label. */
  description?: string;
  /** Optional KaTeX formula associated with this vector. */
  formula?: string;
  /** Optional formatted instantaneous magnitude & unit (e.g. `1,60 · 10⁻¹⁵ N`). */
  magnitudeText?: string;
  /** Relative arrow thickness multiplier (default 1.0; use 0.72 for subtle field grids). */
  thickness?: number;
}

export interface Trail3D {
  id: string;
  points: Vec3[];
  accent: AccentToken;
  spectralNm?: number;
  layer?: 'trajectory' | 'fieldVectors' | 'measuring';
  detailOnly?: boolean;
}

export interface WaveSurface3D {
  gridX: number;
  gridZ: number;
  width: number;
  depth: number;
  /** Flat array of gridX * gridZ heights y (and signed amplitude for coloring). */
  heights: number[];
  yOffset?: number;
}

export interface Annotation3D {
  id: string;
  position: Vec3;
  title: string;
  detail: string;
  /** Optional preset camera ID jumped to when clicking this annotation pin. */
  focusPresetId?: string;
}

export interface CameraPreset3D {
  id: string;
  label: string;
  position: Vec3;
  target: Vec3;
  /** When set, camera smoothly tracks this 3D body's live position instead of staying static */
  followBodyId?: string;
  /** Camera offset relative to the followed body */
  followOffset?: Vec3;
}

export type View2DSpec =
  | {
      kind: 'nuclide';
      title: string;
      selectedZ: number;
      selectedN: number;
      nuclideLabel: string;
      bindPerNucMeV: number;
      massDefectU: number;
    }
  | {
      kind: 'termScheme';
      title: string;
      nUpper: number;
      nLower: number;
      mode: 'emission' | 'absorption';
      lambdaNm: number;
      deltaEEv: number;
      ionized: boolean;
    }
  | {
      kind: 'waveTopDown';
      title: string;
      gridX: number;
      gridZ: number;
      heights: number[];
      modeLabel: string;
      wavelength: number;
      hasRefractionStep?: boolean;
      phaseRad?: number;
      damping?: number;
      modeOverride?: 'doubleSlit' | 'parabolic';
      splash?: { x: number; y: number } | null;
    }
  | {
      kind: 'fieldCut';
      title: string;
      variant: 'dipoles' | 'capacitor';
      charges?: Array<{ x: number; y: number; q: number }>;
      capacitor?: {
        dMm: number;
        uV: number;
        insertFrac: number;
        epsR: number;
        seriesLayer: boolean;
        eFieldVpm: number;
      };
    }
  | {
      kind: 'schematic';
      title: string;
      topology?: 'rlc' | 'seriesR' | 'parallelR' | 'custom';
      voltageV: number;
      resistanceOhm: number;
      resistance2Ohm?: number;
      capacitanceMf: number;
      inductanceH: number;
      switchClosed: boolean;
      hasC: boolean;
      hasL: boolean;
      hasMillikan: boolean;
      hasHall: boolean;
      uCap: number;
      uR1?: number;
      uR2?: number;
      iLoop: number;
      iBranch1?: number;
      iBranch2?: number;
      bMt: number;
      customSlots?: Array<{
        slotLabel: string;
        kind: string;
        valueText: string;
        uDropV: number;
      }>;
      parallelSlot?: {
        kind: string;
        valueText: string;
        currentMa: number;
      };
    }
  | {
      kind: 'screenPattern';
      title: string;
      lambdaNm: number;
      intensities: number[];
      xRangeMm: number;
      whiteLight?: boolean;
      ringsCm?: [number, number];
      subtitle?: string;
    }
  | {
      kind: 'lightClock';
      title: string;
      beta: number;
      gamma: number;
      frame: 'lab' | 'ship';
      /** Normalized height 0..1 of the stationary clock's photon */
      yRestNorm: number;
      /** Normalized height 0..1 of the moving clock's photon */
      yMovNorm: number;
      /** Moving photon half-trip progress (0..2+) in current sweep */
      halfTripsMov: number;
      /** Resting photon half-trip progress in current sweep */
      halfTripsRest: number;
      /** Normalized sweep fraction 0..1 of the moving clock */
      sweepFrac: number;
    }
  | {
      kind: 'minkowski';
      title: string;
      beta: number;
      gamma: number;
      /** Event A & B in lab frame (x in ls, ct in ls) */
      eventA: [number, number];
      eventB: [number, number];
      /** Current animation ct level */
      ctNow: number;
    }
  | {
      kind: 'vectorDiagram';
      title: string;
      variant: 'incline' | 'throw' | 'coriolis';
      incline?: {
        angleDeg: number;
        fg: number;
        fh: number;
        fn: number;
        fr: number;
        mu: number;
        sliding: boolean;
      };
      throwData?: {
        h0: number;
        v0: number;
        angleDeg: number;
        xNow: number;
        yNow: number;
        vx: number;
        vy: number;
        apexY: number;
        points: Array<[number, number]>;
      };
      coriolis?: {
        omega: number;
        discAngle: number;
        ballX: number;
        ballZ: number;
        inertialPts: Array<[number, number]>;
        rotPts: Array<[number, number]>;
      };
    }
  | {
      kind: 'rayOptics';
      title: string;
      variant: 'thinFilm' | 'machZehnder' | 'compton';
      thinFilm?: {
        thicknessNm: number;
        nFilm: number;
        nSub: number;
        angleDeg: number;
        betaDeg: number;
        lambdaNm: number;
        reflectance: number;
        phaseJumps: number;
        deltaSOptNm: number;
      };
      machZehnder?: {
        whichWay: boolean;
        phaseShiftDeg: number;
        pD1: number;
        pD2: number;
        photonPhase: number;
      };
      compton?: {
        thetaDeg: number;
        phiDeg: number;
        lambdaPm: number;
        lambdaPrimePm: number;
        deltaLambdaPm: number;
        eRecKev: number;
      };
    }
  | {
      kind: 'phasorOsc';
      title: string;
      variant: 'pendulum' | 'pohl' | 'coupled';
      pendulum?: {
        phaseRad: number;
        amp: number;
        omega: number;
        periodT: number;
        yNorm: number;
      };
      pohl?: {
        drivePhaseRad: number;
        phaseLagRad: number;
        ampNorm: number;
        eta: number;
        damp: number;
      };
      coupled?: {
        y1: number;
        y2: number;
        hist1: Array<[number, number]>;
        hist2: Array<[number, number]>;
        tBeat: number;
      };
    }
  | {
      kind: 'quantumWave';
      title: string;
      variant: 'well' | 'tunnel';
      well?: {
        n: number;
        widthNm: number;
        eEv: number;
        e1Ev: number;
        phase: number;
      };
      tunnel?: {
        energyEv: number;
        barrierEv: number;
        widthNm: number;
        transmission: number;
        phase: number;
      };
    }
  | {
      kind: 'beamCrossSection';
      title: string;
      variant: 'braun' | 'massSpec' | 'rutherford' | 'muons';
      braun?: {
        uAccel: number;
        uDeflect: number;
        plateDCm: number;
        plateLenCm: number;
        screenDistCm: number;
        yEndCm: number;
        yScreenCm: number;
        collided: boolean;
        heaterOn: boolean;
      };
      massSpec?: {
        vWien: number;
        eKvM: number;
        b1Mt: number;
        b2Mt: number;
        isotopes: Array<{ label: string; rM: number; accent: AccentToken }>;
      };
      rutherford?: {
        impactFm: number;
        thetaDeg: number;
        alphaMeV: number;
        targetZ: number;
        rMinFm: number;
      };
      muons?: {
        beta: number;
        gamma: number;
        altitudeKm: number;
        hContractedKm: number;
        survRel: number;
        survClassic: number;
        prog: number;
      };
    }
  | {
      kind: 'application2D';
      title: string;
      variant:
        | 'anc'
        | 'emWave3D'
        | 'inductionCooktop'
        | 'iceBrake'
        | 'crumpleZone'
        | 'gpsRelativity'
        | 'solarLed'
        | 'mriPet';
      anc?: {
        freqHz: number;
        phaseDeg: number;
        effPhaseDeg: number;
        gain: number;
        latencyMs: number;
        ancOn: boolean;
        reductionDb: number;
        residualRatio: number;
        time: number;
      };
      emWave3D?: {
        polMode: 'linear' | 'circular' | 'elliptical' | 'packet';
        polAngleDeg: number;
        phaseLagDeg: number;
        lambdaNm: number;
        hasPolarizer: boolean;
        polarizerAngleDeg: number;
        transmittedFrac: number;
        time: number;
      };
      inductionCooktop?: {
        mode: 'cooktop' | 'iceBrake';
        materialLabel: string;
        freqKhz: number;
        powerW: number;
        tempC: number;
        skinDepthMm: number;
        brakingForceKn: number;
        trainKmh: number;
        time: number;
      };
      iceBrake?: {
        v0Kmh: number;
        vNowKmh: number;
        bTesla: number;
        airGapMm: number;
        fEddyKn: number;
        fMechKn: number;
        aMs2: number;
        sBrakeM: number;
        tBrakeS: number;
        railTempC: number;
        handoverActive: boolean;
        stopped: boolean;
        time: number;
      };
      crumpleZone?: {
        v0Kmh: number;
        massKg: number;
        stopDistM: number;
        hasAirbag: boolean;
        impulseNs: number;
        peakG: number;
        avgForceKn: number;
        durationMs: number;
        impactProgress: number;
      };
      gpsRelativity?: {
        altitudeKm: number;
        srtUsDay: number;
        artUsDay: number;
        netUsDay: number;
        driftKmDay: number;
        correctionOn: boolean;
      };
      solarLed?: {
        deviceMode: 'solar' | 'led';
        materialLabel: string;
        bandgapEv: number;
        photonEv: number;
        lambdaNm: number;
        forwardV: number;
        thresholdV: number;
        efficiencyPct: number;
        currentMa: number;
        time: number;
      };
      mriPet?: {
        modality: 'pet' | 'mrt';
        hotspotX: number;
        hotspotZ: number;
        tofPs: number;
        b0Tesla: number;
        larmorMhz: number;
        rfMhz: number;
        resonanceScore: number;
        lorAngles: number[];
        time: number;
      };
    }
  | {
      kind: 'foundation2D';
      title: string;
      variant: 'magnet' | 'current' | 'circuit2d' | 'opticsLens';
      magnet?: {
        setup: 'bar' | 'horseshoe' | 'attract' | 'repel';
        strength: number;
        showCompass: boolean;
        showFilings: boolean;
        showFieldLines: boolean;
        sepFrac: number;
        probeX: number;
        probeY: number;
        probeActive?: boolean;
        bProbeMt: number;
        bProbeAngleDeg?: number;
      };
      current?: {
        topology: 'single' | 'series' | 'parallel';
        voltageV: number;
        r1Ohm: number;
        r2Ohm: number;
        shortCircuit: boolean;
        fuseBlown: boolean;
        wireTempC: number;
        iTotalA: number;
        i1A: number;
        i2A: number;
        uMidV: number;
        showConventional: boolean;
        time: number;
      };
      circuit2d?: {
        preset: 'lamp' | 'divider' | 'ammeterWrong' | 'voltmeterWrong';
        voltageV: number;
        rLoadOhm: number;
        rAuxOhm: number;
        switchClosed: boolean;
        fuseBlown: boolean;
        iCircuitA: number;
        uLoadV: number;
        faultKind: 'ok' | 'short' | 'open';
        time: number;
      };
      opticsLens?: {
        lensKind: 'convex' | 'concave' | 'prism';
        focalCm: number;
        objDistCm: number;
        objHeightCm: number;
        imgDistCm: number;
        imgHeightCm: number;
        magnification: number;
        virtual: boolean;
        atFocus: boolean;
        nGlass: number;
        incidenceDeg: number;
      };
    }
  | {
      kind: 'science2D';
      title: string;
      variant:
        | 'idealGas'
        | 'carBrake'
        | 'heatPump'
        | 'greenhouse'
        | 'pvProcess'
        | 'blackbody'
        | 'rocket'
        | 'hrd'
        | 'redshift'
        | 'blackhole'
        | 'hohmann'
        | 'airfoil'
        | 'aircraftRto';
      idealGas?: {
        tempK: number;
        volFrac: number;
        pressureKpa: number;
        vRmsMs: number;
        particles: Array<{ x: number; y: number; vx: number; vy: number }>;
      };
      carBrake?: {
        driveMode: 'accelBrake' | 'emergency' | 'pass';
        roadSurface: 'dry' | 'wet' | 'ice';
        pedalPct: number;
        v0Kmh: number;
        vNowKmh: number;
        aMs2: number;
        fDriveKn: number;
        fDragKn: number;
        fBrakeKn: number;
        massKg: number;
        regenMode: boolean;
        discTempC: number;
        fadingFrac: number;
        sBrakeM: number;
        tBrakeS: number;
        eHeatKj: number;
        eRegenKj: number;
        wheelAngle: number;
        pitchDeg: number;
        stopped: boolean;
        time: number;
      };
      heatPump?: {
        tColdC: number;
        tHotC: number;
        copCarnot: number;
        copReal: number;
        qInKw: number;
        wElKw: number;
        qOutKw: number;
        cyclePhase: number;
      };
      greenhouse?: {
        co2Ppm: number;
        albedo: number;
        solarWm2: number;
        tNoAtmC: number;
        tSurfC: number;
        absorbedIrFrac: number;
        netForcingWm2: number;
        time: number;
      };
      pvProcess?: {
        process: 'isobar' | 'isochor' | 'isotherm' | 'adiabat';
        p1Kpa: number;
        v1L: number;
        p2Kpa: number;
        v2L: number;
        t1K: number;
        t2K: number;
        workJ: number;
        heatJ: number;
        deltaUJ: number;
        kappa: number;
        curvePts: Array<[number, number]>;
      };
      blackbody?: {
        tempK: number;
        lambdaPeakNm: number;
        powerMWm2: number;
        showClassical: boolean;
        planckPts: Array<[number, number]>;
        rjPts: Array<[number, number]>;
      };
      rocket?: {
        altKm: number;
        vMs: number;
        aMs2: number;
        massT: number;
        m0T: number;
        dryMassT: number;
        stage: 1 | 2 | 3;
        maxQKpa: number;
        qNowKpa: number;
        deltaVMs: number;
        burnedOut: boolean;
        time: number;
      };
      hrd?: {
        massSolar: number;
        tempK: number;
        lumSolar: number;
        radiusSolar: number;
        spectralClass: string;
        stageLabel: string;
      };
      redshift?: {
        distMpc: number;
        h0: number;
        vKms: number;
        zRedshift: number;
        lambdaObsNm: number;
      };
      blackhole?: {
        massSolar: number;
        rsKm: number;
        impactRs: number;
        deflectDeg: number;
        captured: boolean;
        einsteinRingArcsec: number;
        time: number;
      };
      hohmann?: {
        target: 'mars' | 'moon' | 'geo';
        r1Rel: number;
        r2Rel: number;
        dv1Kms: number;
        dv2Kms: number;
        vCirc1Kms: number;
        vEsc1Kms: number;
        transferDays: number;
        phaseFrac: number;
        targetLabel: string;
        time: number;
      };
      airfoil?: {
        appMode: 'lab' | 'glider' | 'airliner' | 'jet';
        alphaDeg: number;
        windDirDeg: number;
        alphaEffDeg: number;
        alphaCrit: number;
        vMs: number;
        chordM: number;
        spanM: number;
        wingAreaM2: number;
        aspectRatio: number;
        altitudeKm: number;
        mach: number;
        compressionRatio: number;
        stagnationTempC: number;
        flapsDeg: number;
        cL: number;
        cD: number;
        liftKn: number;
        dragKn: number;
        glideRatio: number;
        stalled: boolean;
        camber: number;
        visMode?: 'dye' | 'vorticity' | 'speed' | 'pressure';
        turbulence?: number;
        vUpperMs: number;
        vLowerMs: number;
        deltaPPa: number;
        time: number;
      };
      aircraftRto?: {
        flightMode: 'takeoff' | 'rto' | 'landing';
        phase: 'roll' | 'rotate' | 'climb' | 'abort' | 'approach' | 'flare' | 'rollout' | 'stopped' | 'overrun';
        aircraft: 'c172' | 'a320' | 'b737' | 'a350' | 'b747';
        aircraftLabel: string;
        headwindKts: number;
        surface: 'dry' | 'wet' | 'ice';
        flapsDeg: number;
        throttlePct: number;
        vStallKts: number;
        v1Kts: number;
        vRKts: number;
        v2Kts: number;
        vNowKts: number;
        vGroundKts: number;
        altM: number;
        pitchDeg: number;
        climbFpm: number;
        runwayM: number;
        usedM: number;
        brakeTempC: number;
        fLiftKn: number;
        fWeightKn: number;
        fThrustKn: number;
        fBrakeKn: number;
        fDragKn?: number;
        touchdownTime?: number;
        reverserOn: boolean;
        spoilersOn: boolean;
        overrun: boolean;
        stopped: boolean;
        time: number;
      };
    }
  | Expansion2DSpec;

export interface StatusBadgeSpec {
  label: string;
  detail?: string;
  tone: 'neutral' | 'ok' | 'warn' | 'alert';
}

export interface DerivativeChannel {
  title: string;
  yLabel: string;
  yMin: number;
  yMax: number;
  accent: AccentToken;
  points: Array<[number, number]>;
  currentValue?: string;
}

export interface DerivativeCascadeSpec {
  title?: string;
  xLabel: string;
  xMin: number;
  xMax: number;
  cursorX?: number;
  channels: DerivativeChannel[];
}

export interface PlotSeries2D {
  id: string;
  label: string;
  accent: AccentToken;
  /** [x, y] pairs (either time-series or spatial curve). */
  points: Array<[number, number]>;
}

export interface Plot2DConfig {
  title: string;
  xLabel: string;
  yLabel: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  series: PlotSeries2D[];
  /** Optional vertical highlight marker (e.g. current time or resonance frequency). */
  cursorX?: number;
  /** Optional bar chart values instead of line curves (e.g. Energy / Momentum conservation). */
  bars?: Array<{ label: string; value: number; max: number; accent: AccentToken }>;
}

export interface TelemetryReadout {
  label: string;
  value: string;
  unit: string;
  accent?: AccentToken;
}

/**
 * STRICT INTERFACE CONTRACT between src/physics/ and src/render3d/ + src/vis2d/.
 * Physics engines ONLY emit this pure data snapshot; Three.js and Canvas 2D ONLY render it.
 */
export interface ExperimentSnapshot {
  experimentId: string;
  time: number;
  bodies: SceneBody3D[];
  vectors: Vector3D[];
  trails: Trail3D[];
  waveSurface?: WaveSurface3D;
  /** Optional 3D component callout pins (shown clearly on close-up zoom / toggle). */
  annotations?: Annotation3D[];
  /** Optional camera focus viewpoints (e.g. Gesamt, Glühkathode Detail, Ablenkplatten). */
  cameraPresets?: CameraPreset3D[];
  /** Optional native 2D precision representation (Nuklidkarte, Termschema, Schaltplan, 2D-Schnitt). */
  view2D?: View2DSpec;
  /** Hint for which stage view is preferred initially ('3d' default). */
  defaultView?: '3d' | '2d';
  /** When true, this experiment is natively 2D-only (hides 3D switcher & 3D controls completely — zero placeholder boxes!). */
  only2D?: boolean;
  /** Optional concise pointer interaction hint rendered in the 2D stage corner (e.g. 'Ziehen: Winkel α'). */
  interactive2DHint?: string;
  /** Optional coordinate axis legend displayed in the viewport corner. */
  coordinateLegend?: {
    xAxis: string;
    yAxis: string;
    zAxis?: string;
  };
  plot: Plot2DConfig;
  /** Optional vertical top-to-bottom stacked derivative cascade (e.g. s -> v -> a, y -> v -> a, h -> v -> a -> m). */
  derivativeCascade?: DerivativeCascadeSpec;
  /** Optional live proof / state badge shown ONLY when a genuine threshold, equilibrium, or fault exists. */
  statusBadge?: StatusBadgeSpec;
  /** Optional run workflow hint ('run' displays prominent Start/Trigger + Reset controls with validation). */
  workflowMode?: 'live' | 'run';
  workflowActionLabel?: string;
  /** Optional physical input validation warning (shown cleanly when parameter combination is unphysical). */
  validationError?: string;
  readouts: TelemetryReadout[];
  /** Zero-based index of the currently active causal-chain step ("Ablauf verstehen"). */
  causalStepIndex: number;
  statusText: string;
  /** Numerical goal metrics evaluated by the separate Lehrmodus missions. */
  metrics: Record<string, number>;
}

export interface ParamDef {
  key: string;
  label: string;
  unit: string;
  kind: 'range' | 'select' | 'toggle';
  min?: number;
  max?: number;
  step?: number;
  defaultValue: number | string | boolean;
  options?: Array<{ value: string; label: string }>;
  /** Optional condition to show this parameter only in matching sub-modes. */
  visibleWhen?: Record<string, string | boolean | Array<string | boolean>>;
}

export type ParamValues = Record<string, number | string | boolean>;

export interface Pointer2DEvent {
  type: 'down' | 'move' | 'up';
  normX: number;
  normY: number;
  dragging: boolean;
}

export interface ExperimentRuntime {
  reset(params: ParamValues): void;
  step(dt: number, params: ParamValues): void;
  snapshot(params: ParamValues): ExperimentSnapshot;
  /** Optional pure-math 2D canvas pointer handler for direct manual manipulation (drag airfoil, move probe, click switch). */
  onPointer2D?: (ev: Pointer2DEvent, params: ParamValues) => ParamValues | undefined;
}
