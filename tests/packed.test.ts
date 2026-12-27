import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {packCatalog,unpackCatalog} from '../src/packed-catalog';
import {assessmentCatalog,AS_OF} from './fixtures/assessment';
import {publishSnapshot,validateSnapshot} from '../scripts/build-public-snapshot';
test('packed catalogue preserves evidence and unknowns, with repeated structures interned',()=>{
 const c=assessmentCatalog();assert.deepEqual(unpackCatalog(packCatalog(c)),c);assert.ok(JSON.stringify(packCatalog(c)).length<JSON.stringify(c).length);
});
test('malicious packed references and prototype keys fail closed',()=>{
 assert.throws(()=>unpackCatalog({encoding:'sanalupa-dag-v1',nodes:[{a:[0]}],root:0}));
 assert.throws(()=>unpackCatalog({encoding:'sanalupa-dag-v1',nodes:['__proto__','unsafe',{o:[[0,1]]}],root:2}));
});
test('snapshot manifest cannot point at missing doctoralia details; tampering is detected',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'sanalupa-manifest-'));try{
 const c=assessmentCatalog(),m=await publishSnapshot(c,new Map(),dir,{allowFixture:true,now:AS_OF+'T00:00:00Z'}),before=await readFile(join(dir,'data/manifest.json'),'utf8');
 const broken=structuredClone(c);broken.professionals[0].id='doctoralia:ana-ficticia';broken.ratings[0].entityId=broken.professionals[0].id;broken.professionals[0].name.evidence.sourceId='doctoralia';broken.sources.push({...broken.sources[0],id:'doctoralia'});
 await assert.rejects(publishSnapshot(broken,new Map(),dir,{allowFixture:true}),/profile_missing/);
 assert.equal(await readFile(join(dir,'data/manifest.json'),'utf8'),before);
 await writeFile(join(dir,m.catalog.path),'{}');await assert.rejects(validateSnapshot(m,dir,true),/hash_mismatch/);
 }finally{await rm(dir,{force:true,recursive:true});}
});
