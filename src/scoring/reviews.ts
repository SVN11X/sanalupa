import {canonicalProfession} from '../professions';
import type {ProfessionalType,RatingType} from '../schema';
import {normalize} from '../geo';
import {DEFAULT_CONFIG, type ScoringConfig} from './config';

export type ReviewResult={value:number|null;bayesian:number|null;prior:number|null;peers:number;state:string;evidenceIds:string[];cohort:string};
export type ReviewIndex={ratings:Map<string,RatingType>;cohorts:Map<string,{weighted:number;votes:number;members:Set<string>}>;memberships:Map<string,string[]>};
export const reviewCohort=(r:Pick<RatingType,'sourceId'|'scaleMin'|'scaleMax'>,group:string)=>JSON.stringify([r.sourceId,r.scaleMin,r.scaleMax,canonicalProfession(group)]);
/** Un único agregado reciente por persona/fuente; ningún centro se convierte en persona. */
export function buildReviewIndex(professionals:ProfessionalType[],ratings:RatingType[],asOf?:string):ReviewIndex {
  const people=new Map(professionals.map(p=>[p.id,p]));const selected=new Map<string,RatingType>();
  for(const r of ratings){if(asOf&&((Date.parse(asOf)-Date.parse(r.extractedAt))/86400000>DEFAULT_CONFIG.reviewFreshnessDays||Date.parse(r.extractedAt)>Date.parse(asOf)+86400000-1))continue;if(r.entityType!=='professional'||!people.has(r.entityId)||!r.mayDerive||r.score===null||r.totalCount<=0||r.scaleMin>=r.scaleMax||r.score<r.scaleMin||r.score>r.scaleMax)continue;
    const k=JSON.stringify([r.entityId,r.sourceId]);const old=selected.get(k);if(!old||r.extractedAt>old.extractedAt||r.extractedAt===old.extractedAt&&r.id<old.id)selected.set(k,r);
  }
  const cohorts:ReviewIndex['cohorts']=new Map(),memberships:ReviewIndex['memberships']=new Map();
  for(const [id,r] of selected){const p=people.get(r.entityId)!;
    const groups=[...new Set([p.profession.value,...p.specialties.map(s=>s.name)].map(canonicalProfession))];
    const keys=groups.map(g=>reviewCohort(r,g));memberships.set(id,keys);
    for(const k of keys){const c=cohorts.get(k)??{weighted:0,votes:0,members:new Set()};c.weighted+=r.score!*r.totalCount;c.votes+=r.totalCount;c.members.add(r.entityId);cohorts.set(k,c);}
  }
  return {ratings:selected,cohorts,memberships};
}
export function scoreReviews(professionalId:string,sourceId:string,group:string,index:ReviewIndex,asOf:string,config:ScoringConfig=DEFAULT_CONFIG):ReviewResult {
  const r=index.ratings.get(JSON.stringify([professionalId,sourceId]));
  const key=r?reviewCohort(r,group):JSON.stringify([sourceId,canonicalProfession(group)]);
  const unavailable=(state:string,peers=0):ReviewResult=>({value:null,bayesian:null,prior:null,peers,state,evidenceIds:r?[r.id]:[],cohort:key});
  if(!r)return unavailable('missing');
  if((Date.parse(asOf)-Date.parse(r.extractedAt))/86400000>config.reviewFreshnessDays)return unavailable('stale');
  if(Date.parse(r.extractedAt)>Date.parse(asOf)+86400000-1)return unavailable('unavailable');
  if(r.totalCount<config.minReviews)return unavailable('few_reviews');
  const c=index.cohorts.get(key);if(!c||!c.members.has(professionalId))return unavailable('not_comparable');
  const peers=c.members.size-1,votes=c.votes-r.totalCount;
  if(peers<config.minPeers||votes<=0)return unavailable('insufficient_cohort',peers);
  const prior=(c.weighted-r.score!*r.totalCount)/votes;
  const bayesian=(r.totalCount*r.score!+config.m*prior)/(r.totalCount+config.m);
  return {value:Math.max(0,Math.min(1,(bayesian-r.scaleMin)/(r.scaleMax-r.scaleMin))),bayesian,prior,peers,state:'available',evidenceIds:[r.id],cohort:key};
}
