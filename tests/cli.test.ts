import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {batch,proof} from './fixtures/assessment';
const loader=createRequire(import.meta.url).resolve('tsx');
const script=resolve('scripts/import-verification.ts');
test('real importer CLI stages, accepts and reverses using its private JSON journal',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'sanalupa-cli-'));try{
  await mkdir(join(dir,'private'),{recursive:true});await writeFile(join(dir,'private/batch.json'),JSON.stringify(batch()));await writeFile(join(dir,'private/proof.json'),JSON.stringify(proof));
  const call=(args:string[])=>spawnSync(process.execPath,['--import',loader,script,...args],{cwd:dir,encoding:'utf8'});
  const stage=call(['--file','private/batch.json']);assert.equal(stage.status,0,stage.stderr);const result=JSON.parse(stage.stdout),id=result.pending[0].id;
  const accept=call(['--action','accept','--id',id,'--reviewer','TEST ONLY Reviewer','--reason','TEST ONLY evidence checked','--proof','private/proof.json']);assert.equal(accept.status,0,accept.stderr);assert.equal(JSON.parse(accept.stdout).accepted,1);
  const revert=call(['--action','revert','--id',id,'--reviewer','TEST ONLY Reviewer','--reason','TEST ONLY revert reviewed']);assert.equal(revert.status,0,revert.stderr);
  const journal=JSON.parse(await readFile(join(dir,'private/verification/journal.json'),'utf8'));assert.equal(journal.entries[0].status,'pending');assert.equal(journal.entries[0].history.length,2);
 }finally{await rm(dir,{force:true,recursive:true});}
});
