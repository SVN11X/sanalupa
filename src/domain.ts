import {canonicalProfession} from './professions';
import Fuse from 'fuse.js';
import {buildReviewIndex,scoreReviews,DEFAULT_CONFIG} from './scoring';
import {confirmedIdentity, officialIds, identityConflict, mergeProfessional} from './identity';
import {normalize, ALL_COMMUNES,CORE_COMMUNES,distanceKm, type Point} from './geo';
import type {Catalog,ProfessionalType,RatingType,SiteType} from './schema';
import {DOCTORALIA_SPECIALTIES} from './specialties';
const BASE_SPECIALTIES = [
 {name:'Cardiología',aliases:['cardiologo','cardiologa','cardiologia']},{name:'Traumatología',aliases:['traumatologo','traumatologa','traumatologia']},
 {name:'Pediatría',aliases:['pediatra','pediatria']},{name:'Medicina general',aliases:['medico general','medicina general']},
 {name:'Dermatología',aliases:['dermatologo','dermatologa','dermatologia']},{name:'Neurología',aliases:['neurologo','neurologa','neurologia']},
 {name:'Oftalmología',aliases:['oftalmologo','oftalmologa','oftalmologia']},{name:'Ginecología y obstetricia',aliases:['ginecologo','ginecologa','ginecologia','obstetricia']},
 {name:'Psiquiatría',aliases:['psiquiatra','psiquiatria']},{name:'Urología',aliases:['urologo','urologa','urologia']},
 {name:'Odontología',aliases:['dentista','odontologo','odontologa','odontologia']},{name:'Psicología',aliases:['psicologo','psicologa','psicologia']},{name:'Kinesiología',aliases:['kinesiologo','kinesiologa','kinesiologia']},
 {name:'Endocrinología',aliases:['endocrinologo','endocrinologa','endocrinologia','endocrino']},{name:'Gastroenterología',aliases:['gastroenterologo','gastroenterologa','gastroenterologia','gastro']}
];
/** Áreas reconocidas en la búsqueda escrita: las de siempre más todas las especialidades de Doctoralia. */
export const SPECIALTIES = (()=>{
 const m=new Map<string,Set<string>>();
 for(const s of [...BASE_SPECIALTIES,...DOCTORALIA_SPECIALTIES]){const set=m.get(s.name)??new Set<string>();for(const a of s.aliases)set.add(normalize(a));set.add(normalize(s.name));m.set(s.name,set);}
 return [...m].map(([name,aliases])=>({name,aliases:[...aliases]}));
})();
export function editDistance(a:string,b:string):number{const row=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){let prev=row[0];row[0]=i;for(let j=1;j<=b.length;j++){const old=row[j];row[j]=Math.min(row[j]+1,row[j-1]+1,prev+(a[i-1]===b[j-1]?0:1));prev=old;}}return row[b.length];}
export function parseQuery(query:string){
 let rest=normalize(query);let commune:string|null=null;let specialty:string|null=null;
 const consume=(aliases:{name:string;aliases:string[]}[])=>{for(const entry of aliases.sort((a,b)=>b.name.length-a.name.length)){for(const a of entry.aliases){const words=rest.split(' ');const n=a.split(' ').length;for(let i=0;i<=words.length-n;i++){const candidate=words.slice(i,i+n).join(' ');if(candidate===a||(a.length>=8&&editDistance(candidate,a)<=1)){rest=[...words.slice(0,i),...words.slice(i+n)].join(' ');return entry.name;}}}}return null;};
 commune=consume(ALL_COMMUNES.map(c=>({name:c,aliases:[normalize(c)]})));specialty=consume(SPECIALTIES.map(s=>({name:s.name,aliases:s.aliases})));
 rest=rest.replace(/\b(en|de|el|la|un|una|busco|necesito|profesional|medico|doctora|doctor)\b/g,' ').replace(/\s+/g,' ').trim();
 return {text:rest,commune,specialty};
}
/** Centro cartografiado: todo lo que no sea una consulta (practice) de un profesional publicada por una plataforma. */
export function centerSites(c:Catalog):SiteType[]{const linked=new Set(c.professionals.flatMap(p=>p.siteIds));return c.sites.filter(s=>s.active&&!(s.kind==='practice'&&linked.has(s.id)));}
export type Result={id:string;memberIds:string[];entityType:'professional'|'site';name:string;profession:string|null;specialties:string[];sites:SiteType[];professional:ProfessionalType|null;distance:number|null;ratings:RatingType[]};
const resultsCache=new WeakMap<Catalog,Map<string,Result[]>>();
export function resultsFromCatalog(c:Catalog,mode:'professional'|'site',origin:Point|null):Result[]{
 // Resultado memorizado por catálogo, modo y origen: la interfaz lo pide varias veces por render.
 const key=mode+'|'+(origin?origin.lat+','+origin.lon:'');
 let byKey=resultsCache.get(c);if(!byKey){byKey=new Map();resultsCache.set(c,byKey);}
 const hit=byKey.get(key);if(hit)return hit;
 const siteById=new Map(c.sites.map(s=>[s.id,s]));
 const ratingsBy=new Map<string,RatingType[]>();for(const r of c.ratings){const k=r.entityType+'|'+r.entityId;const l=ratingsBy.get(k);if(l)l.push(r);else ratingsBy.set(k,[r]);}
 let out:Result[];
 if(mode==='professional')out=groupProfessionals(c).map(group=>{
  // Una ficha por persona: si dos plataformas cumplen las reglas estrictas de identidad, se muestran juntas,
  // pero cada valoración conserva su fuente y su escala (nunca se promedian entre fuentes).
  const p=group.length===1?group[0]:mergeProfessional(group);
  const ids=new Set(group.map(x=>x.id));
  const sites=p.siteIds.map(id=>siteById.get(id)).filter((s):s is SiteType=>!!s&&s.active);const ds=sites.map(s=>distanceKm(origin,s.location)).filter((d):d is number=>d!==null);
  return {id:p.id,memberIds:[...ids],entityType:'professional' as const,name:p.name.value,profession:p.profession.value,specialties:p.specialties.map(s=>s.name),sites,professional:p,distance:ds.length?Math.min(...ds):null,ratings:[...ids].flatMap(id=>ratingsBy.get('professional|'+id)??[])};
 });
 // La pestaña Centros muestra solo centros cartografiados; las consultas de plataformas (tipo practice) se ven dentro de cada profesional.
 else out=centerSites(c).map(s=>({id:s.id,memberIds:[s.id],entityType:'site' as const,name:s.name.value,profession:null,specialties:s.services.map(x=>x.value),sites:[s],professional:null,distance:distanceKm(origin,s.location),ratings:ratingsBy.get('site|'+s.id)??[]}));
 byKey.set(key,out);return out;
}
type GroupStats={count:number;weighted:number;n:number};
const statsCache=new WeakMap<RatingType[],Map<string,GroupStats>>();
const groupKey=(x:RatingType)=>[x.sourceId,x.comparableGroup,x.scaleMin,x.scaleMax].join('|');
/** Suma de opiniones y de nota × opiniones por fuente, grupo y escala. Se calcula una vez por lista de valoraciones. */
function groupStats(group:RatingType[]){
 let m=statsCache.get(group);if(m)return m;m=new Map();
 for(const x of group){if(!(x.mayDerive&&x.score!==null&&x.entityType==='professional'&&x.totalCount>0))continue;const k=groupKey(x);const g=m.get(k)??{count:0,weighted:0,n:0};g.count+=x.totalCount;g.weighted+=x.score*x.totalCount;g.n++;m.set(k,g);}
 statsCache.set(group,m);return m;
}
export function bayesianScore(r:RatingType,group:RatingType[],m=20,minCount=5):number|null{
 // Ajuste por volumen: acerca al promedio de su grupo (misma fuente y especialidad) a quien tiene pocas opiniones.
 if(!r.mayDerive||r.score===null||!Number.isFinite(m)||m<=0||r.totalCount<minCount)return null;
 const peers=groupStats(group).get(groupKey(r));
 if(r.entityType!=='professional'||!peers||peers.n<3)return null;
 const c=peers.weighted/peers.count;
 return r.totalCount/(r.totalCount+m)*r.score+m/(r.totalCount+m)*c;
}
export type Filters={query:string;commune:string;specialty:string;profession:string;verified:boolean;favoritesOnly:boolean;expanded:boolean;sort:'name'|'distance'|'rating'|'match';ratingSource:string;minCount:number;service?:string;modality?:string;population?:string;language?:string;accessibility?:string;budget?:string;agreement?:string;availableBy?:string;certifiedSpecialty?:boolean;siteId?:string};
/** Fuente usada para ordenar si no se elige: la que tiene más valoraciones de profesionales con permiso de derivación. */
export function defaultRatingSource(ratings:RatingType[]):string{const n=new Map<string,number>();for(const r of ratings)if(r.entityType==='professional'&&r.mayDerive)n.set(r.sourceId,(n.get(r.sourceId)??0)+1);return [...n.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0]?.[0]??'';}
const fuseCache=new WeakMap<Result[],Fuse<Result>>();
const hayCache=new WeakMap<Result[],Map<Result,string>>();
const collator=new Intl.Collator('es');
export function searchResults(rows:Result[],f:Filters,favorites:string[],ratings:RatingType[]){
 const p=parseQuery(f.query);const commune=f.commune||p.commune,specialty=f.specialty||p.specialty;
 let results=rows.filter(r=>(f.expanded||r.sites.some(s=>s.commune&&CORE_COMMUNES.some(c=>c===s.commune?.value))||!r.sites.length||r.sites.some(s=>!s.commune))&&(!commune||r.sites.some(s=>s.commune?.value===commune))&&(!specialty||r.specialties.some(s=>normalize(s)===normalize(specialty)))&&(!f.profession||canonicalProfession(r.profession??'')===canonicalProfession(f.profession))&&(!f.verified||r.professional?.credentials.status==='verified')&&(!f.service||r.professional?.dossier?.services.some(s=>normalize(s.value??'')===normalize(f.service!)))&&(!f.modality||(f.modality==='online'?r.professional?.online===true:r.sites.length>0))&&(!f.favoritesOnly||favorites.includes(r.id)));
 if(p.text){
  // Camino rápido: si todas las palabras aparecen tal cual (sin tildes ni mayúsculas) en el nombre, profesión,
  // especialidades o sedes, basta con eso. Si no hay coincidencias exactas, se usa la búsqueda tolerante a errores.
  const words=p.text.split(' ').filter(Boolean);
  let hay=hayCache.get(rows);
  if(!hay){hay=new Map(rows.map(r=>[r,normalize([r.name,r.profession??'',...r.specialties,...r.sites.flatMap(s=>[s.name.value,s.address?.value??''])].join(' '))]));hayCache.set(rows,hay);}
  const exact=results.filter(r=>words.every(w=>hay!.get(r)?.includes(w)));
  if(exact.length)results=exact;else{
  // El índice de búsqueda se arma una sola vez por lista completa; luego se conservan solo las filas que pasaron los filtros.
  let fuse=fuseCache.get(rows);
  if(!fuse){fuse=new Fuse(rows,{keys:['name','profession','specialties','sites.name.value','sites.address.value'],threshold:0.34,ignoreLocation:true,getFn:(obj,path)=>{const val=Fuse.config.getFn(obj,path);return Array.isArray(val)?val.map(x=>normalize(String(x))):normalize(String(val??''));}});fuseCache.set(rows,fuse);}
  const allowed=new Set(results);results=fuse.search(p.text).map(x=>x.item).filter(x=>allowed.has(x));
 }}
 const source=f.ratingSource||defaultRatingSource(ratings);
 const cohort=specialty||f.profession;
 const reviewIndex=f.sort==='rating'&&cohort?buildReviewIndex(rows.flatMap(r=>r.professional?[r.professional]:[]),ratings):null;
 const reviewDate=ratings.reduce((latest,r)=>r.extractedAt>latest?r.extractedAt:latest,'1970-01-01').slice(0,10);
 const scoreCache=new Map<string,number|null>();
 const score=(r:Result)=>{if(!scoreCache.has(r.id)){const asOf=reviewDate;scoreCache.set(r.id,reviewIndex&&cohort?scoreReviews(r.id,source,cohort,reviewIndex,asOf,{...DEFAULT_CONFIG,minReviews:f.minCount}).value:null);}return scoreCache.get(r.id)!;};
 return results.sort((a,b)=>{if(f.sort==='distance'){const d=(a.distance??Infinity)-(b.distance??Infinity);if(d&&!Number.isNaN(d))return d;}if(f.sort==='rating'){const d=(score(b)??-Infinity)-(score(a)??-Infinity);if(d&&!Number.isNaN(d))return d;}return collator.compare(a.name,b.name);});
}
/** Nombre de persona normalizado, sin títulos. */
export const personKey=(name:string)=>normalize(name.replace(/^\s*(dr|dra|doctor|doctora)\.?\s+/i,''));
/** Calle + número normalizados, para comparar direcciones de consulta. */
export function streetNumberKey(address:string|null|undefined):string|null{if(!address)return null;const n=normalize(address).replace(/\b(avenida|av|calle|pasaje|psje)\b/g,' ').replace(/\s+/g,' ').trim();const m=n.match(/^(.*?\D)\s*(\d+)\b/);return m?m[1].trim()+' '+m[2]:null;}
/** Unión oficial por autoridad/registro e identidad compatible. Nombre y sede generan revisión. */
export function sameIdentity(a:ProfessionalType,b:ProfessionalType,_sites:SiteType[]=[]):boolean{return confirmedIdentity(a,b);}

/** Uniones fuertes, estables, reversibles al reconstruir desde las fichas originales. */
export function groupProfessionals(c:Catalog):ProfessionalType[][]{
 const active=c.professionals.filter(p=>p.active).sort((a,b)=>a.id.localeCompare(b.id));
 const groups=new Map(active.map(p=>[p.id,[p]]));
 const owner=new Map(active.map(p=>[p.id,p.id]));
 const buckets=new Map<string,ProfessionalType[]>();
 for(const p of active)for(const [authority,ns] of officialIds(p))for(const n of ns){const k=authority+'|'+n;const b=buckets.get(k)??[];b.push(p);buckets.set(k,b);}
 for(const [,list] of [...buckets].sort(([a],[b])=>a.localeCompare(b)))for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
  const a=list[i],b=list[j],ra=owner.get(a.id)!,rb=owner.get(b.id)!;if(ra===rb||!sameIdentity(a,b))continue;
  const combined=[...groups.get(ra)!,...groups.get(rb)!];if(identityConflict(combined))continue;
  const kept=ra<rb?ra:rb;groups.delete(ra);groups.delete(rb);groups.set(kept,combined);for(const p of combined)owner.set(p.id,kept);
 }
 return [...groups.values()].map(g=>g.sort((a,b)=>a.id.localeCompare(b.id))).sort((a,b)=>a[0].id.localeCompare(b[0].id));
}
/** Nombre/profesión/dirección solo descubren candidatos para revisión. */
export function identityCandidates(c:Catalog){const buckets=new Map<string,ProfessionalType[]>();for(const p of c.professionals){const key=personKey(p.name.value);const group=buckets.get(key)??[];group.push(p);buckets.set(key,group);}return [...buckets.values()].filter(g=>g.length>1).map(g=>({ids:g.map(p=>p.id).sort(),reason:'Nombre coincidente; requiere evidencia de identidad',conflict:identityConflict(g)}));}
