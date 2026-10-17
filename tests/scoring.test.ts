import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assessProfessional,rankCandidates,activeWeights,environmentFromCatalog,scoreReviews,buildReviewIndex,DEFAULT_CONFIG,type SearchContext} from '../src/scoring';
import {assessmentCatalog,AS_OF,fact,evidence,academic} from './fixtures/assessment';
import {missingFact,DossierSchema} from '../src/facts';
const context:SearchContext={profession:'Médico cirujano',specialty:'Cardiología',reviewSource:'fixture',useReviews:true};
const env=(c=assessmentCatalog())=>environmentFromCatalog(c,AS_OF,'fixed-snapshot');
test('reviews use leave-one-out prior, three peers, source, scale and total volume',()=>{
 const c=assessmentCatalog(),index=buildReviewIndex(c.professionals,c.ratings),r=scoreReviews(c.professionals[0].id,'fixture','Cardiología',index,AS_OF);
 const C=(4.2+4.6+5)/3;assert.ok(Math.abs(r.prior!-C)<1e-12);assert.ok(Math.abs(r.bayesian!-(100*4.8+20*C)/120)<1e-12);
 assert.equal(r.peers,3);assert.equal(scoreReviews(c.professionals[0].id,'other','Cardiología',index,AS_OF).value,null);
 c.ratings[0].sampleCount=1;assert.equal(scoreReviews(c.professionals[0].id,'fixture','Cardiología',buildReviewIndex(c.professionals,c.ratings),AS_OF).bayesian,r.bayesian);
});
test('few votes and absent cohort stay unknown; scales are not mixed',()=>{
 const c=assessmentCatalog();c.ratings[0].totalCount=2;assert.equal(scoreReviews(c.professionals[0].id,'fixture','Cardiología',buildReviewIndex(c.professionals,c.ratings),AS_OF).state,'few_reviews');
 c.ratings[0].totalCount=100;c.ratings[1].scaleMax=10;assert.equal(scoreReviews(c.professionals[0].id,'fixture','Cardiología',buildReviewIndex(c.professionals,c.ratings),AS_OF).value,null);
});
test('duplicate aggregates do not double volume; organization scores never become individual reviews',()=>{
 const c=assessmentCatalog(),a=buildReviewIndex(c.professionals,c.ratings);c.ratings.push({...c.ratings[0],id:'snapshot-copy'});c.ratings.push({...c.ratings[0],id:'organization',entityType:'organization',entityId:c.organizations[0].id,totalCount:99999});const b=buildReviewIndex(c.professionals,c.ratings);
 assert.equal(b.ratings.size,a.ratings.size);assert.deepEqual([...b.cohorts.values()].map(c=>c.votes),[...a.cohorts.values()].map(c=>c.votes));
});
test('secondary specialties form relevant cohorts, independent of display filters',()=>{
 const c=assessmentCatalog();c.professionals.forEach(p=>p.specialties.unshift({...p.specialties[0],name:'Otra especialidad'}));const index=buildReviewIndex(c.professionals,c.ratings);
 const before=scoreReviews(c.professionals[0].id,'fixture','Cardiología',index,AS_OF);
 const filtered=rankCandidates([c.professionals[0]],context,{...env(c),reviewIndex:index});assert.equal(filtered.assessments[0].dimensions.reviews.value,before.value);
});
test('without search context, location or budget there is no universal score or invented criteria',()=>{
 const c=assessmentCatalog();const a=assessProfessional(c.professionals[0],{reviewSource:'fixture',useReviews:true},env(c));assert.equal(a.score,null);assert.equal(a.provisionalScore,null);assert.equal(a.dimensions.cost.weight,0);assert.equal(a.dimensions.access.weight,0);assert.equal(a.confidence,'insufficient');
 const w=activeWeights(context);assert.ok(Math.abs(w.match+w.reviews-1)<1e-12);assert.equal(w.cost,0);
});
test('a known title does not verify specialty, courses or address',()=>{
 const c=assessmentCatalog();const p=c.professionals[0];p.specialties[0].kind='advertised';p.specialties[0].evidence.statement='declared';p.dossier!.academic=[academic()];
 const a=assessProfessional(p,{...context,requireCertifiedSpecialty:true},env(c));assert.equal(a.eligibility,'pending_verification');assert.equal(a.score,null);assert.ok(a.missingFields.includes('certified_specialty'));
});
test('hidden unfavorable dimensions remove comparability without improving a position',()=>{
 const c=assessmentCatalog();const p=c.professionals[0];p.dossier!.languages=[fact('Inglés','preference')];const ctx={...context,language:'Español'};
 const a=assessProfessional(p,ctx,env(c));assert.equal(a.dimensions.preferences.value,0);
 p.dossier!.languages=[];const b=assessProfessional(p,ctx,env(c));assert.equal(b.dimensions.preferences.value,null);assert.notEqual(a.comparabilityKey,b.comparabilityKey);
 const ranked=rankCandidates(c.professionals,ctx,env(c));assert.ok(ranked.groups.every(g=>g.items.every(x=>x.comparabilityKey===g.key)));
});
test('unknown active subcriteria remain null instead of being converted to zero or averaged away',()=>{
 const c=assessmentCatalog();c.professionals[0].dossier!.languages=[fact('Español','preference')];const a=assessProfessional(c.professionals[0],{...context,language:'Español',accessibility:'Rampa'},env(c));assert.equal(a.dimensions.preferences.value,null);
});
test('price requires same service, modality and seat; from price is not exact',()=>{
 const c=assessmentCatalog(),p=c.professionals[0];p.dossier!.services=[fact('Consulta','service')];
 p.dossier!.offers=[{id:'fixture:offer',siteId:p.siteIds[0],modality:'in_person',service:fact('Consulta','service'),price:fact({currency:'CLP',kind:'exact',min:50000,max:null,conditions:'Primera consulta particular'},'price'),agreements:[],availableAt:null}];
 const ctx:SearchContext={...context,service:'Consulta',modality:'in_person',budgetCLP:40000};assert.equal(assessProfessional(p,ctx,env(c)).dimensions.cost.value,.75);
 p.dossier!.offers[0].price.value!.kind='from';assert.equal(assessProfessional(p,ctx,env(c)).dimensions.cost.value,null);
 p.dossier!.offers[0].price.value!.kind='exact';assert.equal(assessProfessional(p,{...ctx,modality:undefined},env(c)).dimensions.cost.value,null);
 p.dossier!.offers.push({...p.dossier!.offers[0],id:'fixture:offer:2',siteId:c.sites[1].id});assert.equal(assessProfessional(p,ctx,env(c)).dimensions.cost.value,null);
});
test('title date remains historical, old prices and reviews require refresh; no automatic restriction',()=>{
 const c=assessmentCatalog(),p=c.professionals[0];p.dossier!.academic[0].name.evidence[0].checkedAt='2010-01-01';c.ratings[0].extractedAt='2020-01-01';const a=assessProfessional(p,context,env(c));assert.notEqual(a.eligibility,'restricted');assert.equal(a.dimensions.reviews.value,null);assert.ok(a.reasons.some(r=>r.includes('Título e identidad')));
});
test('conflicting identity prevents score, high stars never override it',()=>{
 const c=assessmentCatalog(),p=c.professionals[0];p.dossier!.identity='conflicted';p.dossier!.conflicts=['Autoridad con registros distintos'];const a=assessProfessional(p,context,env(c));assert.equal(a.score,null);assert.equal(a.confidence,'low');
});
test('fixed context, model and snapshot reproduce scores in range and ties without popularity tiebreak',()=>{
 const c=assessmentCatalog();c.ratings.forEach(r=>r.score=4.8);const r=rankCandidates(c.professionals,context,env(c));assert.deepEqual(r,rankCandidates(c.professionals,context,env(c)));
 assert.equal(r.groups.length,1);assert.ok(r.groups[0].items.every(a=>a.score!>=0&&a.score!<=100&&a.rank===1));assert.ok(r.assessments.every(a=>a.snapshotVersion==='fixed-snapshot'));
});
test('a pending profile always gets a structured assessment and stays outside numeric groups',()=>{
 const c=assessmentCatalog();c.professionals[0].dossier!.identity='candidate';const r=rankCandidates(c.professionals,context,env(c));assert.ok(r.incomplete.some(a=>a.professionalId===c.professionals[0].id&&a.score===null));
});
test('Dr/Dra and diplomas cannot be promoted to an academic degree or specialty',()=>{
 const c=assessmentCatalog();c.professionals[0].dossier!.academic=[academic('academic_degree','Dra.')];assert.equal(DossierSchema.safeParse(c.professionals[0].dossier).success,false);
 c.professionals[0].dossier!.academic=[academic('specialty','Diplomado en cardiología')];assert.equal(DossierSchema.safeParse(c.professionals[0].dossier).success,false);
});
test('expired specialty is pending, extension is considered, and neither implies illegal practice',()=>{
 const c=assessmentCatalog(),p=c.professionals[0],a=p.dossier!.academic[1];a.expiresAt='2025-12-31';a.ruleId=null;
 assert.equal(assessProfessional(p,{...context,requireCertifiedSpecialty:true},env(c)).eligibility,'pending_verification');
 a.ruleId='cl-ds18-2025';assert.equal(assessProfessional(p,{...context,requireCertifiedSpecialty:true},env(c)).eligibility,'verified_match');
});
test('invalid explicit numeric context produces an explanation rather than NaN scores',()=>{
 const c=assessmentCatalog(),a=assessProfessional(c.professionals[0],{...context,budgetCLP:NaN},env(c));assert.equal(a.score,null);assert.equal(a.provisionalScore,null);assert.ok(a.missingFields.includes('valid_search_context'));
});
test('a title for a different profession cannot satisfy the requested official qualification',()=>{
 const c=assessmentCatalog(),p=c.professionals[0];p.dossier!.academic[0]=academic('professional_title','Psicólogo');
 const a=assessProfessional(p,context,env(c));assert.equal(a.score,null);assert.equal(a.eligibility,'pending_verification');
});
test('online somewhere in a profile does not prove the requested service is offered online',()=>{
 const c=assessmentCatalog(),p=c.professionals[0];p.online=true;p.dossier!.services=[fact('Consulta','service')];p.dossier!.offers=[{id:'fixture:inperson',siteId:p.siteIds[0],modality:'in_person',service:fact('Consulta','service'),price:missingFact(),agreements:[],availableAt:null}];
 const a=assessProfessional(p,{...context,service:'Consulta',modality:'online'},env(c));assert.equal(a.dimensions.access.value,0);assert.equal(a.eligibility,'not_matching');
});
test('confidence reflects weak review volume or declared specialization rather than the numeric score',()=>{
 const c=assessmentCatalog(),p=c.professionals[0];c.ratings[0].totalCount=5;const a=assessProfessional(p,context,env(c));assert.equal(a.confidence,'medium');
 c.ratings[0].totalCount=100;p.specialties[0].kind='advertised';assert.equal(assessProfessional(p,context,env(c)).confidence,'medium');
});
