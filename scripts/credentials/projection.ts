import {z} from 'zod';
import {DateText} from '../../src/evidence';
import {CatalogSchema,Professional,type Catalog} from '../../src/schema';
import {assertPublicSafe} from '../../src/privacy';
import {nameKey} from '../../src/identity';
const Source=CatalogSchema.shape.sources.element;
export const VerificationProjection=z.object({version:z.literal(2),generatedAt:z.string().datetime(),expiresAt:DateText,sources:z.array(Source),professionals:z.array(Professional)}).strict();
export type Projection=z.infer<typeof VerificationProjection>;
export function applyProjection(c:Catalog,input:unknown,asOf=new Date().toISOString().slice(0,10)):Catalog{
 const p=VerificationProjection.parse(input);assertPublicSafe(p);if(p.expiresAt<asOf)return c;
 const next={...c,sources:[...c.sources],professionals:[...c.professionals]};
 for(const source of p.sources){const i=next.sources.findIndex(s=>s.id===source.id);if(i<0)next.sources.push(source);else if(next.sources[i].status!=='enabled'&&source.status==='enabled')next.sources[i]=source;}
 for(const pro of p.professionals){const i=next.professionals.findIndex(x=>x.id===pro.id);
  if(i>=0){const base=next.professionals[i];if(![pro.name.value,...pro.dossier?.aliases??[]].some(n=>nameKey(n)===nameKey(base.name.value)))throw Error('projection_identity_changed');
   // El corpus de directorio se refresca por separado; las decisiones revisadas aportan sus propios hechos.
   const old=base.dossier,reviewed=pro.dossier;if(old&&reviewed){const keep=(v:unknown)=>JSON.stringify(v).includes('"decisionId":')&&!JSON.stringify(v).includes('"decisionId":null');
    const dossier={...old,canonicalId:reviewed.canonicalId,identity:reviewed.identity,identifiers:reviewed.identifiers,aliases:reviewed.aliases,conflicts:reviewed.conflicts,restrictions:reviewed.restrictions};
    for(const key of ['academic','services','languages','populations','accessibility','offers','links'] as const)(dossier[key] as unknown[])=[...(old[key] as unknown[]),...(reviewed[key] as unknown[]).filter(keep)];
    next.professionals[i]={...base,credentials:pro.credentials,identityEvidence:pro.identityEvidence,specialties:[...base.specialties.filter(s=>!pro.specialties.some(q=>q.kind==='registered'&&q.name===s.name)),...pro.specialties.filter(s=>s.kind==='registered')],dossier,siteIds:[...new Set([...base.siteIds,...pro.siteIds])]};
   }else next.professionals[i]=pro;
  }else next.professionals.push(pro);
 }
 return CatalogSchema.parse(next);
}
