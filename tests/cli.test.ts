import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cp,mkdtemp,mkdir,symlink,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {batch,proof} from './fixtures/assessment';
const loader=pathToFileURL(createRequire(import.meta.url).resolve('tsx')).href;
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

test('snapshot CLI runs from encoded paths; strict validation rejects absent or missing snapshot data',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'sanalupa CLI #% ñ-'));
 try{
  await cp(resolve('scripts'),join(dir,'scripts'),{recursive:true});
  await cp(resolve('src'),join(dir,'src'),{recursive:true});
  await symlink(resolve('node_modules'),join(dir,'node_modules'),'junction');
  await writeFile(join(dir,'package.json'),JSON.stringify({type:'module'}));
  await mkdir(join(dir,'public/data/doctoralia/perfiles'),{recursive:true});
  await cp(resolve('public/data/catalog.json'),join(dir,'public/data/catalog.json'));
  await writeFile(join(dir,'public/data/doctoralia/indice.json'),JSON.stringify({version:1,source:'doctoralia',generatedAt:null,specialties:{},sites:[],professionals:[]}));
  const call=(name:string,args:string[]=[])=>spawnSync(process.execPath,['--import',loader,join(dir,'scripts',name),...args],{cwd:dir,encoding:'utf8'});
  const absent=call('validate.ts',['--require-snapshot']);
  assert.notEqual(absent.status,0);assert.match(absent.stderr,/snapshot_v2_required/);
  const built=call('build-public-snapshot.ts');
  assert.equal(built.status,0,built.stderr);const report=JSON.parse(built.stdout);
  assert.match(report.snapshotVersion,/^[0-9a-f]{24}$/);
  const manifest=JSON.parse(await readFile(join(dir,'public/data/manifest.json'),'utf8'));
  assert.equal(manifest.snapshotVersion,report.snapshotVersion);
  const valid=call('validate.ts',['--require-snapshot']);
  assert.equal(valid.status,0,valid.stderr);
  assert.equal(JSON.parse(valid.stdout.trim().split('\n').at(-1)!).snapshotValid,true);
  await rm(join(dir,'public',manifest.catalog.path));
  const missing=call('validate.ts');
  assert.notEqual(missing.status,0);assert.match(missing.stderr,/ENOENT/);
 }finally{await rm(dir,{force:true,recursive:true});}
});
