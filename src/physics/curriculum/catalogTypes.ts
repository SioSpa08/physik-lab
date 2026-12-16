import type { ParamDef, ParamValues } from '../simulations/types';

export type DomainId =
  | 'ef'
  | 'rel'
  | 'if1'
  | 'if2'
  | 'if3'
  | 'if4'
  | 'thermo'
  | 'astro'
  | 'aero';
export type GradeLevel = 'EF' | 'Q1' | 'Q2';
export type ExperimentCategory = 'foundation' | 'experiment' | 'application' | 'career' | 'capstone';
export type RelevanceFilter = 'all' | 'abi' | 'foundation' | 'extension' | 'application' | 'capstone';

export function inferGradeFromDomain(domain: DomainId): GradeLevel {
  if (domain === 'ef' || domain === 'thermo') return 'EF';
  if (domain === 'rel' || domain === 'if1' || domain === 'if2' || domain === 'astro') return 'Q1';
  return 'Q2';
}

const NON_ABITUR_IDS = new Set([
  'ef-fall',
  'ef-track',
  'ef-throw',
  'ef-incline',
  'ef-collision',
  'ef-circle-kepler',
  'em-transformer',
  'wave-doppler',
  'q-compton',
]);

export function isFoundation(spec: Pick<ExperimentSpec, 'category'>): boolean {
  return spec.category === 'foundation';
}

export function isCareer(spec: Pick<ExperimentSpec, 'category'>): boolean {
  return spec.category === 'career';
}

export function isCapstone(spec: Pick<ExperimentSpec, 'category'>): boolean {
  return spec.category === 'capstone';
}

export function isApplication(spec: Pick<ExperimentSpec, 'category'>): boolean {
  return spec.category === 'application' || spec.category === 'career';
}

export function isAbiturRelevant(spec: Pick<ExperimentSpec, 'id' | 'abiturRelevant' | 'category'>): boolean {
  if (
    spec.category === 'application' ||
    spec.category === 'career' ||
    spec.category === 'foundation' ||
    spec.category === 'capstone'
  ) {
    return false;
  }
  if (typeof spec.abiturRelevant === 'boolean') return spec.abiturRelevant;
  return !NON_ABITUR_IDS.has(spec.id);
}

/** Strips leading curriculum index prefixes like "1.4 " for clean physics subtopic labels. */
export function cleanTopicGroupLabel(raw: string): string {
  return raw.replace(/^\d+\.\d+\s+/, '').trim();
}

export type CurriculumBadge =
  | 'EF-Basis'
  | 'LK-Exklusiv'
  | 'Herleitung Pflicht'
  | 'Experiment';

export interface ExperimentPreset {
  id: string;
  label: string;
  description: string;
  params: ParamValues;
}

export interface DomainMeta {
  id: DomainId;
  code: string;
  title: string;
  subtitle: string;
}

export interface FormulaEntry {
  id: string;
  name: string;
  /** Raw LaTeX equation with `=`, e.g. `r = \\frac{m \\cdot v}{q \\cdot B}` */
  latex: string;
  /** Variables available for step-by-step rearrangement & WTR calculation */
  variables: Array<{ symbol: string; label: string; unit: string }>;
  /** Optional pre-verified symbolic rearrangements as clean fallback/check */
  rearrangements?: Record<string, string>;
  /** Optional step-by-step equivalence operations (human / WTR friendly, non-CAS!) */
  manualSteps?: Record<string, Array<{ op: string; latex: string }>>;
  experimentId: string;
  domain: DomainId;
}

export interface DerivationStep {
  title: string;
  explanation: string;
  latex: string;
}

export interface TeachLessonSpec {
  phenomenonPrompt: string;
  missionTitle: string;
  missionInstruction: string;
  /** Pure function evaluated on live snapshot.metrics -> true when student solved the lab task */
  checkMission: (metrics: Record<string, number>) => boolean;
  missionProgressText: (metrics: Record<string, number>) => string;
  quizQuestion: string;
  quizChoices: string[];
  quizCorrectIndex: number;
  quizExplanation: string;
}

export interface ExperimentSpec {
  id: string;
  domain: DomainId;
  /** Distinguishes classical curriculum lab experiments from real-world applications & cross-domain Capstones. */
  category?: ExperimentCategory;
  /** Optional multi-domain links for Cross-Domain Capstone Missions (rendered as domain pills & Mindmap path). */
  linkedDomains?: DomainId[];
  /** Optional explicit Oberstufe grade level (inferred from domain when omitted: ef->EF, if1/if2->Q1, if3/if4->Q2). */
  grade?: GradeLevel;
  /** True for mandatory Abitur topics; false for introductory/optional extensions. */
  abiturRelevant?: boolean;
  topicGroup: string;
  title: string;
  shortTitle: string;
  badges: CurriculumBadge[];
  experimentsList: string[];
  /** Optional 1-click realistic lab setups & exam edge cases */
  presets?: ExperimentPreset[];
  params: ParamDef[];
  understand: {
    summary: string;
    keyInsight: string;
    causalChain: Array<{ step: string; detail: string }>;
  };
  derivation: DerivationStep[];
  abiFocus: {
    operators: string[];
    pitfalls: string[];
    examTip: string;
  };
  formulas: FormulaEntry[];
  constantsUsed: string[];
  teachLesson: TeachLessonSpec;
}
