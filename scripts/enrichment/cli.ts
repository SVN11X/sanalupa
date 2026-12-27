import {args,readJson,atomicJson,privatePath,isMain} from '../io';
import {prepareCatalog} from '../build-public-snapshot';
import {emptyJournal,type Journal} from '../credentials/verification';
import {planEnrichment,scheduleTasks,type EnrichmentTask,inventory} from './queue';
import {identityCandidates} from '../../src/domain';
export async function main(){const a=args(),asOf=a.value('--as-of',new Date().toISOString().slice(0,10))!;
 const path=privatePath(a.value('--queue','private/enrichment/queue.json')!);
 const previous=await readJson<EnrichmentTask[]>(path,[]),journal=await readJson<Journal>('private/verification/journal.json',emptyJournal());
 const {catalog}=await prepareCatalog('.',journal,asOf),tasks=planEnrichment(catalog,asOf,previous);
 const budget=Math.max(1,Math.min(1000,Number(a.value('--budget','20')))),selected=scheduleTasks(tasks,asOf,budget,Math.max(1,Number(a.value('--per-domain','20'))));
 if(a.has('--run'))for(const t of selected){t.attempts++;t.lastAttempt=asOf;t.state='blocked_external';t.reason='Revisión asistida requerida; no se consultó una fuente sin acceso';t.nextRunAt=new Date(Date.parse(asOf)+7*86400000).toISOString().slice(0,10);}
 if(!a.has('--dry-run')){await atomicJson(path,tasks);await atomicJson('private/enrichment/review-worklist.json',{version:2,asOf,tasks:selected,candidates:identityCandidates(catalog),instructions:'Consulta RNPI por nombre, confirma registro/profesión, prepara lote y evidencia; usa verify:import y verify:review. No se ha enviado ninguna solicitud.'});}
 const gaps=inventory(catalog,asOf);console.log(JSON.stringify({dryRun:a.has('--dry-run'),run:a.has('--run'),professionals:catalog.professionals.length,tasks:tasks.length,selected:selected.length,verification:selected.filter(t=>t.kind==='verify').length,refresh:selected.filter(t=>t.kind==='refresh').length,blockedExternal:a.has('--run')?selected.length:0,gaps:Object.fromEntries([...new Set(gaps.flatMap(x=>x.missing))].map(f=>[f,gaps.filter(g=>g.missing.includes(f)).length]))}));
}
if(isMain(import.meta.url))main().catch(()=>{console.error('enrichment_failed: esquema o entrada privada inválida');process.exitCode=1;});
