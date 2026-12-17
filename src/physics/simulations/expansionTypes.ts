/**
 * Strongly-typed 2D precision view contracts for the 41 expansion modules
 * (domains 1–11 + 5 Cross-Domain Capstone Missions).
 * Pure data structures only — ZERO Three.js or DOM imports.
 */
export type Expansion2DSpec = {
  kind: 'expansion2D';
  title: string;
  variant:
    | 'rotation2d'
    | 'looping'
    | 'gravFunnel2d'
    | 'kirchhoff'
    | 'rlcAc'
    | 'bldcPhasor'
    | 'emLens2d'
    | 'fourier'
    | 'fiberOptics'
    | 'opticalInst'
    | 'brewster2d'
    | 'cloudChamber'
    | 'standardModel'
    | 'stmScan'
    | 'bb84'
    | 'spectroscopy'
    | 'entropy'
    | 'phaseDiagram'
    | 'heatTransfer'
    | 'exoplanet2d'
    | 'swingbyLagrange'
    | 'tidesRoche'
    | 'supersonic'
    | 'flightStability'
    | 'turbofanTs'
    | 'venturi'
    | 'reynolds'
    | 'archimedes'
    | 'magnus2d'
    | 'pnDiode'
    | 'transistor'
    | 'nyquist'
    | 'pidLoop'
    | 'capLigo'
    | 'capAurora2d'
    | 'capReentry'
    | 'capCern'
    | 'capEvPowertrain'
    | 'capTrain'
    | 'capCarHighway'
    | 'capPowergrid'
    | 'capRocketOrbit'
    | 'capWindTurbine2d'
    | 'capClimateAlbedo'
    | 'capMedicalImaging'
    | 'foundOhmWater'
    | 'foundForces2d'
    | 'foundLever2d'
    | 'foundEnergySkate2d'
    | 'foundWaveBasics2d'
    | 'foundHeatCond2d';
  // 1. Mechanik
  rotation2d?: {
    mode: 'pirouette' | 'race';
    armRadiusM: number;
    omegaRadS: number;
    inertiaKgM2: number;
    angMomentumJs: number;
    eRotJ: number;
    raceDistM: [number, number, number]; // solid sphere, solid cylinder, hollow ring
    raceLabels: [string, string, string];
    slopeDeg: number;
    time: number;
  };
  looping?: {
    startHeightR: number;
    radiusM: number;
    muRoll: number;
    thetaRad: number;
    carX: number;
    carY: number;
    vMs: number;
    fNormalN: number;
    fGravityN: number;
    ePotJ: number;
    eKinJ: number;
    eLossJ: number;
    eTotalJ: number;
    detached: boolean;
    loopOk: boolean;
  };
  gravFunnel2d?: {
    body: 'earth' | 'moon' | 'mars';
    rRatio: number;
    vRatioEsc: number;
    ePotMJ: number;
    eKinMJ: number;
    vEscKms: number;
    escaped: boolean;
  };
  // 2. E&M
  kirchhoff?: {
    mode: 'divider' | 'wheatstone';
    u0V: number;
    r1: number;
    r2: number;
    r3: number;
    r4: number;
    rLoad: number;
    loadConnected: boolean;
    uOutV: number;
    uBridgeV: number;
    iTotalMa: number;
    iBranch1Ma: number;
    iBranch2Ma: number;
    balanced: boolean;
    time: number;
  };
  rlcAc?: {
    freqHz: number;
    fResHz: number;
    rOhm: number;
    lMh: number;
    cUf: number;
    u0V: number;
    zOhm: number;
    xL: number;
    xC: number;
    phiDeg: number;
    i0Ma: number;
    filterMode: 'band' | 'lowpass' | 'highpass';
    gainDb: number;
    time: number;
  };
  bldcPhasor?: {
    freqHz: number;
    slipPct: number;
    polePairs: number;
    thetaFieldRad: number;
    thetaRotorRad: number;
    iA: number;
    iB: number;
    iC: number;
    torqueNm: number;
    rpmSync: number;
    rpmRotor: number;
  };
  emLens2d?: {
    uAccelKv: number;
    coilCurrentA: number;
    focalMm: number;
    lambdaPm: number;
    resolutionNm: number;
    rayY: number[];
    focused: boolean;
  };
  // 3. Wellen & Optik
  fourier?: {
    preset: 'custom' | 'square' | 'sawtooth' | 'triangle' | 'pipeOpen' | 'pipeClosed';
    f0Hz: number;
    harmonics: number[]; // amplitudes a1..a7
    audioOn: boolean;
    time: number;
  };
  fiberOptics?: {
    nCore: number;
    nClad: number;
    angleIncDeg: number;
    critAngleDeg: number;
    isTir: boolean;
    bounces: number;
    modalDispNsKm: number;
    numericalAperture: number;
    time?: number;
  };
  opticalInst?: {
    mode: 'rayleigh' | 'telescope' | 'microscope';
    apertureMm: number;
    lambdaNm: number;
    starSepArcsec: number;
    rayleighArcsec: number;
    resolved: boolean;
    fObjMm: number;
    fEyeMm: number;
    magnification: number;
  };
  brewster2d?: {
    n2: number;
    incDeg: number;
    refrDeg: number;
    brewsterDeg: number;
    rPar: number;
    rPerp: number;
    atBrewster: boolean;
  };
  // 4. Quanten, Atom & Kern
  cloudChamber?: {
    bTesla: number;
    eventKind: 'pair' | 'alphaBeta' | 'muon';
    rulerRadiusCm: number;
    caliperXCm?: number;
    caliperYCm?: number;
    tracks: Array<{
      label: string;
      charge: number;
      rCm: number;
      pMeVc: number;
      accent: 'electric' | 'magnetic' | 'lorentz' | 'motion';
      pts: Array<[number, number]>;
    }>;
    measuredPMeVc: number;
  };
  standardModel?: {
    reaction: 'betaMinus' | 'betaPlus' | 'electronCapture' | 'pairAnnih' | 'invalid';
    chargeBefore: number;
    chargeAfter: number;
    baryonBefore: number;
    baryonAfter: number;
    leptonBefore: number;
    leptonAfter: number;
    valid: boolean;
    mediator: string;
    time: number;
  };
  stmScan?: {
    tipHeightNm: number;
    biasV: number;
    constCurrent: boolean;
    scanX: number;
    currentNa: number;
    profile: Array<[number, number]>;
    atoms: Array<[number, number]>;
  };
  bb84?: {
    eveActive: boolean;
    qberPct: number;
    siftedCount: number;
    compromised: boolean;
    bits: Array<{
      aBit: number;
      aBasis: '+' | '×';
      eBasis?: '+' | '×';
      bBasis: '+' | '×';
      bBit: number;
      matchBasis: boolean;
      error: boolean;
    }>;
  };
  spectroscopy?: {
    mode: 'emission' | 'absorption' | 'mystery';
    element: 'H' | 'He' | 'Na' | 'Hg' | 'Sun';
    guess: 'H' | 'He' | 'Na' | 'Hg';
    linesNm: number[];
    mysterySolved: boolean;
  };
  // 5. Thermo
  entropy?: {
    gateOpen: boolean;
    demonActive: boolean;
    nLeft: number;
    nRight: number;
    nTotal: number;
    sEntropyKb: number;
    sMaxKb: number;
    tLeftK: number;
    tRightK: number;
    particles: Array<{ x: number; y: number; hot: boolean }>;
  };
  phaseDiagram?: {
    substance: 'water' | 'co2';
    tempC: number;
    pressBar: number;
    phase: 'solid' | 'liquid' | 'gas' | 'supercritical';
    tripleT: number;
    tripleP: number;
    critT: number;
    critP: number;
    boilAtP: number;
    time: number;
  };
  heatTransfer?: {
    tInC: number;
    tOutC: number;
    wallCm: number;
    insulCm: number;
    wallType: 'brick' | 'concrete' | 'wood';
    thermalBridge: boolean;
    uValue: number;
    heatFluxWm2: number;
    lossWatt100m2: number;
    tInterfaceC: number;
  };
  // 6. Astro
  exoplanet2d?: {
    inclinationDeg: number;
    planetRadiusRe: number;
    planetMassMj: number;
    periodDays: number;
    transitDepthPpm: number;
    rvAmpMs: number;
    hasTransit: boolean;
    phase: number;
    lightCurve: Array<[number, number]>;
    rvCurve: Array<[number, number]>;
  };
  swingbyLagrange?: {
    mode: 'swingby' | 'lagrange';
    approachKm: number;
    vInKms: number;
    vOutKms: number;
    deltaVKms: number;
    frame: 'sun' | 'planet';
    selectedL: 1 | 2 | 3 | 4 | 5;
    trajPts: Array<[number, number]>;
    time: number;
  };
  tidesRoche?: {
    distRe: number;
    rocheRe: number;
    tidalAccelMmS2: number;
    disrupted: boolean;
    moonAngleRad: number;
    time: number;
  };
  // 7. Aero
  supersonic?: {
    mach: number;
    wingType: 'straight' | 'swept' | 'delta';
    machAngleDeg: number;
    cdWave: number;
    shockStrength: number;
    regime: 'subsonic' | 'transonic' | 'supersonic';
    time: number;
  };
  flightStability?: {
    cgPctMac: number;
    npPctMac: number;
    staticMarginPct: number;
    trimDeg: number;
    pitchDeg: number;
    pitchRateDegS: number;
    stable: boolean;
    time: number;
  };
  turbofanTs?: {
    engineType?: 'turbofan' | 'turbojet' | 'turboprop' | 'ramjet' | 'scramjet';
    bypassRatio: number;
    throttlePct: number;
    pressureRatio: number;
    thrustKn: number;
    tsfc: number;
    tCombK: number;
    vExitMs: number;
    vInMs: number;
    fanAngle?: number;
    activeStage?: number;
    vCoreExit?: number;
    vBypassExit?: number;
    mCore?: number;
    mBypass?: number;
  };
  // 8. Fluid
  venturi?: {
    d1Cm: number;
    d2Cm: number;
    flowLps: number;
    v1Ms: number;
    v2Ms: number;
    p1Kpa: number;
    p2Kpa: number;
    deltaPKpa: number;
    cavitation: boolean;
    time: number;
  };
  reynolds?: {
    shape: 'sphere' | 'cylinder' | 'plate' | 'airfoil';
    vMs: number;
    viscosityMul: number;
    reNumber: number;
    cw: number;
    dragN: number;
    turbulent: boolean;
    time: number;
  };
  archimedes?: {
    mode: 'block' | 'submarine';
    bodyDensity: number;
    fluidDensity: number;
    ballastPct: number;
    depthM: number;
    fBuoyKn: number;
    fWeightKn: number;
    hydroPressBar: number;
    state: 'floating' | 'neutral' | 'sinking';
    submergedFrac: number;
    tiltRad?: number;
    xOffsetM?: number;
    ySurfaceM?: number;
    buoyancyOffsetX?: number;
    splashEnergy?: number;
    time: number;
  };
  magnus2d?: {
    vMs: number;
    spinRpm: number;
    fMagnusN: number;
    deflectM: number;
    pts: Array<[number, number]>;
    time: number;
  };
  // 9. Elec
  pnDiode?: {
    mode: 'diode' | 'rectifier';
    biasV: number;
    dopingRel: number;
    capUf: number;
    depletionNm: number;
    currentMa: number;
    rippleV: number;
    conducting: boolean;
    time: number;
  };
  transistor?: {
    mode: 'amp' | 'nand';
    vGateV: number;
    vInA: boolean;
    vInB: boolean;
    rLoadOhm: number;
    vSupplyV: number;
    iDrainMa: number;
    vOutV: number;
    gain: number;
    region: 'cutoff' | 'active' | 'saturation';
    nandOut: boolean;
    time: number;
  };
  nyquist?: {
    fSigHz: number;
    fSampleHz: number;
    fAliasHz: number;
    aliased: boolean;
    time: number;
  };
  pidLoop?: {
    plant: 'drone' | 'thermal';
    kp: number;
    ki: number;
    kd: number;
    setpoint: number;
    value: number;
    output: number;
    overshootPct: number;
    settled: boolean;
    history: Array<[number, number]>;
    time: number;
  };
  // 10. Capstones
  capLigo?: {
    m1Solar: number;
    m2Solar: number;
    distMpc: number;
    strain1e21: number;
    deltaLFm: number;
    freqHz: number;
    mergerFrac: number;
    chirpPts: Array<[number, number]>;
    time: number;
  };
  capAurora2d?: {
    solarWindKms: number;
    bzNt: number;
    kpIndex: number;
    altitudeKm: number;
    linesNm: number[];
    stormLevel: string;
  };
  capReentry?: {
    entryAngleDeg: number;
    vEntryKms: number;
    altKm: number;
    vNowKms: number;
    gLoad: number;
    shieldTempC: number;
    blackout: boolean;
    outcome: 'flying' | 'safe' | 'burnup' | 'skip';
    corridorPts: Array<[number, number]>;
  };
  capCern?: {
    bTesla: number;
    particle: 'electron' | 'photon' | 'muon' | 'neutron' | 'mystery';
    guess: 'electron' | 'photon' | 'muon' | 'neutron';
    energyGev: number;
    radiusM: number;
    ecalDeposit: number;
    hcalDeposit: number;
    muonHit: boolean;
    trackerHit: boolean;
    solved: boolean;
  };
  capEvPowertrain?: {
    mode: 'drive' | 'charge' | 'dynamic';
    evModel: 'compact400' | 'longrange400' | 'perf800';
    evLabel: string;
    uPackV: number;
    capKwh: number;
    chargerKw: number;
    roadCoilKw: number;
    pRoadIndKw: number;
    speedKmh: number;
    gradePct: number;
    socPct: number;
    battTempC: number;
    pBattKw: number;
    pChargeKw: number;
    iChargeA: number;
    timeTo80Min: number;
    pLossRintKw: number;
    pLossInvMotKw: number;
    pAeroKw: number;
    pRollKw: number;
    pClimbKw: number;
    pRegenKw: number;
    rangeKm: number;
    time: number;
  };
  capTrain?: {
    phase: 'accel' | 'cruise' | 'curve' | 'brake' | 'manual' | 'stopped';
    vKmh: number;
    vTargetKmh: number;
    distM: number;
    massKg: number;
    gradePct: number;
    curveRadiusM: number;
    cantMm: number;
    vCurveMaxKmh: number;
    curveOverSpeed: boolean;
    headwindKmh: number;
    fTractionKn: number;
    fAeroKn: number;
    fRollKn: number;
    fGradeKn: number;
    fEddyKn: number;
    fMechBrakeKn: number;
    fNetKn: number;
    fGravityKn: number;
    fNormalKn: number;
    fCentripetalKn: number;
    aMs2: number;
    qDynKpa: number;
    mach: number;
    pAeroMw: number;
    pElectricMw: number;
    railTempC: number;
    cwFactor: number;
    rhoKgM3: number;
    strouhalHz: number;
    pantographOn: boolean;
    tunnelOn: boolean;
    showFlow: boolean;
    flowStyle: 'streamlines' | 'vortices' | 'dense';
    turbulence: number;
    trainShape: 'ice3' | 'shinkansen' | 'boxfront';
    time: number;
  };
  capCarHighway?: {
    scenario: 'highway' | 'curve' | 'emergency' | 'manual';
    surface: 'dry' | 'wet' | 'ice';
    vKmh: number;
    aMs2: number;
    distM: number;
    curveRadiusM: number;
    bankDeg: number;
    vCurveMaxKmh: number;
    skidding: boolean;
    aquaplaning: boolean;
    fDriveKn: number;
    fDragKn: number;
    fCentripetalKn: number;
    fGripMaxKn: number;
    fBrakeKn: number;
    discTempC: number;
    stopDistM: number;
    time: number;
  };
  // 11. New Komplettsimulationen (+5)
  capPowergrid?: {
    solarMw: number;
    windMw: number;
    loadMw: number;
    gridKv: number;
    pLossMw: number;
    storageActionMw: number; // + = pumping (storing), - = turbine (generating)
    reservoirPct: number;
    freqHz: number;
    blackout: boolean;
    time: number;
  };
  capRocketOrbit?: {
    stage: 1 | 2 | 'orbit';
    altKm: number;
    vKms: number;
    pitchDeg: number;
    qDynKpa: number;
    maxQKpa: number;
    gLoad: number;
    fuelPct: number;
    orbitReached: boolean;
    trajPts: Array<[number, number]>;
    time: number;
  };
  capWindTurbine2d?: {
    windMs: number;
    bladeRadiusM: number;
    pitchDeg: number;
    cp: number;
    tsr: number;
    pWindMw: number;
    pElecMw: number;
    rpm: number;
    stormBrake: boolean;
    time: number;
  };
  capClimateAlbedo?: {
    co2Ppm: number;
    albedo: number;
    iceFrac: number;
    tempC: number;
    forcingWm2: number;
    year: number;
    tippingActive: boolean;
    tempHist: Array<[number, number]>;
    time: number;
  };
  capMedicalImaging?: {
    modality: 'xray' | 'ultrasound' | 'mri';
    kvPeak: number;
    freqMhz: number;
    b0Tesla: number;
    boneAtten: number;
    tissueAtten: number;
    lungAtten: number;
    usReflectPct: number;
    mriContrast: number;
    doseMsv: number;
    resolutionMm: number;
    time: number;
  };
  // 12. New Grundlagen- & Verständnis-Simulationen (+6)
  foundOhmWater?: {
    voltageV: number;
    resistanceOhm: number;
    currentA: number;
    powerW: number;
    time: number;
  };
  foundForces2d?: {
    f1N: number;
    ang1Deg: number;
    f2N: number;
    ang2Deg: number;
    fResN: number;
    resDeg: number;
    balanced: boolean;
  };
  foundLever2d?: {
    m1Kg: number;
    r1M: number;
    m2Kg: number;
    r2M: number;
    tau1Nm: number;
    tau2Nm: number;
    tiltDeg: number;
    balanced: boolean;
  };
  foundEnergySkate2d?: {
    xPos: number;
    yPos: number;
    vMs: number;
    ePotJ: number;
    eKinJ: number;
    eThermJ: number;
    eTotJ: number;
    gravity: number;
  };
  foundWaveBasics2d?: {
    waveType: 'transverse' | 'longitudinal';
    freqHz: number;
    lambdaM: number;
    ampM: number;
    cMs: number;
    time: number;
  };
  foundHeatCond2d?: {
    material: 'copper' | 'iron' | 'glass';
    tHotC: number;
    tColdC: number;
    tempsC: number[];
    fluxWm2: number;
    time: number;
  };
};
