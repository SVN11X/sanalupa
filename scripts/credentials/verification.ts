import {canonicalProfession} from '../../src/professions';
import {z} from 'zod';
import {createHash,randomUUID} from 'node:crypto';
import {Url,DateText} from '../../src/evidence';
import {AcademicFact,Offer,StringFact,emptyDossier,type Dossier,type Fact, type PublicEvidence} from '../../src/facts';
import {CatalogSchema,type Catalog,type EvidenceType,type ProfessionalType} from '../../src/schema';
import {nameKey,identityConflict} from '../../src/identity';
import {normalize} from '../../src/geo';
import {specialtyValidity} from './rules';
import {assertPublicSafe} from '../../src/privacy';

export const VerificationRecord=z.object({professionalId:z.string().regex(/^[a-z0-9:-]+$/),name:z.string().min(3).max(180),profession:z.string().min(3).max(180),
 registryNumber:z.string().regex(/^\d{1,9}$/).nullable(),registryAuthority:z.string().min(2).max(80),aliases:z.array(z.string().min(3).max(180)),
 mode:z.enum(['declaration','official_verification']),evidenceUrl:Url,recordLocator:z.string().min(8).max(300),checkedAt:DateText,
 academic:z.array(AcademicFact),siteIds:z.array(z.string()),services:z.array(StringFact),languages:z.array(StringFact),populations:z.array(StringFact),accessibility:z.array(StringFact),offers:z.array(Offer),
}).strict();
export const VerificationBatch=z.object({version:z.literal(2),origin:z.object({sourceId:z.string().regex(/^[a-z0-9-]+$/),name:z.string(),url:Url,policyUrl:Url,
 authority:z.enum(['official_registry','issuer','institution','holder']),publishAllowed:z.boolean(),retentionDays:z.number().int().min(1).max(3650),grantReference:z.string().min(8).max(300)}).strict(),records:z.array(VerificationRecord).min(1).max(1000)}).strict();
export const ReviewProof=z.object({method:z.enum(['official_lookup','official_certificate_validator','issuer_validator','declaration_review']),
 registryMatched:z.boolean(),nameMatched:z.boolean(),professionMatched:z.boolean(),authenticityChecked:z.boolean(),
 documentSha256:z.string().regex(/^[a-f0-9]{64}$/),certificateCode:z.string().min(5).max(120),validationLocator:z.string().min(8).max(300),validatedAt:DateText}).strict();
export type Batch=z.infer<typeof VerificationBatch>;
export type ReviewEvent={id:string;at:string;reviewer:string;action:'accept'|'reject'|'revert'|'correct';reason:string;previousRecord?:unknown;proof:z.infer<typeof ReviewProof>|null};
export type Entry={id:string;origin:Batch['origin'];record:Batch['records'][number];status:'pending'|'accepted'|'rejected';history:ReviewEvent[]};
export type Journal={version:2;entries:Entry[]};
export const emptyJournal=():Journal=>({version:2,entries:[]});
export function importBatch(journal:Journal,input:unknown):Journal{
 const batch=VerificationBatch.parse(input);assertPublicSafe(batch);
 if(batch.origin.authority==='official_registry'&&batch.origin.sourceId!=='rnpi')throw Error('rnpi_source_identity_required');
 if(!batch.origin.publishAllowed)throw Error('publication_grant_required');
 const entries=[...journal.entries];
 for(const record of batch.records){const id=createHash('sha256').update(JSON.stringify([batch.origin,record])).digest('hex').slice(0,24);
  if(!entries.some(x=>x.id===id))entries.push({id,origin:batch.origin,record,status:'pending',history:[]});}
 return {version:2,entries};
}
export function reviewEntry(journal:Journal,id:string,event:Omit<ReviewEvent,'id'>,replacement?:unknown):Journal{
 const entry=journal.entries.find(x=>x.id===id);if(!entry)throw Error('review_entry_not_found');
 if(!event.reviewer.trim()||event.reason.trim().length<8||!Number.isFinite(Date.parse(event.at)))throw Error('review_audit_required');
 const next=structuredClone(journal),target=next.entries.find(x=>x.id===id)!;
 if(event.action==='accept'){
  const proof=ReviewProof.parse(event.proof);
  if(!proof.nameMatched||!proof.professionMatched||!proof.authenticityChecked)throw Error('identity_and_authenticity_checks_required');
  if(entry.record.mode==='official_verification'&&(!proof.registryMatched||!entry.record.registryNumber||entry.origin.authority!=='official_registry'||proof.method==='declaration_review'))throw Error('official_verification_requires_registry_contrast');
  if(proof.validatedAt.slice(0,10)!==entry.record.checkedAt.slice(0,10)||Date.parse(proof.validatedAt)>Date.parse(event.at))throw Error('evidence_date_mismatch');
  const host=new URL(entry.record.evidenceUrl).hostname;
  if(entry.origin.authority==='official_registry'&&!['rnpi.superdesalud.gob.cl','rnpi.supersalud.gob.cl','www.superdesalud.gob.cl','www.supersalud.gob.cl'].includes(host))throw Error('official_evidence_host_required');
  if(entry.record.mode==='official_verification'&&!entry.record.recordLocator.includes(entry.record.registryNumber!))throw Error('registry_specific_locator_required');
  target.status='accepted';
 }else if(event.action==='reject')target.status='rejected';else if(event.action==='revert'){target.status='pending';const last=target.history.at(-1);if(last?.action==='correct'&&last.previousRecord)target.record=VerificationRecord.parse(last.previousRecord);}else{
  event={...event,previousRecord:target.record};target.record=VerificationRecord.parse(replacement);target.status='pending';
 }
 target.history.push({...event,id:randomUUID()});return next;
}
function reviewedFact<T>(f:Fact<T>,entry:Entry,scope:PublicEvidence['scope'],decisionId:string,official:boolean):Fact<T>{
 if(f.value===null)return f;
 const issuerValidated=entry.history.some(h=>h.action==='accept'&&h.proof?.method==='issuer_validator');
 const allowed=official&&entry.origin.authority==='official_registry'&&['title','specialty'].includes(scope)||entry.origin.authority==='issuer'&&issuerValidated&&['education','title'].includes(scope);
 const publicationUntil=new Date(Date.parse(entry.record.checkedAt)+entry.origin.retentionDays*86400000).toISOString().slice(0,10);
 const evidence:PublicEvidence={publicationUntil,id:entry.id+':'+scope+':'+decisionId,sourceId:entry.origin.sourceId,url:entry.record.evidenceUrl,locator:entry.record.recordLocator,checkedAt:entry.record.checkedAt,authority:entry.origin.authority,scope,decisionId};
 return {...f,state:allowed?'verified':'declared',evidence:[evidence],conflicts:[]};
}
/** Reproyección desde fuentes originales: revertir decisiones retira sus efectos sin editar los orígenes. */
export function applyVerifications(input:Catalog,journal:Journal,asOf:string):Catalog{
 const c=structuredClone(input);
 for(const entry of journal.entries.filter(x=>x.status==='accepted').sort((a,b)=>a.id.localeCompare(b.id))){
  const r=VerificationRecord.parse(entry.record),origin=VerificationBatch.shape.origin.parse(entry.origin);
  const decision=[...entry.history].reverse().find(h=>h.action==='accept');if(!decision||!decision.proof)throw Error('accepted_entry_missing_review');
  ReviewProof.parse(decision.proof);if(!origin.publishAllowed)continue;
  // Los antecedentes históricos pueden permanecer; datos de atención respetan su retención individual.
  const retained=(Date.parse(asOf)-Date.parse(r.checkedAt))/86400000<=origin.retentionDays;
  if(!retained)continue;
  const source=c.sources.find(s=>s.id===origin.sourceId);
  const sourceEntry={id:origin.sourceId,name:origin.name,owner:origin.name,url:origin.url,policyUrl:origin.policyUrl,status:'enabled',license:'Revisión individual de publicación; no licencia abierta',mayPublish:true,mayRetain:true,mayDerive:false,reviewedAt:r.checkedAt,attribution:origin.name,retentionDays:origin.retentionDays,notes:'Solo antecedentes con decisión individual y alcance en cada evidencia.'} as Catalog['sources'][number];
  if(!source)c.sources.push(sourceEntry);else if(source.status!=='enabled'||!source.mayPublish)c.sources[c.sources.indexOf(source)]=sourceEntry;
  const publicationUntil=new Date(Date.parse(r.checkedAt)+origin.retentionDays*86400000).toISOString().slice(0,10);
  const ev:EvidenceType={publicationUntil,sourceId:origin.sourceId,url:r.evidenceUrl,checkedAt:r.checkedAt,sourceUpdatedAt:null,statement:r.mode==='official_verification'?'official':'declared'};
  let p=c.professionals.find(p=>p.id===r.professionalId);
  if(!p){p={id:r.professionalId,name:{value:r.name,evidence:ev},profession:{value:r.profession,evidence:ev},specialties:[],siteIds:[],credentials:{status:'pending',evidence:null,checkedAt:null,scope:null,registryNumber:null},identityEvidence:ev,profileLinks:[{value:r.evidenceUrl,evidence:ev}],active:true};c.professionals.push(p);}
  if(![r.name,...r.aliases].some(n=>nameKey(n)===nameKey(p!.name.value))||canonicalProfession(r.profession)!==canonicalProfession(p.profession.value))throw Error('review_identity_mismatch');
  if(r.siteIds.some(id=>!c.sites.some(s=>s.id===id)))throw Error('review_site_missing');
  const d:Dossier=p.dossier??emptyDossier(p.id),official=r.mode==='official_verification';
  const fact=<T>(f:Fact<T>,scope:PublicEvidence['scope'])=>reviewedFact(f,entry,scope,decision.id,official);
  if(official){
   d.identifiers.push({authority:r.registryAuthority,number:r.registryNumber!,confirmed:true,evidence:[{publicationUntil,id:entry.id+':identity',sourceId:origin.sourceId,url:r.evidenceUrl,locator:r.recordLocator,checkedAt:r.checkedAt,authority:'official_registry',scope:'identity',decisionId:decision.id}]});
   p.name={value:r.name,evidence:ev};p.profession={value:r.profession,evidence:ev};d.identity='confirmed';d.aliases=[...new Set([...d.aliases,...r.aliases,r.name])];p.identityEvidence=ev;
  }
  for(const a of r.academic){const scope=a.category==='professional_title'?'title':['specialty','subspecialty'].includes(a.category)?'specialty':'education';
   const reviewed={...a,name:fact(a.name,scope),institution:a.institution?fact(a.institution,scope):null,recognizingEntity:a.recognizingEntity?fact(a.recognizingEntity,scope):null,certifier:a.certifier?fact(a.certifier,scope):null};
   const previous=d.academic.find(x=>x.id===a.id);if(previous&&JSON.stringify(previous.name.value)!==JSON.stringify(a.name.value)){d.conflicts.push('Antecedente académico con valores incompatibles: '+a.id);reviewed.name.state='conflicted';reviewed.name.conflicts.push('Valor anterior incompatible');}
   d.academic=d.academic.filter(x=>x.id!==a.id);d.academic.push(reviewed);
   if(official&&reviewed.name.state==='verified'&&a.category==='professional_title')p.credentials={status:'verified',evidence:ev,checkedAt:r.checkedAt,scope:'Título: '+a.name.value,registryNumber:r.registryNumber};
   if(reviewed.name.state==='verified'&&a.category==='specialty'&&['current','extended'].includes(specialtyValidity(reviewed,asOf))){p.specialties=p.specialties.filter(s=>normalize(s.name)!==normalize(a.name.value??''));p.specialties.push({name:a.name.value!,kind:'registered',evidence:ev});}
  }
  for(const k of ['services','languages','populations','accessibility'] as const){const scope=k==='services'||k==='populations'?'service':'preference';d[k].push(...r[k].map(f=>fact(f,scope)));}
  for(const offer of r.offers){if(offer.siteId&&!r.siteIds.includes(offer.siteId)&&!p.siteIds.includes(offer.siteId))throw Error('offer_site_not_linked');d.offers.push({...offer,service:fact(offer.service,'service'),price:fact(offer.price,'price'),agreements:offer.agreements.map(f=>fact(f,'coverage')),availableAt:offer.availableAt?fact(offer.availableAt,'preference'):null});}
  for(const key of ['identifiers','academic','services','languages','populations','accessibility','offers','links'] as const)(d[key] as unknown[])=[...new Map((d[key] as unknown[]).map(x=>[JSON.stringify(x),x])).values()];
  p.siteIds=[...new Set([...p.siteIds,...r.siteIds])];p.dossier=d;
  if(identityConflict([p])){d.identity='conflicted';d.conflicts.push('Dos números oficiales de la misma autoridad requieren resolución');}
 }
 c.schemaVersion=2;assertPublicSafe(c);return CatalogSchema.parse(c);
}
