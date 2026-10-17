import type {DoctoraliaProfile} from '../src/doctoralia';
import {emptyDossier,missingFact,type Fact,type Dossier,type PublicEvidence} from '../src/facts';
import {normalize} from '../src/geo';
import {siteKey} from './doctoralia-crawl';
import {shortHash} from './adapters/common';

/** Indexación de hechos declarados, sin convertir texto libre en título ni servicio global en arancel por sede. */
export function normalizeProfile(p:DoctoraliaProfile,checkedAt:string):Dossier{
 const id='doctoralia:'+p.slug,d=emptyDossier(id);
 const ev=(scope:PublicEvidence['scope'],locator:string):PublicEvidence=>({id:'ev:'+shortHash(id+'|'+scope+'|'+locator),sourceId:'doctoralia',url:p.url,locator,checkedAt,authority:'directory',scope,decisionId:null});
 const fact=(value:string,scope:PublicEvidence['scope'],locator:string):Fact=>({value:value.slice(0,1500),original:value.slice(0,1500),state:'declared',evidence:[ev(scope,locator)],conflicts:[]});
 d.academic=p.education.map((s,i)=>({id:`${id}:education:${i}`,category:/\bdiplomad[oa]\b/i.test(s)?'diploma' as const:/\bcurso\b/i.test(s)?'course' as const:'unclassified' as const,
  name:fact(s,'education','education['+i+']'),institution:null,recognizingEntity:null,certifier:null,grantedAt:null,expiresAt:null,ruleId:null}));
 d.languages=p.languages.map((s,i)=>fact(s,'preference','languages['+i+']'));
 d.populations=p.patients.filter(s=>!/(algunas|direcciones|some)/i.test(s)).map((s,i)=>fact(s,'service','patients['+i+']'));
 d.services=[...new Set(p.services.map(s=>s.name))].map((s,i)=>fact(s,'service','services['+i+']'));
 for(const [i,c] of p.consultations.entries()){
  const siteId=c.commune&&c.street?'doctoralia:site:'+siteKey(c.street,c.commune):null;
  if(siteId)d.links.push({siteId,evidence:[ev('site','consultations['+i+']')],state:'declared',checkedAt});
 }
 // Precio global informado, con sede/modalidad desconocidas. No se replica a cada consulta ni convenio.
 for(const [i,s] of p.services.entries())d.offers.push({
  id:'offer:'+shortHash(id+'|'+i),siteId:null,modality:null,service:fact(s.name,'service','services['+i+']'),
  price:s.price===null?missingFact():{value:{currency:'CLP',kind:s.from?'from':'exact',min:s.price,max:null,conditions:'Declarado a nivel de perfil; confirmar sede, modalidad y cobertura'},original:s.priceText,state:'declared',evidence:[ev('price','services['+i+'].price')],conflicts:[]},agreements:[],availableAt:null});
 return d;
}
