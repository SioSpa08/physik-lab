import type { ExperimentRuntime } from './types';

type EngineLoader = () => Promise<ExperimentRuntime>;

const loadedFactories = new Map<string, () => ExperimentRuntime>();

function lazy<M>(
  loadMod: () => Promise<M>,
  pick: (mod: M) => () => ExperimentRuntime
): EngineLoader {
  return async () => {
    const mod = await loadMod();
    return pick(mod)();
  };
}

// Memoized dynamic module loaders so each of the 16 engine files becomes its own lazy Vite chunk
let pEf: Promise<typeof import('./efEngine')> | null = null;
const efMod = () => (pEf ??= import('./efEngine'));

let pEm: Promise<typeof import('./emEngine')> | null = null;
const emMod = () => (pEm ??= import('./emEngine'));

let pWave: Promise<typeof import('./waveEngine')> | null = null;
const waveMod = () => (pWave ??= import('./waveEngine'));

let pQuantum: Promise<typeof import('./quantumEngine')> | null = null;
const quantumMod = () => (pQuantum ??= import('./quantumEngine'));

let pRelMech: Promise<typeof import('./relMechEngine')> | null = null;
const relMechMod = () => (pRelMech ??= import('./relMechEngine'));

let pExt: Promise<typeof import('./extendedPhysicsEngine')> | null = null;
const extMod = () => (pExt ??= import('./extendedPhysicsEngine'));

let pNuc: Promise<typeof import('./nuclearEngine')> | null = null;
const nucMod = () => (pNuc ??= import('./nuclearEngine'));

let pApp: Promise<typeof import('./applicationsEngine')> | null = null;
const appMod = () => (pApp ??= import('./applicationsEngine'));

let pFound: Promise<typeof import('./foundationsAndFieldsEngine')> | null = null;
const foundMod = () => (pFound ??= import('./foundationsAndFieldsEngine'));

let pAeroAstro: Promise<typeof import('./aeroAstroEngine')> | null = null;
const aeroAstroMod = () => (pAeroAstro ??= import('./aeroAstroEngine'));

let pExpMechEm: Promise<typeof import('./expansionMechEmEngine')> | null = null;
const expMechEmMod = () => (pExpMechEm ??= import('./expansionMechEmEngine'));

let pExpWaveQ: Promise<typeof import('./expansionWaveQEngine')> | null = null;
const expWaveQMod = () => (pExpWaveQ ??= import('./expansionWaveQEngine'));

let pExpThermoAero: Promise<typeof import('./expansionThermoAstroAeroEngine')> | null = null;
const expThermoAeroMod = () => (pExpThermoAero ??= import('./expansionThermoAstroAeroEngine'));

let pExpFluidCap: Promise<typeof import('./expansionFluidElecCapstoneEngine')> | null = null;
const expFluidCapMod = () => (pExpFluidCap ??= import('./expansionFluidElecCapstoneEngine'));

let pFlagshipCap: Promise<typeof import('./flagshipCapstonesEngine')> | null = null;
const flagshipCapMod = () => (pFlagshipCap ??= import('./flagshipCapstonesEngine'));

let pFound3d: Promise<typeof import('./foundations3dEngine')> | null = null;
const found3dMod = () => (pFound3d ??= import('./foundations3dEngine'));

interface LoaderSpec {
  load: EngineLoader;
  resolveFactory: () => Promise<() => ExperimentRuntime>;
}

function spec<M>(loadMod: () => Promise<M>, pick: (mod: M) => () => ExperimentRuntime): LoaderSpec {
  return {
    load: lazy(loadMod, pick),
    resolveFactory: async () => pick(await loadMod()),
  };
}

const REGISTRY: Record<string, LoaderSpec> = {
  // 0. EF Fundament
  'ef-fall': spec(efMod, (m) => m.createFreeFallRuntime),
  'ef-track': spec(efMod, (m) => () => m.createKinematicsRuntime('track')),
  'ef-throw': spec(efMod, (m) => () => m.createKinematicsRuntime('throw')),
  'ef-incline': spec(efMod, (m) => m.createInclineRuntime),
  'ef-collision': spec(efMod, (m) => m.createCollisionRuntime),
  'ef-circle-kepler': spec(efMod, (m) => m.createCircleKeplerRuntime),
  'ef-cavendish': spec(relMechMod, (m) => m.createCavendishRuntime),
  'ef-coriolis': spec(relMechMod, (m) => m.createCoriolisRuntime),

  // Relativitätstheorie
  'ef-lightclock': spec(efMod, (m) => m.createLightClockRuntime),
  'rel-lorentz-muons': spec(relMechMod, (m) => m.createLorentzMuonsRuntime),
  'rel-minkowski': spec(relMechMod, (m) => m.createMinkowskiRuntime),
  'rel-energy-mass': spec(relMechMod, (m) => m.createRelEnergyRuntime),

  // 1. IF Ladungen, Felder & Induktion
  'em-coulomb': spec(emMod, (m) => m.createCoulombRuntime),
  'em-capacitor': spec(emMod, (m) => m.createCapacitorRuntime),
  'em-millikan': spec(emMod, (m) => m.createMillikanRuntime),
  'em-hall-coil': spec(emMod, (m) => m.createHallCoilRuntime),
  'em-leiterschaukel': spec(extMod, (m) => m.createLeiterschaukelRuntime),
  'em-braun': spec(emMod, (m) => () => m.createParticleBeamRuntime('braun')),
  'em-fadenstrahl': spec(emMod, (m) => () => m.createParticleBeamRuntime('fadenstrahl')),
  'em-cyclotron': spec(emMod, (m) => () => m.createParticleBeamRuntime('cyclotron')),
  'em-mass-spec': spec(extMod, (m) => m.createMassSpecRuntime),
  'em-rc-rl': spec(emMod, (m) => m.createRCRLRuntime),
  'em-induction': spec(emMod, (m) => m.createInductionRuntime),
  'em-thomson-ring': spec(extMod, (m) => m.createThomsonRingRuntime),
  'em-transformer': spec(emMod, (m) => m.createTransformerRuntime),

  // 2. IF Schwingende Systeme & Wellen
  'wave-pendulum': spec(waveMod, (m) => m.createPendulumRuntime),
  'wave-coupled': spec(extMod, (m) => m.createCoupledPendulumRuntime),
  'wave-pohl': spec(waveMod, (m) => m.createPohlRuntime),
  'wave-oscillator': spec(waveMod, (m) => m.createEMOszillatorRuntime),
  'wave-ripple': spec(waveMod, (m) => m.createRippleTankRuntime),
  'wave-standing-pol': spec(waveMod, (m) => m.createStandingPolRuntime),
  'wave-optics': spec(waveMod, (m) => () => m.createOpticsRuntime('slit')),
  'wave-thin-film': spec(extMod, (m) => m.createThinFilmRuntime),
  'wave-michelson': spec(waveMod, (m) => () => m.createOpticsRuntime('michelson')),
  'wave-doppler': spec(waveMod, (m) => m.createDopplerRuntime),

  // 3. IF Quantenphysik
  'q-photo': spec(quantumMod, (m) => m.createPhotoEffectRuntime),
  'q-xray': spec(quantumMod, (m) => m.createXRayRuntime),
  'q-compton': spec(quantumMod, (m) => m.createComptonRuntime),
  'q-bragg': spec(quantumMod, (m) => m.createBraggDeBroglieRuntime),
  'q-doubleslit': spec(quantumMod, (m) => m.createQuantumDoubleSlitRuntime),
  'q-machzehnder': spec(quantumMod, (m) => m.createMachZehnderHeisenbergRuntime),
  'q-tunnel': spec(extMod, (m) => m.createQuantumTunnelRuntime),
  'q-stern-gerlach': spec(extMod, (m) => m.createSternGerlachRuntime),

  // 4. IF Atom- & Kernphysik
  'nuc-bohr': spec(nucMod, (m) => m.createBohrSpectrumRuntime),
  'nuc-rutherford': spec(extMod, (m) => m.createRutherfordRuntime),
  'nuc-franck-hertz': spec(nucMod, (m) => m.createFranckHertzRuntime),
  'nuc-well': spec(nucMod, (m) => m.createPotentialWellRuntime),
  'nuc-radiation': spec(nucMod, (m) => m.createRadiationRuntime),
  'nuc-decay': spec(nucMod, (m) => m.createRadioactiveDecayRuntime),
  'nuc-fission': spec(nucMod, (m) => m.createFissionRuntime),
  'nuc-fusion': spec(nucMod, (m) => m.createNuclearFusionRuntime),
  'nuc-laser': spec(extMod, (m) => m.createLaserRuntime),

  // Anwendungsbeispiele
  'app-crumple-zone': spec(appMod, (m) => m.createCrumpleZoneRuntime),
  'app-gps-relativity': spec(appMod, (m) => m.createGpsRelativityRuntime),
  'app-induction-cooktop': spec(appMod, (m) => m.createInductionCooktopRuntime),
  'app-ice-brake': spec(appMod, (m) => m.createIceBrakeRuntime),
  'app-anc-headphones': spec(appMod, (m) => m.createAncHeadphonesRuntime),
  'app-em-wave-3d': spec(appMod, (m) => m.createEmWave3DRuntime),
  'app-solar-led': spec(appMod, (m) => () => m.createSolarLedRuntime('solar')),
  'app-led-diode': spec(appMod, (m) => () => m.createSolarLedRuntime('led')),
  'app-mri-pet': spec(appMod, (m) => () => m.createMriPetRuntime('pet')),
  'app-mrt-scanner': spec(appMod, (m) => () => m.createMriPetRuntime('mrt')),

  // Grundprinzipien (2D-only)
  'found-magnet': spec(foundMod, (m) => m.createMagnetLabRuntime),
  'found-current': spec(foundMod, (m) => m.createCurrentFlowRuntime),
  'found-circuit-2d': spec(foundMod, (m) => m.createCircuitExplorer2DRuntime),
  'found-optics-lens': spec(foundMod, (m) => m.createOpticsLensRuntime),

  // 07 Thermodynamik & Klimaphysik
  'th-ideal-gas': spec(foundMod, (m) => m.createIdealGasRuntime),
  'th-pv-process': spec(foundMod, (m) => m.createPvProcessRuntime),
  'th-car-brake': spec(foundMod, (m) => m.createCarBrakeRuntime),
  'th-heat-pump': spec(foundMod, (m) => m.createHeatPumpRuntime),
  'th-blackbody': spec(foundMod, (m) => m.createBlackbodyRuntime),
  'th-greenhouse': spec(foundMod, (m) => m.createGreenhouseRuntime),

  // 08 Astrophysik & Raumfahrt
  'ast-rocket': spec(aeroAstroMod, (m) => m.createRocketLaunchRuntime),
  'ast-hohmann': spec(aeroAstroMod, (m) => m.createHohmannRuntime),
  'ast-hrd': spec(aeroAstroMod, (m) => m.createHrdRuntime),
  'ast-redshift': spec(aeroAstroMod, (m) => m.createRedshiftRuntime),
  'ast-blackhole': spec(aeroAstroMod, (m) => m.createBlackHoleRuntime),

  // 09 Aerodynamik & Flugphysik
  'aero-airfoil': spec(aeroAstroMod, (m) => m.createAirfoilRuntime),
  'aero-rto-brake': spec(aeroAstroMod, (m) => m.createAircraftRtoRuntime),
  'aero-ground-effect': spec(expThermoAeroMod, (m) => m.createGroundEffectRuntime),
  'aero-supersonic': spec(expThermoAeroMod, (m) => m.createSupersonicRuntime),
  'aero-flight-stability': spec(expThermoAeroMod, (m) => m.createFlightStabilityRuntime),
  'aero-turbofan': spec(expThermoAeroMod, (m) => m.createTurbofanRuntime),

  // Erweiterungen (+24)
  'ef-rotation': spec(expMechEmMod, (m) => m.createRotationRuntime),
  'ef-gyroscope': spec(expMechEmMod, (m) => m.createGyroscopeRuntime),
  'ef-looping': spec(expMechEmMod, (m) => m.createLoopingRuntime),
  'ef-grav-potential': spec(expMechEmMod, (m) => m.createGravPotentialRuntime),
  'em-kirchhoff': spec(expMechEmMod, (m) => m.createKirchhoffRuntime),
  'em-rlc-ac': spec(expMechEmMod, (m) => m.createRlcAcRuntime),
  'em-bldc-motor': spec(expMechEmMod, (m) => m.createBldcMotorRuntime),
  'em-electron-microscope': spec(expMechEmMod, (m) => m.createElectronMicroscopeRuntime),
  'em-superconductor': spec(expMechEmMod, (m) => m.createSuperconductorRuntime),
  'wave-fourier': spec(expWaveQMod, (m) => m.createFourierRuntime),
  'wave-fiber-optics': spec(expWaveQMod, (m) => m.createFiberOpticsRuntime),
  'wave-optical-instruments': spec(expWaveQMod, (m) => m.createOpticalInstrumentsRuntime),
  'wave-brewster': spec(expWaveQMod, (m) => m.createBrewsterRuntime),
  'nuc-cloud-chamber': spec(expWaveQMod, (m) => m.createCloudChamberRuntime),
  'nuc-standard-model': spec(expWaveQMod, (m) => m.createStandardModelRuntime),
  'q-stm': spec(expWaveQMod, (m) => m.createStmRuntime),
  'q-bb84': spec(expWaveQMod, (m) => m.createBb84Runtime),
  'nuc-spectroscopy': spec(expWaveQMod, (m) => m.createSpectroscopyRuntime),
  'th-entropy': spec(expThermoAeroMod, (m) => m.createEntropyRuntime),
  'th-phase-diagram': spec(expThermoAeroMod, (m) => m.createPhaseDiagramRuntime),
  'th-heat-transfer': spec(expThermoAeroMod, (m) => m.createHeatTransferRuntime),
  'ast-exoplanet': spec(expThermoAeroMod, (m) => m.createExoplanetRuntime),
  'ast-swingby-lagrange': spec(expThermoAeroMod, (m) => m.createSwingbyLagrangeRuntime),
  'ast-tides-roche': spec(expThermoAeroMod, (m) => m.createTidesRocheRuntime),

  // Strömungsmechanik & Hydrodynamik
  'fluid-venturi': spec(expFluidCapMod, (m) => m.createVenturiRuntime),
  'fluid-reynolds': spec(expFluidCapMod, (m) => m.createReynoldsRuntime),
  'fluid-archimedes': spec(expFluidCapMod, (m) => m.createArchimedesRuntime),
  'fluid-magnus': spec(expFluidCapMod, (m) => m.createMagnusRuntime),

  // Halbleiter, Elektronik & Signale
  'elec-pn-diode': spec(expFluidCapMod, (m) => m.createPnDiodeRuntime),
  'elec-transistor': spec(expFluidCapMod, (m) => m.createTransistorRuntime),
  'elec-nyquist': spec(expFluidCapMod, (m) => m.createNyquistRuntime),
  'elec-pid': spec(expFluidCapMod, (m) => m.createPidLoopRuntime),

  // Komplettsimulationen
  'cap-ligo': spec(expFluidCapMod, (m) => m.createCapLigoRuntime),
  'cap-aurora': spec(expFluidCapMod, (m) => m.createCapAuroraRuntime),
  'cap-reentry': spec(expFluidCapMod, (m) => m.createCapReentryRuntime),
  'cap-cern-detector': spec(expFluidCapMod, (m) => m.createCapCernRuntime),
  'cap-ev-powertrain': spec(expFluidCapMod, (m) => m.createCapEvPowertrainRuntime),
  'cap-highspeed-train': spec(expFluidCapMod, (m) => m.createCapTrainRuntime),
  'cap-car-highway': spec(expFluidCapMod, (m) => m.createCapCarHighwayRuntime),
  'cap-powergrid': spec(flagshipCapMod, (m) => m.createCapPowergridRuntime),
  'cap-rocket-orbit': spec(flagshipCapMod, (m) => m.createCapRocketOrbitRuntime),
  'cap-wind-turbine': spec(flagshipCapMod, (m) => m.createCapWindTurbineRuntime),
  'cap-climate-albedo': spec(flagshipCapMod, (m) => m.createCapClimateAlbedoRuntime),
  'cap-medical-imaging': spec(flagshipCapMod, (m) => m.createCapMedicalImagingRuntime),

  // Verständnis- & Grundlagen-Simulationen
  'found-forces-3d': spec(found3dMod, (m) => m.createFoundForces3dRuntime),
  'found-lever-torque': spec(found3dMod, (m) => m.createFoundLeverTorqueRuntime),
  'found-energy-skate': spec(found3dMod, (m) => m.createFoundEnergySkateRuntime),
  'found-wave-basics': spec(found3dMod, (m) => m.createFoundWaveBasicsRuntime),
  'found-heat-conduction': spec(found3dMod, (m) => m.createFoundHeatConductionRuntime),
  'found-ohm-water': spec(found3dMod, (m) => m.createFoundOhmWaterRuntime),
};

export const SIMULATION_LOADERS: Record<string, EngineLoader> = Object.fromEntries(
  Object.entries(REGISTRY).map(([id, entry]) => [id, entry.load])
);

export function hasExperimentRuntime(experimentId: string): boolean {
  return Object.prototype.hasOwnProperty.call(REGISTRY, experimentId);
}

/**
 * Dynamically imports the engine chunk for `experimentId` (cached after first load)
 * and returns a fresh ExperimentRuntime instance.
 */
export async function loadExperimentRuntime(experimentId: string): Promise<ExperimentRuntime> {
  const cached = loadedFactories.get(experimentId);
  if (cached) return cached();
  const entry = REGISTRY[experimentId];
  if (!entry) {
    throw new Error(`No simulation runtime registered for experimentId "${experimentId}"`);
  }
  const factory = await entry.resolveFactory();
  loadedFactories.set(experimentId, factory);
  return factory();
}

/**
 * Preloads all 16 simulation engine chunks into memory (for synchronous Vitest suites).
 */
export async function preloadAllSimulationRuntimes(): Promise<void> {
  await Promise.all(
    Object.entries(REGISTRY).map(async ([id, entry]) => {
      if (!loadedFactories.has(id)) {
        const factory = await entry.resolveFactory();
        loadedFactories.set(id, factory);
      }
    })
  );
}

/**
 * Synchronously instantiates an already-preloaded experiment runtime (used in tests
 * after `await preloadAllSimulationRuntimes()` or after `loadExperimentRuntime(id)`).
 */
export function createExperimentRuntime(experimentId: string): ExperimentRuntime {
  const factory = loadedFactories.get(experimentId);
  if (!factory) {
    throw new Error(
      `Simulation runtime "${experimentId}" not preloaded. Call loadExperimentRuntime("${experimentId}") or preloadAllSimulationRuntimes() first.`
    );
  }
  return factory();
}
