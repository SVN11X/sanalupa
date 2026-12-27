import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {syntheticCatalog} from './fixtures/synthetic';
import {assessmentCatalog,acceptedJournal,batch,proof,AS_OF,academic,evidence} from './fixtures/assessment';
import {emptyJournal,importBatch,reviewEntry,applyVerifications} from '../scripts/credentials/verification';
import {normalizeRun,privateRunKey} from '../scripts/credentials/private-identifiers';
import {specialtyValidity} from '../scripts/credentials/rules';
import {CatalogSchema} from '../src/schema';
import {groupProfessionals,resultsFromCatalog,identityCandidates} from '../src/domain';
import {confirmedIdentity} from '../src/identity';
import {publishSnapshot,hash} from '../scripts/build-public-snapshot';
import {assertPublicSafe} from '../src/privacy';
import {publicProfile} from '../scripts/public-profile';
import {parseFullProfile} from '../scripts/adapters/doctoralia-full';
import {FULL_PROFILE} from './fixtures/doctoralia-full-html';
test('declared and official records retain field-specific verification regardless of source order',()=>{
 const c=assessmentCatalog(),a=c.professionals[0],b=structuredClone(a);b.id='other:profile';b.credentials.status='pending';b.dossier!.academic=[];b.specialties=b.specialties.map(s=>({...s,kind:'advertised',evidence:{...s.evidence,statement:'declared'}}));
 const merged=(reverse:boolean)=>resultsFromCatalog({...c,professionals:reverse?[b,a]:[a,b]},'professional',null)[0].professional!;
 assert.deepEqual(merged(false),merged(true));assert.equal(merged(false).credentials.status,'verified');assert.equal(merged(false).specialties[0].kind,'registered');assert.equal(merged(false).dossier!.academic.length,2);
});
test('same name and same clinic only create review candidates, never official unions',()=>{
 const c=assessmentCatalog(2);c.professionals.forEach(p=>{p.credentials.registryNumber=null;p.dossier!.identifiers=[];p.dossier!.identity='candidate';p.name.value='Ana FICTICIA Uno';});assert.equal(groupProfessionals(c).length,2);assert.equal(identityCandidates(c).length,1);
});
test('authority namespaces and transitive registry conflicts block automatic merges',()=>{
 const c=assessmentCatalog(3);c.professionals.forEach(p=>p.name.value='Ana FICTICIA Uno');const [a,b,d]=c.professionals;
 b.dossier!.identifiers=[...a.dossier!.identifiers,{authority:'second',number:'222',confirmed:true,evidence:[evidence('identity')]}];d.dossier!.identifiers.push({authority:'second',number:'222',confirmed:true,evidence:[evidence('identity')]});
 const ids=(ps:typeof c.professionals)=>groupProfessionals({...c,professionals:ps}).map(g=>g.map(p=>p.id));assert.deepEqual(ids([a,b,d]),ids([d,b,a]));assert.equal(ids([a,b,d]).length,2);
 const other=structuredClone(a);other.dossier!.identifiers[0].authority='another';assert.equal(confirmedIdentity(a,other),false);
});
test('reviewed aliases permit a legitimate name change, without bypassing registry conflicts',()=>{
 const c=assessmentCatalog(2),[a,b]=c.professionals;b.name.value='Nombre FICTICIO cambiado';b.dossier!.aliases=[a.name.value];b.dossier!.identifiers=structuredClone(a.dossier!.identifiers);assert.equal(confirmedIdentity(a,b),true);
 b.dossier!.identifiers.push({...a.dossier!.identifiers[0],number:'999999'});assert.equal(confirmedIdentity(a,b),false);
});
test('assisted importer stages, requires evidence checks, accepts and reverses without changing source',()=>{
 const c=syntheticCatalog(),b=batch(c),j=importBatch(emptyJournal(),b);assert.equal(j.entries[0].status,'pending');
 assert.throws(()=>reviewEntry(j,j.entries[0].id,{action:'accept',reviewer:'Reviewer',at:AS_OF+'T12:00:00Z',reason:'TEST ONLY review',proof:{...proof,authenticityChecked:false}}));
 const accepted=acceptedJournal(c),next=applyVerifications(c,accepted,AS_OF);assert.equal(next.professionals[0].credentials.status,'verified');assert.equal(next.professionals[0].dossier!.identity,'confirmed');assert.equal(c.professionals[0].dossier,undefined);
 const reverted=reviewEntry(accepted,accepted.entries[0].id,{action:'revert',reviewer:'Reviewer',at:AS_OF+'T13:00:00Z',reason:'TEST ONLY evidence corrected',proof:null});assert.equal(applyVerifications(c,reverted,AS_OF).professionals[0].dossier,undefined);
});
test('generic official link, mismatched profession or ungranted declaration cannot verify a title',()=>{
 const c=syntheticCatalog(),b=batch(c);b.origin.publishAllowed=false;assert.throws(()=>importBatch(emptyJournal(),b));b.origin.publishAllowed=true;b.records[0].recordLocator='Registro sin identificador';
 const j=importBatch(emptyJournal(),b);assert.throws(()=>reviewEntry(j,j.entries[0].id,{action:'accept',reviewer:'Reviewer',at:AS_OF+'T12:00:00Z',reason:'TEST ONLY review',proof}));
 const a=acceptedJournal(c);a.entries[0].record.profession='Otra profesión';assert.throws(()=>applyVerifications(c,a,AS_OF),/identity_mismatch/);
});
test('declared curricula are preserved per category and cannot verify unrelated facts',()=>{
 const c=syntheticCatalog(),b=batch(c);b.records[0].academic.push(academic('course','Curso de comunicación'));const j=importBatch(emptyJournal(),b),accepted=reviewEntry(j,j.entries[0].id,{action:'accept',reviewer:'Reviewer',at:AS_OF+'T12:00:00Z',reason:'TEST ONLY review',proof});const p=applyVerifications(c,accepted,AS_OF).professionals[0];assert.equal(p.dossier!.academic.find(a=>a.category==='course')!.name.state,'declared');assert.equal(p.siteIds.length,c.professionals[0].siteIds.length);
});
test('historical credentials and versioned extension rule do not imply restriction',()=>{
 const a=academic('specialty','Cardiología');a.expiresAt='2025-12-31';a.ruleId='cl-ds18-2025';assert.equal(specialtyValidity(a,AS_OF),'extended');assert.equal(specialtyValidity(a,'2030-01-01'),'review_required');a.ruleId=null;assert.equal(specialtyValidity(a,AS_OF),'review_required');assert.equal(specialtyValidity(academic(),AS_OF),'historical');
});
test('RUN checksum and authorized HMAC stay private, no raw identifier projection',()=>{
 // Fictitious arithmetic samples only.
 assert.equal(normalizeRun('12.345.678-5'),'12345678-5');assert.equal(normalizeRun('12.345.678-0'),null);
 assert.throws(()=>privateRunKey('12345678-5','short',{reference:'',providedBy:'professional'}));
 const key=privateRunKey('12345678-5','x'.repeat(32),{reference:'TEST ONLY consent',providedBy:'professional'});assert.equal(key.length,64);assert.ok(!key.includes('12345678'));
 for(const v of [{rut:'12345678-5'},{nested:{fecha_nacimiento:'2000-01-01'}},{url:'https://example.org/?apikey=secret'},{api_key:'secret'},{message:'12345678-5'}])assert.throws(()=>assertPublicSafe(v));
});
test('public profiles contain aggregates, no patient narratives, replies or Q&A',()=>{
 const p=publicProfile(parseFullProfile(FULL_PROFILE,'https://www.doctoralia.cl/perfil/ana-ficticia-uno')!);assert.equal(p.rating.count,1204);assert.deepEqual(p.reviews,[]);assert.deepEqual(p.qna.items,[]);assert.ok(!JSON.stringify(p).includes('Esperé mucho'));
});
test('snapshot interrupted before pointer commit keeps previous coherent version',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'sanalupa-snapshot-'));try{const c=syntheticCatalog();const old=await publishSnapshot(c,new Map(),dir,{allowFixture:true,now:AS_OF+'T00:00:00Z'});const before=await readFile(join(dir,'data/manifest.json'),'utf8');c.professionals[0].name.value='Otra persona FICTICIA';
 await assert.rejects(publishSnapshot(c,new Map(),dir,{allowFixture:true,beforeCommit:async()=>{throw Error('disk interrupted');}}));
 assert.equal(await readFile(join(dir,'data/manifest.json'),'utf8'),before);assert.equal(hash(await readFile(join(dir,old.catalog.path),'utf8')),old.catalog.sha256);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('an institution can submit scoped offers while its declaration leaves the official title pending',()=>{
 const c=syntheticCatalog();c.professionals[0].credentials={status:'pending',evidence:null,checkedAt:null,scope:null,registryNumber:null};
 const b=batch(c);b.origin={...b.origin,sourceId:'institution-fixture',name:'Institution TEST-ONLY',authority:'institution',url:'https://example.org/',policyUrl:'https://example.org/permission'};
 const r=b.records[0];r.mode='declaration';r.registryNumber=null;r.evidenceUrl='https://example.org/official-staff';r.academic=[];r.siteIds=[c.sites[0].id];
 r.services=[{value:'Consulta',original:'Consulta',state:'declared',evidence:[],conflicts:[]}];
 r.offers=[{id:'fixture:scoped-offer',siteId:c.sites[0].id,modality:'in_person',service:r.services[0],price:{value:{currency:'CLP',kind:'exact',min:35000,max:null,conditions:'Primera consulta particular'},original:'35000 CLP',state:'declared',evidence:[],conflicts:[]},agreements:[],availableAt:null}];
 let j=importBatch(emptyJournal(),b);j=reviewEntry(j,j.entries[0].id,{action:'accept',reviewer:'Reviewer',at:AS_OF+'T12:00:00Z',reason:'TEST-ONLY institution declaration reviewed',proof:{...proof,method:'declaration_review',registryMatched:false}});
 const next=applyVerifications(c,j,AS_OF),p=next.professionals[0];assert.equal(p.credentials.status,'pending');assert.equal(p.dossier!.offers[0].price.value!.min,35000);assert.equal(p.dossier!.offers[0].price.state,'declared');
});
test('expired source rights retire records and related reviews without calling them restricted',async()=>{
 const {retireExpired}=await import('../src/retention');const c=syntheticCatalog();c.sources[0].retentionDays=1;
 const retired=retireExpired(c,'2026-10-15');assert.equal(retired.professionals.length,0);assert.equal(retired.ratings.length,0);assert.equal(retired.sites.length,0);assert.equal(retired.removedIds.length,3);assert.ok(CatalogSchema.safeParse(retired).success);
});
test('an issuer validator confirms its own academic element without granting RNPI identity',()=>{
 const c=syntheticCatalog();c.professionals[0].credentials={status:'pending',evidence:null,checkedAt:null,scope:null,registryNumber:null};
 const b=batch(c);b.origin={...b.origin,sourceId:'issuer-fixture',name:'Universidad TEST-ONLY',authority:'issuer',url:'https://example.org/',policyUrl:'https://example.org/permission'};const r=b.records[0];r.mode='declaration';r.registryNumber=null;r.evidenceUrl='https://example.org/validator';r.academic=[academic('course','Curso de comunicación')];
 let j=importBatch(emptyJournal(),b);j=reviewEntry(j,j.entries[0].id,{action:'accept',reviewer:'Reviewer',at:AS_OF+'T12:00:00Z',reason:'TEST-ONLY issuer validated this document',proof:{...proof,method:'issuer_validator',registryMatched:false}});
 const p=applyVerifications(c,j,AS_OF).professionals[0];assert.equal(p.dossier!.academic[0].name.state,'verified');assert.equal(p.dossier!.identity,'candidate');assert.equal(p.credentials.status,'pending');
});
test('documented Médico/Cirujano denomination equivalence permits official import without a fuzzy identity join',()=>{
 const c=syntheticCatalog();c.professionals[0].profession.value='Médico';const b=batch(c);b.records[0].profession='Médico cirujano';const j=importBatch(emptyJournal(),b),reviewed=reviewEntry(j,j.entries[0].id,{action:'accept',reviewer:'Reviewer',at:AS_OF+'T12:00:00Z',reason:'TEST-ONLY official denomination checked',proof});const p=applyVerifications(c,reviewed,AS_OF).professionals[0];assert.equal(p.profession.value,'Médico cirujano');assert.equal(p.dossier!.identity,'confirmed');
});
test('per-record publication expiry survives export-shaped data and does not renew a qualification',async()=>{
 const {retireExpired}=await import('../src/retention'),c=syntheticCatalog(),j=acceptedJournal(c);j.entries[0].origin.retentionDays=1;
 const published=applyVerifications(c,j,AS_OF);assert.equal(published.professionals[0].name.evidence.publicationUntil,'2026-10-16');
 const retired=retireExpired(published,'2026-10-17');assert.ok(!retired.professionals.some(p=>p.id===c.professionals[0].id));assert.equal(c.professionals[0].credentials.status,'verified');
});
