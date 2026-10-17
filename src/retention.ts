import type {Catalog,EvidenceType} from './schema';
import type {PublicEvidence,Fact,Dossier} from './facts';
/** Expiración de publicación, independiente de las rúbricas de actualidad y de la habilitación. */
export function retireExpired(catalog:Catalog,asOf:string):Catalog{
 const days=new Map(catalog.sources.flatMap(s=>s.retentionDays!==undefined?[[s.id,s.retentionDays] as const]:s.id==='doctoralia'?[['doctoralia',60] as const]:[]));
 const alive=(e:Pick<EvidenceType,'sourceId'|'checkedAt'|'publicationUntil'>|PublicEvidence)=>(!e.publicationUntil||asOf<=e.publicationUntil)&&(Date.parse(asOf)-Date.parse(e.checkedAt))/86400000<=(days.get(e.sourceId)??Infinity);
 const sourcesOfFact=(f:Fact<unknown>)=>f.evidence.some(alive);
 const sites=catalog.sites.filter(s=>alive(s.name.evidence)&&(!s.address||alive(s.address.evidence))),siteIds=new Set(sites.map(s=>s.id));
 const retired:string[]=[];
 const professionals=catalog.professionals.flatMap(p=>{
  if(!alive(p.name.evidence)||!alive(p.profession.evidence)){retired.push(p.id);return [];}
  const d=p.dossier?structuredClone(p.dossier):undefined;
  if(d){
   d.identifiers=d.identifiers.map(i=>({...i,evidence:i.evidence.filter(alive)})).filter(i=>i.evidence.length);
   if(d.identity==='confirmed'&&!d.identifiers.some(i=>i.confirmed))d.identity='candidate';
   d.academic=d.academic.filter(a=>sourcesOfFact(a.name));
   for(const k of ['services','languages','populations','accessibility'] as const)d[k]=d[k].filter(sourcesOfFact);
   d.offers=d.offers.filter(o=>sourcesOfFact(o.service)).map(o=>({...o,price:sourcesOfFact(o.price)?o.price:{value:null,original:null,state:'missing' as const,evidence:[],conflicts:[]},agreements:o.agreements.filter(sourcesOfFact),availableAt:o.availableAt&&sourcesOfFact(o.availableAt)?o.availableAt:null}));
   d.links=d.links.filter(l=>l.evidence.some(alive)&&siteIds.has(l.siteId));d.restrictions=d.restrictions.filter(r=>alive(r.evidence));
  }
  const linked=p.siteIds.filter(id=>siteIds.has(id)&&(!p.dossier?.links.some(l=>l.siteId===id)||d?.links.some(l=>l.siteId===id)));
  const credentials=p.credentials.evidence&&!alive(p.credentials.evidence)?{status:'pending' as const,evidence:null,checkedAt:null,scope:null,registryNumber:null}:p.credentials;
  return [{...p,credentials,siteIds:linked,specialties:p.specialties.filter(s=>alive(s.evidence)),profileLinks:p.profileLinks.filter(l=>alive(l.evidence)),identityEvidence:p.identityEvidence&&alive(p.identityEvidence)?p.identityEvidence:p.name.evidence,...d?{dossier:{...d,offers:d.offers.filter(o=>o.siteId===null||linked.includes(o.siteId))}}:{}}];
 });
 const ids=new Set(professionals.map(p=>p.id));
 return {...catalog,professionals,sites,ratings:catalog.ratings.filter(r=>alive({sourceId:r.sourceId,checkedAt:r.extractedAt})&&(r.entityType==='professional'?ids.has(r.entityId):r.entityType==='site'?siteIds.has(r.entityId):true)),removedIds:[...new Set([...catalog.removedIds,...retired])]};
}
