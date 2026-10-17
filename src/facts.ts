import {z} from 'zod';
import {DateText, Url} from './evidence';

export const FactState = z.enum(['missing','declared','verified','conflicted','stale','unavailable']);
export const FactEvidence = z.object({
  id:z.string().min(1), sourceId:z.string().min(1), url:Url,
  locator:z.string().min(3).max(300), checkedAt:DateText,
  authority:z.enum(['official_registry','issuer','institution','directory','map','holder']),
  scope:z.enum(['identity','title','specialty','education','site','service','price','coverage','preference','restriction']),
  decisionId:z.string().nullable(), publicationUntil:DateText.optional(),
}).strict();
export function factSchema<T extends z.ZodType>(value:T) {
  return z.object({value:value.nullable(), original:z.string().max(1500).nullable(), state:FactState,
    evidence:z.array(FactEvidence), conflicts:z.array(z.string().max(300)),
  }).strict().superRefine((f,ctx)=>{
    if(f.state==='verified' && (!f.evidence.length || (f as {value?:unknown}).value===null))ctx.addIssue({code:'custom',message:'Hecho verificado sin evidencia/valor'});
    if(f.state==='verified' && f.evidence.some(e=>e.authority==='directory'||e.authority==='map'||e.authority==='holder'))ctx.addIssue({code:'custom',message:'Declaración no acredita verificación'});
    if(f.state==='conflicted'&&!f.conflicts.length)ctx.addIssue({code:'custom',message:'Conflicto sin motivo'});
  });
}
export const StringFact = factSchema(z.string().min(1).max(1500));
export const AcademicFact = z.object({
  id:z.string(), category:z.enum(['professional_title','academic_degree','specialty','subspecialty','diploma','course','unclassified']),
  name:StringFact, institution:StringFact.nullable(), recognizingEntity:StringFact.nullable(), certifier:StringFact.nullable(),
  grantedAt:DateText.nullable(), expiresAt:DateText.nullable(), ruleId:z.string().nullable(),
}).strict().superRefine((a,ctx)=>{
  if(a.name.state==='verified' && !a.name.evidence.some(e=>
    e.scope===(a.category==='professional_title'?'title':['specialty','subspecialty'].includes(a.category)?'specialty':'education')
    && ['official_registry','issuer'].includes(e.authority)))ctx.addIssue({code:'custom',message:'Autoridad sin alcance académico pertinente'});
  if(['dr','dra','dr.','dra.','ps','ps.'].includes(a.name.value?.toLowerCase()??'') && a.category!=='unclassified')ctx.addIssue({code:'custom',message:'Tratamiento no es grado académico'});
  if(['specialty','subspecialty'].includes(a.category)&&/\b(diplomado|curso)\b/i.test(a.name.value??''))ctx.addIssue({code:'custom',message:'Curso o diplomado no es especialidad'});
});
export const Price = z.object({currency:z.literal('CLP'),kind:z.enum(['exact','from','range']),min:z.number().nonnegative(),max:z.number().nonnegative().nullable(),conditions:z.string().max(400)}).strict().refine(p=>p.kind!=='range'||p.max!==null&&p.max>=p.min,'Rango inválido');
export const Offer = z.object({id:z.string(),siteId:z.string().nullable(),modality:z.enum(['online','in_person']).nullable(),
  service:StringFact, price:factSchema(Price), agreements:z.array(StringFact),
  availableAt:StringFact.nullable(), // Una reserva no es una plaza disponible.
}).strict();
export const DossierSchema = z.object({
  version:z.literal(2),canonicalId:z.string(),
  identity:z.enum(['candidate','confirmed','conflicted']), aliases:z.array(z.string().max(180)),
  identifiers:z.array(z.object({authority:z.string(),number:z.string().max(80),confirmed:z.boolean(),evidence:z.array(FactEvidence)}).strict()),
  academic:z.array(AcademicFact), languages:z.array(StringFact), populations:z.array(StringFact), accessibility:z.array(StringFact),
  services:z.array(StringFact), offers:z.array(Offer),
  links:z.array(z.object({siteId:z.string(),evidence:z.array(FactEvidence),state:FactState,checkedAt:DateText}).strict()),
  restrictions:z.array(z.object({profession:z.string(),scope:z.string(),from:DateText,until:DateText,evidence:FactEvidence}).strict()),
  conflicts:z.array(z.string().max(300)),
}).strict().superRefine((d,ctx)=>{
  if(d.identity==='confirmed'&&!d.identifiers.some(i=>i.confirmed&&i.evidence.some(e=>e.scope==='identity'&&e.authority==='official_registry'&&e.decisionId)))ctx.addIssue({code:'custom',message:'Identidad sin contraste oficial revisado'});
  if(d.restrictions.some(r=>r.evidence.authority!=='official_registry'||r.evidence.scope!=='restriction'||!r.evidence.decisionId))ctx.addIssue({code:'custom',message:'Restricción sin evidencia oficial revisada'});
});
export type Fact<T=string>={value:T|null;original:string|null;state:z.infer<typeof FactState>;evidence:z.infer<typeof FactEvidence>[];conflicts:string[]};
export type Dossier=z.infer<typeof DossierSchema>;
export type Academic=z.infer<typeof AcademicFact>;
export type PublicEvidence=z.infer<typeof FactEvidence>;
export type ServiceOffer=z.infer<typeof Offer>;
export const missingFact=<T=string>():Fact<T>=>({value:null,original:null,state:'missing',evidence:[],conflicts:[]});
export const emptyDossier=(id:string):Dossier=>({version:2,canonicalId:id,identity:'candidate',aliases:[],identifiers:[],academic:[],languages:[],populations:[],accessibility:[],services:[],offers:[],links:[],restrictions:[],conflicts:[]});

/** Refresco por campo, independiente de validez legal. Fechas históricas no caducan. */
export const FRESHNESS_DAYS:Record<PublicEvidence['scope'],number>={identity:365,title:Infinity,specialty:365,education:Infinity,site:60,service:90,price:30,coverage:30,preference:180,restriction:7};
export function usable(f:Fact<unknown>,asOf:string,scope?:PublicEvidence['scope']):boolean {
  return f.value!==null && ['declared','verified'].includes(f.state) && f.evidence.length>0 &&
    f.evidence.some(e=>Date.parse(e.checkedAt)<=Date.parse(asOf)+(86400000-1)&&(!scope||e.scope===scope)&&
      (Date.parse(asOf)-Date.parse(e.checkedAt))/86400000<=FRESHNESS_DAYS[scope??e.scope]);
}
