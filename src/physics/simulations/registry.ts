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
import {
  createBldcMotorRuntime,
  createElectronMicroscopeRuntime,
  createGravPotentialRuntime,
  createGyroscopeRuntime,
  createKirchhoffRuntime,
  createLoopingRuntime,
  createRlcAcRuntime,
  createRotationRuntime,
  createSuperconductorRuntime,
} from './expansionMechEmEngine';
import {
  createBb84Runtime,
  createBrewsterRuntime,
  createCloudChamberRuntime,
  createFiberOpticsRuntime,
  createFourierRuntime,
  createOpticalInstrumentsRuntime,
  createSpectroscopyRuntime,
  createStandardModelRuntime,
  createStmRuntime,
} from './expansionWaveQEngine';
import {
  createEntropyRuntime,
  createExoplanetRuntime,
  createFlightStabilityRuntime,
  createGroundEffectRuntime,
  createHeatTransferRuntime,
  createPhaseDiagramRuntime,
  createSupersonicRuntime,
  createSwingbyLagrangeRuntime,
  createTidesRocheRuntime,
  createTurbofanRuntime,
} from './expansionThermoAstroAeroEngine';
import {
  createArchimedesRuntime,
  createCapAuroraRuntime,
  createCapCarHighwayRuntime,
  createCapCernRuntime,
  createCapEvPowertrainRuntime,
  createCapLigoRuntime,
  createCapReentryRuntime,
  createCapTrainRuntime,
  createMagnusRuntime,
  createNyquistRuntime,
  createPidLoopRuntime,
  createPnDiodeRuntime,
  createReynoldsRuntime,
  createTransistorRuntime,
  createVenturiRuntime,
} from './expansionFluidElecCapstoneEngine';
import {
  createCapClimateAlbedoRuntime,
  createCapMedicalImagingRuntime,
  createCapPowergridRuntime,
  createCapRocketOrbitRuntime,
  createCapWindTurbineRuntime,
} from './flagshipCapstonesEngine';
import {
  createFoundEnergySkateRuntime,
  createFoundForces3dRuntime,
  createFoundHeatConductionRuntime,
  createFoundLeverTorqueRuntime,
  createFoundOhmWaterRuntime,
  createFoundWaveBasicsRuntime,
} from './foundations3dEngine';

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

  // 09 Aerodynamik & Flugphysik (Beruf / Praxis)
  'aero-airfoil': createAirfoilRuntime,
  'aero-rto-brake': createAircraftRtoRuntime,
  'aero-ground-effect': createGroundEffectRuntime,
  'aero-supersonic': createSupersonicRuntime,
  'aero-flight-stability': createFlightStabilityRuntime,
  'aero-turbofan': createTurbofanRuntime,

  // Gezielte Ergänzungen in bestehenden Fachbereichen (+24)
  'ef-rotation': createRotationRuntime,
  'ef-gyroscope': createGyroscopeRuntime,
  'ef-looping': createLoopingRuntime,
  'ef-grav-potential': createGravPotentialRuntime,
  'em-kirchhoff': createKirchhoffRuntime,
  'em-rlc-ac': createRlcAcRuntime,
  'em-bldc-motor': createBldcMotorRuntime,
  'em-electron-microscope': createElectronMicroscopeRuntime,
  'em-superconductor': createSuperconductorRuntime,
  'wave-fourier': createFourierRuntime,
  'wave-fiber-optics': createFiberOpticsRuntime,
  'wave-optical-instruments': createOpticalInstrumentsRuntime,
  'wave-brewster': createBrewsterRuntime,
  'nuc-cloud-chamber': createCloudChamberRuntime,
  'nuc-standard-model': createStandardModelRuntime,
  'q-stm': createStmRuntime,
  'q-bb84': createBb84Runtime,
  'nuc-spectroscopy': createSpectroscopyRuntime,
  'th-entropy': createEntropyRuntime,
  'th-phase-diagram': createPhaseDiagramRuntime,
  'th-heat-transfer': createHeatTransferRuntime,
  'ast-exoplanet': createExoplanetRuntime,
  'ast-swingby-lagrange': createSwingbyLagrangeRuntime,
  'ast-tides-roche': createTidesRocheRuntime,

  // Strömungsmechanik & Hydrodynamik (integriert in Strömungsmechanik & Flugphysik)
  'fluid-venturi': createVenturiRuntime,
  'fluid-reynolds': createReynoldsRuntime,
  'fluid-archimedes': createArchimedesRuntime,
  'fluid-magnus': createMagnusRuntime,

  // Halbleiter, Elektronik & Signale (integriert in E-Lehre & Schwingungen/Signale)
  'elec-pn-diode': createPnDiodeRuntime,
  'elec-transistor': createTransistorRuntime,
  'elec-nyquist': createNyquistRuntime,
  'elec-pid': createPidLoopRuntime,

  // Komplettsimulationen (7 fächerübergreifende System-Simulationen)
  'cap-ligo': createCapLigoRuntime,
  'cap-aurora': createCapAuroraRuntime,
  'cap-reentry': createCapReentryRuntime,
  'cap-cern-detector': createCapCernRuntime,
  'cap-ev-powertrain': createCapEvPowertrainRuntime,
  'cap-highspeed-train': createCapTrainRuntime,
  'cap-car-highway': createCapCarHighwayRuntime,
  'cap-powergrid': createCapPowergridRuntime,
  'cap-rocket-orbit': createCapRocketOrbitRuntime,
  'cap-wind-turbine': createCapWindTurbineRuntime,
  'cap-climate-albedo': createCapClimateAlbedoRuntime,
  'cap-medical-imaging': createCapMedicalImagingRuntime,

  // Verständnis- & Grundlagen-Simulationen (5 HD-3D + 1 2D)
  'found-forces-3d': createFoundForces3dRuntime,
  'found-lever-torque': createFoundLeverTorqueRuntime,
  'found-energy-skate': createFoundEnergySkateRuntime,
  'found-wave-basics': createFoundWaveBasicsRuntime,
  'found-heat-conduction': createFoundHeatConductionRuntime,
  'found-ohm-water': createFoundOhmWaterRuntime,
};

export function createExperimentRuntime(experimentId: string): ExperimentRuntime {
  const factory = SIMULATION_FACTORIES[experimentId];
  if (!factory) {
    throw new Error(`No simulation runtime registered for experimentId "${experimentId}"`);
  }
  return factory();
}
