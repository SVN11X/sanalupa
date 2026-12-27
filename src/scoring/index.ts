import {canonicalProfession} from '../professions';
import type {Catalog,ProfessionalType,RatingType,SiteType} from '../schema';
import {normalize,distanceKm,type Point} from '../geo';
import {usable, type Fact} from '../facts';
import {specialtyValidity} from '../credential-rules';
import {MODEL_VERSION,DEFAULT_CONFIG,type Dimension,type ScoringConfig} from './config';
import {buildReviewIndex,scoreReviews,type ReviewIndex} from './reviews';
export {scoreReviews,buildReviewIndex};
export {MODEL_VERSION,DEFAULT_CONFIG,DIMENSION_LABELS} from './config';

export type SearchContext={profession?:string;specialty?:string;service?:string;population?:string;commune?:string;
 modality?:'online'|'in_person';origin?:Point;maxDistanceKm?:number;budgetCLP?:number;agreement?:string;siteId?:string;
 language?:string;accessibility?:string;availableBy?:string;requireCertifiedSpecialty?:boolean;reviewSource:string;useReviews:boolean};
export type Assessment={professionalId:string;eligibility:'verified_match'|'pending_verification'|'not_matching'|'restricted';score:number|null;provisionalScore:number|null;
 dimensions:Record<Dimension,{value:number|null;state:string;evidenceIds:string[];weight:number}>;coverage:number;confidence:'high'|'medium'|'low'|'insufficient';
 missingFields:string[];reasons:string[];conflicts:string[];comparabilityKey:string|null;modelVersion:string;snapshotVersion:string};
export type Environment={professionals:ProfessionalType[];ratings:RatingType[];sites:SiteType[];asOf:string;snapshotVersion:string;reviewIndex?:ReviewIndex;sitesById?:Map<string,SiteType>};
const eq=(a:string,b:string)=>normalize(a)===normalize(b);
export function activeWeights(c:SearchContext,config=DEFAULT_CONFIG):Record<Dimension,number>{
 const active={match:!!(c.profession||c.specialty||c.service),reviews:c.useReviews&&!!c.reviewSource,access:!!(c.origin||c.modality||c.commune),cost:c.budgetCLP!==undefined||!!c.agreement,preferences:!!(c.language||c.accessibility||c.availableBy)};
 const sum=(Object.keys(active) as Dimension[]).reduce((s,k)=>s+(active[k]?config.weights[k]:0),0);
 return Object.fromEntries((Object.keys(active) as Dimension[]).map(k=>[k,sum&&active[k]?config.weights[k]/sum:0])) as Record<Dimension,number>;
}
export const contextKey=(c:SearchContext)=>JSON.stringify(Object.entries(c).filter(([,v])=>v!==undefined&&v!=='').sort(([a],[b])=>a.localeCompare(b)));
export function assessProfessional(p:ProfessionalType,c:SearchContext,env:Environment,config:ScoringConfig=DEFAULT_CONFIG):Assessment{
 if(Object.values(config.weights).some(w=>!Number.isFinite(w)||w<0)||Object.values(config.weights).reduce((a,b)=>a+b,0)<=0||config.m<=0||config.minCoverage<0||config.minCoverage>1)throw Error('invalid_scoring_configuration');
 const weights=activeWeights(c,config),d=p.dossier;
 const dimensions=Object.fromEntries((Object.keys(weights) as Dimension[]).map(k=>[k,{value:null,state:weights[k]?'missing':'inactive',evidenceIds:[],weight:weights[k]}])) as unknown as Assessment['dimensions'];
 const reasons:string[]=[],missing:string[]=[],conflicts=[...d?.conflicts??[]];
 if(c.budgetCLP!==undefined&&(!Number.isFinite(c.budgetCLP)||c.budgetCLP<0)||c.maxDistanceKm!==undefined&&(!Number.isFinite(c.maxDistanceKm)||c.maxDistanceKm<=0)||c.origin&&(!Number.isFinite(c.origin.lat)||!Number.isFinite(c.origin.lon))||c.availableBy&&!/^\d{4}-\d{2}-\d{2}$/.test(c.availableBy)){
  return {professionalId:p.id,eligibility:'pending_verification',score:null,provisionalScore:null,dimensions,coverage:0,confidence:'insufficient',missingFields:['valid_search_context'],reasons:['Revisa los valores de presupuesto, distancia, ubicación o fecha de la búsqueda'],conflicts:[],comparabilityKey:null,modelVersion:MODEL_VERSION,snapshotVersion:env.snapshotVersion};
 }

 const put=(key:Dimension,vals:(number|null)[],ids:string[]=[],state='documented')=>{
   if(!weights[key])return;
   // Cualquier subcriterio activo desconocido mantiene la dimensión desconocida: impide ocultación selectiva.
   const value=vals.length&&vals.every(x=>x!==null)?vals.reduce<number>((s,x)=>s+x!,0)/vals.length:null;
   dimensions[key]={...dimensions[key],value,state:value===null?'missing':state,evidenceIds:[...new Set(ids)].sort()};
   if(value===null)missing.push(key);
 };
 const sufficient=!!(c.profession||c.specialty||c.service);
 const matchVals:(number|null)[]=[],matchIds:string[]=[];
 if(c.profession){matchVals.push(canonicalProfession(p.profession.value)===canonicalProfession(c.profession)?1:0);matchIds.push(p.profession.evidence.url);}
 let specialtyConfirmed=!c.specialty;
 if(c.specialty){const s=p.specialties.find(s=>eq(s.name,c.specialty!));matchVals.push(s?1:p.specialties.length?0:null);if(s)matchIds.push(s.evidence.url);specialtyConfirmed=!!s&&(!c.requireCertifiedSpecialty||s.kind==='registered'&&s.evidence.statement==='official'&&(!d||d.academic.some(a=>['specialty','subspecialty'].includes(a.category)&&eq(a.name.value??'',c.specialty!)&&a.name.state==='verified'&&usable(a.name,env.asOf,'specialty')&&['current','extended'].includes(specialtyValidity(a,env.asOf)))));}
 const factMatch=(xs:Fact[],value:string,field:string):number|null=>{const known=xs.filter(f=>usable(f,env.asOf));const hit=known.find(f=>eq(f.value!,value));if(hit){matchIds.push(...hit.evidence.map(e=>e.id));return 1;}if(!known.length)missing.push(field);return known.length?0:null;};
 if(c.service)matchVals.push(factMatch(d?.services??[],c.service,'service'));
 if(c.population)matchVals.push(factMatch(d?.populations??[],c.population,'population'));
 put('match',matchVals,matchIds);
 const title=d?d.academic.some(a=>a.category==='professional_title'&&a.name.state==='verified'&&usable(a.name,env.asOf,'title')&&canonicalProfession(a.name.value??'')===canonicalProfession(c.profession??p.profession.value)):p.credentials.status==='verified'&&p.credentials.evidence?.statement==='official'&&/t[ií]tulo|habilitaci[oó]n/i.test(p.credentials.scope??'');
 const identity=d?d.identity==='confirmed':p.identityEvidence?.statement==='official';
 if(title&&identity)reasons.push('Título e identidad contrastados con evidencia oficial');else{missing.push('official_title_or_identity');reasons.push('Título o identidad pendientes de contraste');}
 if(c.requireCertifiedSpecialty&&!specialtyConfirmed){missing.push('certified_specialty');reasons.push('Especialidad certificada pendiente para este filtro');}
 if(d?.identity==='conflicted')conflicts.push('Identidad en revisión');
 const restrictions=(identity&&title&&!conflicts.length?d?.restrictions??[]:[]).filter(r=>r.evidence.authority==='official_registry'&&r.evidence.decisionId&&r.evidence.scope==='restriction'&&
  canonicalProfession(r.profession)===canonicalProfession(c.profession??p.profession.value)&&r.from<=env.asOf&&r.until>=env.asOf&&(Date.parse(env.asOf)-Date.parse(r.evidence.checkedAt))/86400000<=7);
 let eligibility:Assessment['eligibility']=restrictions.length?'restricted':matchVals.some(v=>v===0)?'not_matching':sufficient&&matchVals.every(v=>v===1)&&title&&identity&&specialtyConfirmed&&!conflicts.length?'verified_match':'pending_verification';
 if(restrictions.length)reasons.push('Restricción oficial vigente para la profesión solicitada');
 if(weights.reviews){const group=c.specialty||c.profession||p.profession.value;const review=scoreReviews(p.id,c.reviewSource,group,env.reviewIndex??buildReviewIndex(env.professionals,env.ratings,env.asOf),env.asOf,config);
  dimensions.reviews={...dimensions.reviews,value:review.value,state:review.state,evidenceIds:review.evidenceIds};if(review.value===null){missing.push('reviews');reasons.push('Opiniones sin volumen o cohorte comparable suficiente');}else reasons.push('Opiniones regularizadas de una misma fuente y escala');
 }
 const access:(number|null)[]=[],accessIds:string[]=[];
 const sites=env.sitesById?p.siteIds.map(id=>env.sitesById!.get(id)).filter((s):s is SiteType=>!!s&&s.active):env.sites.filter(s=>p.siteIds.includes(s.id)&&s.active);
 const siteFresh=(s:SiteType)=>(Date.parse(env.asOf)-Date.parse(s.address?.evidence.checkedAt??s.name.evidence.checkedAt))/86400000<=60;
 if(c.modality){
  let modeValue:number|null=null;const serviceOffers=(d?.offers??[]).filter(o=>(!c.service||eq(o.service.value??'',c.service))&&usable(o.service,env.asOf,'service')&&o.modality!==null);
  if(c.service){if(serviceOffers.length){modeValue=serviceOffers.some(o=>o.modality===c.modality)?1:0;accessIds.push(...serviceOffers.flatMap(o=>o.service.evidence.map(e=>e.id)));}}
  else if(c.modality==='online'){
   const link=p.profileLinks.find(l=>l.evidence.sourceId==='doctoralia')??p.profileLinks[0];
   if(serviceOffers.some(o=>o.modality==='online')){modeValue=1;accessIds.push(...serviceOffers.filter(o=>o.modality==='online').flatMap(o=>o.service.evidence.map(e=>e.id)));}
   else if(p.online&&link&&(Date.parse(env.asOf)-Date.parse(link.evidence.checkedAt))/86400000<=60){modeValue=1;accessIds.push(link.value);}
  }else if(sites.some(siteFresh)){modeValue=1;accessIds.push(...sites.filter(siteFresh).map(s=>s.name.evidence.url));}
  access.push(modeValue);
  if(modeValue===0)eligibility='not_matching';
  else if(modeValue===null&&eligibility==='verified_match'){eligibility='pending_verification';missing.push('service_modality');reasons.push('Modalidad de la prestación solicitada pendiente de confirmar');}
 }
 if(c.commune){const known=sites.filter(s=>s.commune&&siteFresh(s));access.push(known.length?known.some(s=>eq(s.commune!.value,c.commune!))?1:0:null);accessIds.push(...known.map(s=>s.commune!.evidence.url));}
 if(c.origin){const ds=sites.filter(siteFresh).map(s=>distanceKm(c.origin!,s.location)).filter((x):x is number=>x!==null);const km=ds.length?Math.min(...ds):null;access.push(km===null?null:Math.max(0,1-km/(c.maxDistanceKm??30)));accessIds.push(...sites.filter(siteFresh).map(s=>s.name.evidence.url));}
 put('access',access,accessIds);
 // No precio global: misma prestación, modalidad y sede; si hay varias ofertas se exige sede explícita o una única oferta.
 const offers=(d?.offers??[]).filter(o=>!!c.service&&eq(o.service.value??'',c.service!)&&usable(o.service,env.asOf,'service')&&!!c.modality&&o.modality===c.modality&&(!c.siteId||o.siteId===c.siteId));
 const offer=offers.length===1?offers[0]:undefined,cost:(number|null)[]=[],costIds:string[]=[];
 if(c.budgetCLP!==undefined){const price=offer?.price;if(price&&usable(price,env.asOf,'price')&&price.value?.kind==='exact'){
   cost.push(price.value.min<=c.budgetCLP?1:Math.max(0,1-(price.value.min-c.budgetCLP)/Math.max(c.budgetCLP,1)));costIds.push(...price.evidence.map(e=>e.id));
  }else{cost.push(null);reasons.push('Tarifa exacta y condiciones sin confirmar para esta prestación');}}
 if(c.agreement){const list=offer?.agreements??[];const hit=list.find(f=>usable(f,env.asOf,'coverage')&&eq(f.value!,c.agreement!));cost.push(hit?1:null);if(hit)costIds.push(...hit.evidence.map(e=>e.id));}
 put('cost',cost,costIds);
 const preferences:(number|null)[]=[],preferenceIds:string[]=[];
 for(const [value,list] of [[c.language,d?.languages??[]],[c.accessibility,d?.accessibility??[]]] as [string|undefined,Fact[]][]){if(!value)continue;const known=list.filter(f=>usable(f,env.asOf,'preference'));const hit=known.find(f=>eq(f.value!,value));preferences.push(hit?1:known.length?0:null);if(hit)preferenceIds.push(...hit.evidence.map(e=>e.id));}
 if(c.availableBy){const f=offer?.availableAt;preferences.push(f&&usable(f,env.asOf)&&f.value&&Number.isFinite(Date.parse(f.value))?(f.value<=c.availableBy?1:0):null);if(f)preferenceIds.push(...f.evidence.map(e=>e.id));}
 put('preferences',preferences,preferenceIds);
 const entries=Object.entries(dimensions) as [Dimension,Assessment['dimensions'][Dimension]][];
 const coverage=entries.reduce((s,[,v])=>s+(v.value!==null?v.weight:0),0);
 const provisionalScore=coverage?100*entries.reduce((s,[,v])=>s+v.weight*(v.value??0),0)/coverage:null;
 const mask=entries.filter(([,v])=>v.weight&&v.value!==null).map(([k])=>k).join(',');
 const score=sufficient&&eligibility==='verified_match'&&coverage+1e-9>=config.minCoverage&&dimensions.match.value===1?provisionalScore:null;
 const reviewGroup=c.specialty||c.profession||p.profession.value;
 const r=env.reviewIndex?.ratings.get(JSON.stringify([p.id,c.reviewSource]));
 const comparabilityKey=score===null?null:JSON.stringify([contextKey(c),mask,c.reviewSource,reviewGroup,r?[r.scaleMin,r.scaleMax]:null,config,MODEL_VERSION,env.snapshotVersion]);
 if(!sufficient){reasons.push('Completa profesión, especialidad o servicio para evaluar la búsqueda');missing.push('search_context');}
 if(score===null&&provisionalScore!==null)reasons.push('Evaluación incompleta: el cálculo provisional no determina una posición');
 const ownReviews=(env.reviewIndex??buildReviewIndex(env.professionals,env.ratings,env.asOf)).ratings.get(JSON.stringify([p.id,c.reviewSource]));
 const smallReviewBase=!!weights.reviews&&(!ownReviews||ownReviews.totalCount<20);
 const directoryMatch=!!c.specialty&&p.specialties.some(s=>eq(s.name,c.specialty!)&&s.kind==='advertised')||
  !!c.profession&&p.profession.evidence.statement==='declared'||
  !!c.service&&(d?.services??[]).some(f=>eq(f.value??'',c.service!)&&f.evidence.some(e=>['directory','holder'].includes(e.authority)))||
  !!c.population&&(d?.populations??[]).some(f=>eq(f.value??'',c.population!)&&f.evidence.some(e=>['directory','holder'].includes(e.authority)));
 const directoryPreference=(!!weights.preferences&&[...d?.languages??[],...d?.accessibility??[]].some(f=>f.evidence.some(e=>e.authority==='directory'||e.authority==='holder')))||
  !!weights.access&&sites.some(s=>s.name.evidence.sourceId==='doctoralia');
 const confidence:Assessment['confidence']=!sufficient||!coverage?'insufficient':conflicts.length||!identity||!title?'low':coverage<1||smallReviewBase||directoryMatch||directoryPreference?'medium':'high';
 return {professionalId:p.id,eligibility,score,provisionalScore:sufficient?provisionalScore:null,dimensions,coverage,confidence,missingFields:[...new Set(missing)].sort(),reasons,conflicts:[...new Set(conflicts)].sort(),comparabilityKey,modelVersion:MODEL_VERSION,snapshotVersion:env.snapshotVersion};
}
/** No clasificación total: un grupo por máscara/metodología. Los parciales solo van por nombre. */
export function rankCandidates(professionals:ProfessionalType[],context:SearchContext,env:Environment,config:ScoringConfig=DEFAULT_CONFIG){
 const prepared={...env,sitesById:env.sitesById??new Map(env.sites.map(s=>[s.id,s])),reviewIndex:env.reviewIndex??buildReviewIndex(env.professionals,env.ratings,env.asOf)};
 const assessments=professionals.map(p=>assessProfessional(p,context,prepared,config));
 const groups=new Map<string,Assessment[]>();const incomplete:Assessment[]=[];
 for(const a of assessments)if(a.comparabilityKey){const g=groups.get(a.comparabilityKey)??[];g.push(a);groups.set(a.comparabilityKey,g);}else incomplete.push(a);
 const byId=new Map(professionals.map(p=>[p.id,p]));const byName=(a:Assessment,b:Assessment)=>(byId.get(a.professionalId)?.name.value??a.professionalId).localeCompare(byId.get(b.professionalId)?.name.value??b.professionalId,'es')||a.professionalId.localeCompare(b.professionalId);
 return {groups:[...groups].sort(([a],[b])=>a.localeCompare(b)).map(([key,items])=>{
   const sorted=items.sort((a,b)=>b.score!-a.score!||byName(a,b));let rank=0,anchor=Infinity;
   return {key,items:sorted.map((a,i)=>{if(anchor-a.score!>config.tieTolerance){rank=i+1;anchor=a.score!;}return {...a,rank};})};
 }),incomplete:incomplete.sort(byName),assessments};
}
export const environmentFromCatalog=(c:Catalog,asOf=c.publishedAt.slice(0,10),snapshotVersion=c.publishedAt):Environment=>({professionals:c.professionals,ratings:c.ratings,sites:c.sites,sitesById:new Map(c.sites.map(s=>[s.id,s])),reviewIndex:buildReviewIndex(c.professionals,c.ratings,asOf),asOf,snapshotVersion});
