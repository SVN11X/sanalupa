import {args,privatePath,readJson,atomicJson,isMain} from './io';
import {emptyJournal,type Journal} from './credentials/verification';
/** Elimina entradas expiradas. Los documentos externos no se borran por inferencia de ruta. */
export async function main(){const a=args(),asOf=a.value('--as-of',new Date().toISOString().slice(0,10))!,path=privatePath(a.value('--journal','private/verification/journal.json')!),journal=await readJson<Journal>(path,emptyJournal());
 const expired=journal.entries.filter(e=>Date.parse(asOf)-Date.parse(e.record.checkedAt)>e.origin.retentionDays*86400000);
 const ids=new Set(expired.map(e=>e.id));if(!a.has('--dry-run'))await atomicJson(path,{version:2,entries:journal.entries.filter(e=>!ids.has(e.id))});
 console.log(JSON.stringify({dryRun:a.has('--dry-run'),expiredEntries:expired.length,retainedEntries:journal.entries.length-expired.length,note:'Eliminar también los documentos privados autorizados según su inventario y regenerar verify:export; no se deducen rutas de documentos ni se borran archivos ajenos.'}));
}
if(isMain(import.meta.url))main().catch(()=>{console.error('verification_prune_failed');process.exitCode=1;});
