import {importBatch,emptyJournal,reviewEntry,ReviewProof,type Journal,type ReviewEvent} from './credentials/verification';
import {args,readJson,atomicJson,privatePath,isMain} from './io';
export async function main(){
 const a=args(),journalPath=privatePath(a.value('--journal','private/verification/journal.json')!),journal=await readJson<Journal>(journalPath,emptyJournal());
 let next:Journal;
 if(a.has('--action')){
  const action=a.value('--action') as ReviewEvent['action'];if(!['accept','reject','revert','correct'].includes(action))throw Error('invalid_review_action');
  const proof=a.value('--proof')?ReviewProof.parse(await readJson(privatePath(a.value('--proof')!))):null;
  next=reviewEntry(journal,a.value('--id')??'',{action,reviewer:a.value('--reviewer')??'',reason:a.value('--reason')??'',at:new Date().toISOString(),proof},a.value('--file')?await readJson(privatePath(a.value('--file')!)):undefined);
 }else{const file=a.value('--file');if(!file)throw Error('use_--file_private/batch.json_or_--action');next=importBatch(journal,await readJson(privatePath(file)));}
 if(!a.has('--dry-run'))await atomicJson(journalPath,next);
 console.log(JSON.stringify({dryRun:a.has('--dry-run'),total:next.entries.length,pending:next.entries.filter(x=>x.status==='pending').map(x=>({id:x.id,professionalId:x.record.professionalId})),accepted:next.entries.filter(x=>x.status==='accepted').length,rejected:next.entries.filter(x=>x.status==='rejected').length}));
}
if(isMain(import.meta.url))main().catch(()=>{console.error('verification_import_failed: revisa esquema, evidencia, autorización y coincidencia de identidad (sin volcar contenido privado)');process.exitCode=1;});
