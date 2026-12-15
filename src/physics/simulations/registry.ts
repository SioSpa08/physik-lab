import type { ExperimentRuntime } from './types';
import {
  createCircleKeplerRuntime,
  createCollisionRuntime,
  createFreeFallRuntime,
  createInclineRuntime,
  createKinematicsRuntime,
  createLightClockRuntime,
} from './efEngine';
import {
  createCapacitorRuntime,
  createCoulombRuntime,
  createHallCoilRuntime,
  createInductionRuntime,
  createMillikanRuntime,
  createParticleBeamRuntime,
  createRCRLRuntime,
  createTransformerRuntime,
} from './emEngine';
import {
  createDopplerRuntime,
  createEMOszillatorRuntime,
  createOpticsRuntime,
  createPendulumRuntime,
  createPohlRuntime,
  createRippleTankRuntime,
  createStandingPolRuntime,
} from './waveEngine';
import {
  createBraggDeBroglieRuntime,
  createComptonRuntime,
  createMachZehnderHeisenbergRuntime,
  createPhotoEffectRuntime,
  createQuantumDoubleSlitRuntime,
  createXRayRuntime,
} from './quantumEngine';
import {
  createCavendishRuntime,
  createCoriolisRuntime,
  createLorentzMuonsRuntime,
  createMinkowskiRuntime,
  createRelEnergyRuntime,
} from './relMechEngine';
import {
  createCoupledPendulumRuntime,
  createLaserRuntime,
  createLeiterschaukelRuntime,
  createMassSpecRuntime,
  createQuantumTunnelRuntime,
  createRutherfordRuntime,
  createSternGerlachRuntime,
  createThinFilmRuntime,
  createThomsonRingRuntime,
} from './extendedPhysicsEngine';
import {
  createBohrSpectrumRuntime,
  createFissionRuntime,
  createFranckHertzRuntime,
  createNuclearFusionRuntime,
  createPotentialWellRuntime,
  createRadiationRuntime,
  createRadioactiveDecayRuntime,
} from './nuclearEngine';
import {
  createAncHeadphonesRuntime,
  createCrumpleZoneRuntime,
  createEmWave3DRuntime,
  createGpsRelativityRuntime,
  createIceBrakeRuntime,
  createInductionCooktopRuntime,
  createMriPetRuntime,
  createSolarLedRuntime,
} from './applicationsEngine';
import {
  createBlackbodyRuntime,
  createCarBrakeRuntime,
  createCircuitExplorer2DRuntime,
  createCurrentFlowRuntime,
  createGreenhouseRuntime,
  createHeatPumpRuntime,
  createIdealGasRuntime,
  createMagnetLabRuntime,
  createOpticsLensRuntime,
  createPvProcessRuntime,
} from './foundationsAndFieldsEngine';
import {
  createAircraftRtoRuntime,
  createAirfoilRuntime,
  createBlackHoleRuntime,
  createHohmannRuntime,
  createHrdRuntime,
  createRedshiftRuntime,
  createRocketLaunchRuntime,
} from './aeroAstroEngine';

export const SIMULATION_FACTORIES: Record<string, () => ExperimentRuntime> = {
  // 0. EF Fundament
  'ef-fall': createFreeFallRuntime,
  'ef-track': () => createKinematicsRuntime('track'),
  'ef-throw': () => createKinematicsRuntime('throw'),
  'ef-incline': createInclineRuntime,
  'ef-collision': createCollisionRuntime,
  'ef-circle-kepler': createCircleKeplerRuntime,
  'ef-cavendish': createCavendishRuntime,
  'ef-coriolis': createCoriolisRuntime,

  // Relativitätstheorie (eigener Fachbereich)
  'ef-lightclock': createLightClockRuntime,
  'rel-lorentz-muons': createLorentzMuonsRuntime,
  'rel-minkowski': createMinkowskiRuntime,
  'rel-energy-mass': createRelEnergyRuntime,

  // 1. IF Ladungen, Felder & Induktion
  'em-coulomb': createCoulombRuntime,
  'em-capacitor': createCapacitorRuntime,
  'em-millikan': createMillikanRuntime,
  'em-hall-coil': createHallCoilRuntime,
  'em-leiterschaukel': createLeiterschaukelRuntime,
  'em-braun': () => createParticleBeamRuntime('braun'),
  'em-fadenstrahl': () => createParticleBeamRuntime('fadenstrahl'),
  'em-cyclotron': () => createParticleBeamRuntime('cyclotron'),
  'em-mass-spec': createMassSpecRuntime,
  'em-rc-rl': createRCRLRuntime,
  'em-induction': createInductionRuntime,
  'em-thomson-ring': createThomsonRingRuntime,
  'em-transformer': createTransformerRuntime,

  // 2. IF Schwingende Systeme & Wellen
  'wave-pendulum': createPendulumRuntime,
  'wave-coupled': createCoupledPendulumRuntime,
  'wave-pohl': createPohlRuntime,
  'wave-oscillator': createEMOszillatorRuntime,
  'wave-ripple': createRippleTankRuntime,
  'wave-standing-pol': createStandingPolRuntime,
  'wave-optics': () => createOpticsRuntime('slit'),
  'wave-thin-film': createThinFilmRuntime,
  'wave-michelson': () => createOpticsRuntime('michelson'),
  'wave-doppler': createDopplerRuntime,

  // 3. IF Quantenphysik
  'q-photo': createPhotoEffectRuntime,
  'q-xray': createXRayRuntime,
  'q-compton': createComptonRuntime,
  'q-bragg': createBraggDeBroglieRuntime,
  'q-doubleslit': createQuantumDoubleSlitRuntime,
  'q-machzehnder': createMachZehnderHeisenbergRuntime,
  'q-tunnel': createQuantumTunnelRuntime,
  'q-stern-gerlach': createSternGerlachRuntime,

  // 4. IF Atom- & Kernphysik
  'nuc-bohr': createBohrSpectrumRuntime,
  'nuc-rutherford': createRutherfordRuntime,
  'nuc-franck-hertz': createFranckHertzRuntime,
  'nuc-well': createPotentialWellRuntime,
  'nuc-radiation': createRadiationRuntime,
  'nuc-decay': createRadioactiveDecayRuntime,
  'nuc-fission': createFissionRuntime,
  'nuc-fusion': createNuclearFusionRuntime,
  'nuc-laser': createLaserRuntime,

  // Anwendungsbeispiele aus Technik & Alltag (sauber nach Einzelgerät getrennt)
  'app-crumple-zone': createCrumpleZoneRuntime,
  'app-gps-relativity': createGpsRelativityRuntime,
  'app-induction-cooktop': createInductionCooktopRuntime,
  'app-ice-brake': createIceBrakeRuntime,
  'app-anc-headphones': createAncHeadphonesRuntime,
  'app-em-wave-3d': createEmWave3DRuntime,
  'app-solar-led': () => createSolarLedRuntime('solar'),
  'app-led-diode': () => createSolarLedRuntime('led'),
  'app-mri-pet': () => createMriPetRuntime('pet'),
  'app-mrt-scanner': () => createMriPetRuntime('mrt'),

  // Grundprinzipien (E-Lehre, Magnetismus & Strahlenoptik — 2D-only)
  'found-magnet': createMagnetLabRuntime,
  'found-current': createCurrentFlowRuntime,
  'found-circuit-2d': createCircuitExplorer2DRuntime,
  'found-optics-lens': createOpticsLensRuntime,

  // 07 Thermodynamik & Klimaphysik
  'th-ideal-gas': createIdealGasRuntime,
  'th-pv-process': createPvProcessRuntime,
  'th-car-brake': createCarBrakeRuntime,
  'th-heat-pump': createHeatPumpRuntime,
  'th-blackbody': createBlackbodyRuntime,
  'th-greenhouse': createGreenhouseRuntime,

  // 08 Astrophysik & Raumfahrt
  'ast-rocket': createRocketLaunchRuntime,
  'ast-hohmann': createHohmannRuntime,
  'ast-hrd': createHrdRuntime,
  'ast-redshift': createRedshiftRuntime,
  'ast-blackhole': createBlackHoleRuntime,

  // 09 Aerodynamik & Flugphysik (Beruf / Praxis — 2D-only)
  'aero-airfoil': createAirfoilRuntime,
  'aero-rto-brake': createAircraftRtoRuntime,
};

export function createExperimentRuntime(experimentId: string): ExperimentRuntime {
  const factory = SIMULATION_FACTORIES[experimentId];
  if (!factory) {
    throw new Error(`No simulation runtime registered for experimentId "${experimentId}"`);
  }
  return factory();
}
