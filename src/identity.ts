import {canonicalProfession} from './professions';
import type {ProfessionalType} from './schema';
import {normalize} from './geo';
export const nameKey=(s:string)=>normalize(s.replace(/^\s*(dr|dra|doctor|doctora)\.?\s+/i,''));
export function officialIds(p:ProfessionalType):Map<string,Set<string>> {
  const out=new Map<string,Set<string>>();
  for(const i of p.dossier?.identifiers??[])if(i.confirmed&&i.evidence.some(e=>e.authority==='official_registry'&&e.scope==='identity'&&e.decisionId)) {
    const s=out.get(i.authority)??new Set<string>();s.add(i.number);out.set(i.authority,s);
  }
  const c=p.credentials;
  if(c.status==='verified'&&c.registryNumber&&c.evidence?.statement==='official') {
    const key=c.evidence.sourceId;const s=out.get(key)??new Set<string>();s.add(c.registryNumber);out.set(key,s);
  }
  return out;
}
export function identityConflict(group:ProfessionalType[]):boolean {
  const ids=new Map<string,Set<string>>();
  for(const p of group)for(const [a,ns] of officialIds(p))for(const n of ns){const s=ids.get(a)??new Set();s.add(n);ids.set(a,s);}
  return [...ids.values()].some(s=>s.size>1)||group.some(p=>p.dossier?.identity==='conflicted');
}
export function confirmedIdentity(a:ProfessionalType,b:ProfessionalType):boolean {
  if(identityConflict([a,b]))return false;
  const aa=officialIds(a),bb=officialIds(b);
  const namesA=new Set([a.name.value,...a.dossier?.aliases??[]].map(nameKey));
  const compatible=[b.name.value,...b.dossier?.aliases??[]].some(n=>namesA.has(nameKey(n)))&&canonicalProfession(a.profession.value)===canonicalProfession(b.profession.value);
  return compatible&&[...aa].some(([authority,ids])=>[...ids].some(n=>bb.get(authority)?.has(n)));
}
/** Selección por alcance y evidencia; una fecha nueva no supera a una autoridad pertinente. */
export function mergeProfessional(group:ProfessionalType[]):ProfessionalType {
  const sorted=[...group].sort((a,b)=>a.id.localeCompare(b.id));
  const evRank=(p:ProfessionalType)=>p.credentials.status==='verified'&&p.credentials.evidence?.statement==='official'?(/t[ií]tulo|habilitaci[oó]n/i.test(p.credentials.scope??'')?3:2):p.credentials.evidence?1:0;
  const best=[...sorted].sort((a,b)=>evRank(b)-evRank(a)||(b.credentials.checkedAt??'').localeCompare(a.credentials.checkedAt??'')||a.id.localeCompare(b.id))[0];
  const unique=<T>(xs:T[])=>[...new Map(xs.map(x=>[JSON.stringify(x),x])).values()];
  const specs=new Map<string,ProfessionalType['specialties'][number]>();
  for(const p of sorted)for(const s of p.specialties){const k=normalize(s.name),old=specs.get(k);if(!old||(s.kind==='registered'&&s.evidence.statement==='official'&&(old.kind!=='registered'||s.evidence.sourceId===old.evidence.sourceId&&s.evidence.checkedAt>old.evidence.checkedAt)))specs.set(k,s);}
  const dossier=best.dossier?structuredClone(best.dossier):sorted.find(p=>p.dossier)?.dossier?structuredClone(sorted.find(p=>p.dossier)!.dossier!):undefined;
  if(dossier){
    for(const key of ['academic','languages','populations','accessibility','services','offers','links','identifiers','restrictions'] as const)(dossier[key] as unknown[])=unique(sorted.flatMap(p=>(p.dossier?.[key]??[]) as unknown[]));
    dossier.aliases=[...new Set(sorted.flatMap(p=>[p.name.value,...p.dossier?.aliases??[]]))].sort();
    dossier.conflicts=[...new Set(sorted.flatMap(p=>p.dossier?.conflicts??[]))].sort();
    if(identityConflict(sorted)){dossier.identity='conflicted';dossier.conflicts.push('Registros oficiales incompatibles');}
  }
  return {...sorted[0],name:best.name,profession:best.profession,credentials:best.credentials,identityEvidence:best.identityEvidence,
    specialties:[...specs.values()].sort((a,b)=>a.name.localeCompare(b.name)),siteIds:[...new Set(sorted.flatMap(p=>p.siteIds))].sort(),
    profileLinks:unique(sorted.flatMap(p=>p.profileLinks)),online:sorted.some(p=>p.online),...(dossier?{dossier}:{})};
}
