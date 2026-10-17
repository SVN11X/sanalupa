export const MODEL_VERSION='sanalupa-context-2.0.0';
export const DEFAULT_CONFIG={weights:{match:.45,reviews:.20,access:.15,cost:.10,preferences:.10},minCoverage:.80,m:20,minReviews:5,minPeers:3,tieTolerance:1,reviewFreshnessDays:90};
export type ScoringConfig=typeof DEFAULT_CONFIG;
export type Dimension=keyof typeof DEFAULT_CONFIG.weights;
export const DIMENSION_LABELS:Record<Dimension,string>={match:'Coincidencia documentada',reviews:'Experiencia reportada',access:'Cercanía o modalidad',cost:'Precio y cobertura',preferences:'Disponibilidad y preferencias'};
