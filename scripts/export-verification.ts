import {prepareCatalog} from './build-public-snapshot';
import {emptyJournal,type Journal} from './credentials/verification';
import {VerificationProjection} from './credentials/projection';
import {args,atomicJson,privatePath,readJson,isMain} from './io';
import {assertPublishable} from './publication-policy';
export async function main(){const a=args(),journal=await readJson<Journal>(privatePath(a.value('--journal','private/verification/journal.json')!),emptyJournal());
 const {catalog}=await prepareCatalog('.',journal),ids=new Set(journal.entries.filter(e=>e.status==='accepted').map(e=>e.record.professionalId)),pros=catalog.professionals.filter(p=>ids.has(p.id));
 const sourceIds=new Set<string>();const walk=(v:unknown)=>{if(!v||typeof v!=='object')return;if(Array.isArray(v)){v.forEach(walk);return;}const o=v as Record<string,unknown>;if(typeof o.sourceId==='string')sourceIds.add(o.sourceId);Object.values(o).forEach(walk);};walk(pros);
 const projection=VerificationProjection.parse({version:2,generatedAt:new Date().toISOString(),expiresAt:journal.entries.filter(e=>e.status==='accepted').map(e=>new Date(Date.parse(e.record.checkedAt)+e.origin.retentionDays*86400000).toISOString().slice(0,10)).sort()[0]??new Date().toISOString().slice(0,10),sources:catalog.sources.filter(s=>sourceIds.has(s.id)),professionals:pros});
 assertPublishable({...catalog,professionals:pros,ratings:catalog.ratings.filter(r=>ids.has(r.entityId))});
 if(!a.has('--dry-run'))await atomicJson('public/data/verification-projection.json',projection);
 console.log(JSON.stringify({dryRun:a.has('--dry-run'),reviewedProfessionals:pros.length,note:'Solo proyección pública; historial, permisos detallados y documentos permanecen privados. Revisa el cambio antes de incorporarlo a Git.'}));
}
if(isMain(import.meta.url))main().catch(()=>{console.error('verification_export_failed: no se escribió una proyección no válida');process.exitCode=1;});
