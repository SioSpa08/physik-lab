import type { DomainId, DomainMeta, ExperimentSpec, FormulaEntry } from './catalogTypes';
import { EXPERIMENTS_APPLICATIONS } from './catalogApplications';
import { EXPERIMENTS_EF_EM } from './catalogEF_EM';
import { EXPERIMENTS_EXPANSION_CORE } from './catalogExpansionCore';
import { EXPERIMENTS_EXPANSION_NEW } from './catalogExpansionNew';
import { EXPERIMENTS_EXTENDED } from './catalogExtended';
import { EXPERIMENTS_FLAGSHIP_FOUNDATIONS } from './catalogFlagshipFoundations';
import { EXPERIMENTS_NEW_DOMAINS } from './catalogNewDomains';
import { EXPERIMENTS_WAVE_QN } from './catalogWave_QN';

export * from './catalogTypes';

export const DOMAINS: DomainMeta[] = [
  {
    id: 'ef',
    code: 'Mechanik',
    title: 'Mechanik',
    subtitle: 'Kinematik, Dynamik, Erhaltungssätze, Gravitation, Bezugssysteme',
  },
  {
    id: 'rel',
    code: 'Relativität',
    title: 'Relativitätstheorie',
    subtitle: 'Zeitdilatation, Längenkontraktion, Raumzeit, relativistische Dynamik',
  },
  {
    id: 'if1',
    code: 'Elektrodynamik',
    title: 'Elektrizität, Magnetismus & Elektronik',
    subtitle: 'Felder, Schaltkreise, Halbleiter (Diode & MOSFET), Induktion, Motoren',
  },
  {
    id: 'if2',
    code: 'Wellen & Signale',
    title: 'Schwingungen, Wellen & Signale',
    subtitle: 'Pendel, Resonanz, Optik, Fourier-Akustik, Abtasttheorem & PID-Regelung',
  },
  {
    id: 'if3',
    code: 'Quanten',
    title: 'Quantenphysik',
    subtitle: 'Photoeffekt, Röntgenstrahlung, Materiewellen, Doppelspalt, Komplementarität',
  },
  {
    id: 'if4',
    code: 'Atom & Kern',
    title: 'Atom- & Kernphysik',
    subtitle: 'Energieniveaus, Franck-Hertz, Potentialtopf, Strahlung, Zerfall, Kernenergie',
  },
  {
    id: 'thermo',
    code: 'Thermodynamik',
    title: 'Thermodynamik & Klima',
    subtitle: 'Ideales Gas, Bremsen & Fading, Wärmepumpe, Carnot, Treibhauseffekt',
  },
  {
    id: 'astro',
    code: 'Astrophysik',
    title: 'Astrophysik & Raumfahrt',
    subtitle: 'Raketengleichung, Hertzsprung-Russell, Rotverschiebung, Schwarze Löcher',
  },
  {
    id: 'aero',
    code: 'Strömung & Flug',
    title: 'Strömungsmechanik & Flugphysik',
    subtitle: 'Bernoulli, Reynolds, Archimedes, Magnus, Windkanal, Flugzeuge & Überschall',
  },
];

const DOMAIN_ORDER: Record<DomainId, number> = {
  ef: 0,
  rel: 1,
  if1: 2,
  if2: 3,
  if3: 4,
  if4: 5,
  thermo: 6,
  astro: 7,
  aero: 8,
};

export const EXPERIMENTS: ExperimentSpec[] = [
  ...EXPERIMENTS_EF_EM,
  ...EXPERIMENTS_WAVE_QN,
  ...EXPERIMENTS_EXTENDED,
  ...EXPERIMENTS_APPLICATIONS,
  ...EXPERIMENTS_NEW_DOMAINS,
  ...EXPERIMENTS_EXPANSION_CORE,
  ...EXPERIMENTS_EXPANSION_NEW,
  ...EXPERIMENTS_FLAGSHIP_FOUNDATIONS,
].sort((a, b) => DOMAIN_ORDER[a.domain] - DOMAIN_ORDER[b.domain]);

export const EXPERIMENT_BY_ID: Record<string, ExperimentSpec> = Object.fromEntries(
  EXPERIMENTS.map((e) => [e.id, e])
);

export const ALL_FORMULAS: FormulaEntry[] = EXPERIMENTS.flatMap((e) => e.formulas);

export function getExperimentsByDomain(domain: DomainId): ExperimentSpec[] {
  return EXPERIMENTS.filter((e) => e.domain === domain);
}

export function getDefaultParams(spec: ExperimentSpec): Record<string, number | string | boolean> {
  const out: Record<string, number | string | boolean> = {};
  for (const p of spec.params) {
    out[p.key] = p.defaultValue;
  }
  return out;
}
