import type {Catalog} from '../../src/schema';
import {usable} from '../../src/facts';
export type EnrichmentTask={id:string;professionalId:string;field:string;kind:'verify'|'refresh'|'discover';domain:string;reason:string;priority:number;cost:number;createdAt:string;nextRunAt:string;attempts:number;state:'pending'|'blocked_external'|'complete'|'failed';lastAttempt:string|null;lastSuccess:string|null;lastFailure:string|null};
export function inventory(c:Catalog,asOf:string){return c.professionals.map(p=>{const d=p.dossier;const missing:string[]=[];
 if(d?.identity!=='confirmed'||!d.academic.some(a=>a.category==='professional_title'&&a.name.state==='verified'))missing.push('identity_title');
 if(p.specialties.length&&!p.specialties.some(s=>s.kind==='registered'))missing.push('certified_specialty');
 if(!p.siteIds.length&&!p.online)missing.push('site');
 if(!p.siteIds.some(id=>c.sites.find(s=>s.id===id)?.contactUrl)&&!p.profileLinks.length)missing.push('contact');
 if(!d?.offers.some(o=>!!o.modality&&(o.modality==='online'||!!o.siteId)&&usable(o.price,asOf,'price')))missing.push('price');
 if(!d?.offers.some(o=>o.agreements.some(f=>usable(f,asOf,'coverage'))))missing.push('coverage');
 if(!d?.services.length)missing.push('services');
 return {professionalId:p.id,missing};});}
/** Beneficio/coste + antigüedad, heurística de trabajo ajena a cualquier nota del profesional. */
export function planEnrichment(c:Catalog,asOf:string,previous:EnrichmentTask[]=[]):EnrichmentTask[]{
 const before=new Map(previous.map(t=>[t.id,t]));const tasks:EnrichmentTask[]=[];
 for(const row of inventory(c,asOf))for(const field of row.missing){
  const id=row.professionalId+'|'+field,old=before.get(id);const verify=['identity_title','certified_specialty'].includes(field),cost=verify?3:1;
  const createdAt=old?.createdAt??asOf,age=Math.max(0,(Date.parse(asOf)-Date.parse(createdAt))/86400000);
  tasks.push({...old,id,professionalId:row.professionalId,field,kind:verify?'verify':'refresh',domain:verify?'rnpi.superdesalud.gob.cl':'assisted',reason:'Falta antecedente utilizable: '+field,priority:(verify?100:field==='site'||field==='contact'?60:30)/cost+Math.min(age,365)/7,cost,createdAt,nextRunAt:old?.nextRunAt??asOf,attempts:old?.attempts??0,state:old?.state==='complete'?'pending':old?.state??'pending',lastAttempt:old?.lastAttempt??null,lastSuccess:old?.lastSuccess??null,lastFailure:old?.lastFailure??null});
 }
 return tasks.sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));
}
/** Ciclo reservado 60% verificación, 30% refresco, 10% expansión; cede presupuesto si la cola está vacía. */
export function scheduleTasks(tasks:EnrichmentTask[],asOf:string,budget:number,perDomain=20){
 const due=tasks.filter(t=>t.state!=='complete'&&t.nextRunAt<=asOf).sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));
 const queues={verify:due.filter(t=>t.kind==='verify'),refresh:due.filter(t=>t.kind==='refresh'),discover:due.filter(t=>t.kind==='discover')};
 const cycle:EnrichmentTask['kind'][]=['verify','refresh','verify','verify','refresh','verify','discover','verify','refresh','verify'];
 const selected:EnrichmentTask[]=[],domains=new Map<string,number>();let i=0;
 while(selected.length<budget&&Object.values(queues).some(q=>q.length)){
  const desired=cycle[i++%cycle.length];const q=queues[desired].length?queues[desired]:Object.values(queues).find(q=>q.length)!;const t=q.shift()!;
  if((domains.get(t.domain)??0)>=perDomain)continue;domains.set(t.domain,(domains.get(t.domain)??0)+1);selected.push(t);
 }
 return selected;
}
