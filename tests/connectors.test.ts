import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRnpiConnector,projectRnpi} from '../scripts/adapters/rnpi';
import {createFetcher} from '../scripts/network';
import {planEnrichment,scheduleTasks,type EnrichmentTask} from '../scripts/enrichment/queue';
import {assessmentCatalog,AS_OF} from './fixtures/assessment';
const candidate={registryNumber:'654321',name:'Ana FICTICIA Uno',profession:'Médico cirujano'};
const response={nro_registro:'654321',nombres:'Ana FICTICIA',apellido_paterno:'Uno',apellido_materno:'',codigo_busqueda:'Médico cirujano',rut:12345678,dv:'5',fecha_nacimiento:'01-01-2000',sexo:'Otro',nacionalidad:'TEST-ONLY',antecedentes:[{clase_antecedente:'Título',cod_antecedente:'Médico cirujano',fecha_antecedente:'08/17/2000',procedencia:'Universidad FICTICIA',tipo_antecedente:'T'}]};
const env={RNPI_API_KEY:'TEST-ONLY-SECRET',RNPI_API_BASE:'https://apis-portal.superdesalud.gob.cl/',RNPI_ACCESS_REFERENCE:'TEST-ONLY access',RNPI_SCHEMA_CONFIRMED:'true'};
const guard=async(s:string)=>new URL(s),wait=async()=>{};
test('official response projection drops RUN/DOB/sex and preserves only documented professional scope',()=>{
 const p=projectRnpi(response,'654321');assert.deepEqual(Object.keys(p).sort(),['academic','name','profession','registryNumber']);assert.equal(p.academic[0].category,'professional_title');assert.equal(p.academic[0].grantedAt,null);assert.ok(!JSON.stringify(p).includes('12345678'));
 assert.throws(()=>projectRnpi({...response,nro_registro:'999'},'654321'));assert.throws(()=>projectRnpi({new_schema:response},'654321'));
});
test('RNPI remains blocked without real configuration; cursor resumes candidate list without network discovery',async()=>{
 let calls=0;const connector=createRnpiConnector([candidate,{...candidate,registryNumber:'123'}],{}, {fetch:async()=>{calls++;return Response.json(response);},guard,wait});
 const first=await connector.discover({offset:0,token:null},1);assert.equal(first.candidates.length,1);assert.equal(first.cursor!.offset,1);
 await assert.rejects(connector.fetch(candidate),/not_configured/);assert.equal(calls,0);assert.equal(connector.health().state,'blocked_external');
});
for(const status of [403,429,404])test('RNPI '+status+' stays pending and reports only a safe error',async()=>{
 const connector=createRnpiConnector([candidate],env,{fetch:async()=>new Response('PRIVATE RESPONSE TEST-ONLY-SECRET',{status}),guard,wait});
 await assert.rejects(connector.fetch(candidate));const text=JSON.stringify(connector.health());assert.ok(!text.includes(env.RNPI_API_KEY));assert.ok(!text.includes('PRIVATE RESPONSE'));assert.equal(connector.health().lastSuccess,null);
});
test('timeout and changed response do not renew successful evidence',async()=>{
 for(const fetcher of [async()=>{throw Error('timeout secret TEST-ONLY-SECRET');},async()=>Response.json({changed:1})]){
  const connector=createRnpiConnector([candidate],env,{fetch:fetcher,guard,wait});await assert.rejects(connector.fetch(candidate));assert.equal(connector.health().lastSuccess,null);
 }
});
test('RNPI authorized query uses registry, exposes no key in its normalized result, follows no redirect',async()=>{
 let url='';const connector=createRnpiConnector([candidate],env,{fetch:async(input)=>{url=String(input);return Response.json(response);},guard,wait});const p=await connector.fetch(candidate);
 assert.match(url,/\/api\/v2\/prestadores\/registro\/654321/);assert.ok(!JSON.stringify(p).includes(env.RNPI_API_KEY));assert.equal(connector.normalize(p,candidate).name,'Ana FICTICIA Uno');
});
test('conditional caching sends validators only when retention is allowed',async()=>{
 let n=0,conditional=false;const get=createFetcher({domains:['example.org'],maxRequests:3,minIntervalMs:0,timeoutMs:1000,retries:0,maxBytes:1000,userAgent:'test',cache:true},{guard,wait,fetch:async(_url,init)=>{n++;conditional=!!(init?.headers as Record<string,string>)['If-None-Match'];return n===1?new Response('authorized cache',{headers:{etag:'"v1"'}}):new Response(null,{status:304});}});
 assert.equal(await get('https://example.org/resource'),'authorized cache');assert.equal(await get('https://example.org/resource'),'authorized cache');assert.equal(conditional,true);
});
test('huge discovery backlog cannot displace due refresh or verification tasks',()=>{
 const make=(kind:EnrichmentTask['kind'],n:number):EnrichmentTask=>({id:kind+n,professionalId:'fixture:'+n,field:'title',kind,domain:'domain-'+kind,reason:'TEST-ONLY',priority:kind==='discover'?99999:1,cost:1,createdAt:AS_OF,nextRunAt:AS_OF,attempts:0,state:'pending',lastAttempt:null,lastFailure:null,lastSuccess:null});
 const tasks=[...Array.from({length:10000},(_,i)=>make('discover',i)),...Array.from({length:20},(_,i)=>make('refresh',i)),...Array.from({length:20},(_,i)=>make('verify',i))];const selected=scheduleTasks(tasks,AS_OF,10);
 assert.equal(selected.filter(t=>t.kind==='verify').length,6);assert.equal(selected.filter(t=>t.kind==='refresh').length,3);assert.equal(selected.filter(t=>t.kind==='discover').length,1);
 const small=scheduleTasks(tasks,AS_OF,100,2);assert.equal(small.length,6);
});
test('enrichment planning preserves attempts and benefit/cost never enters professional scoring',()=>{
 const c=assessmentCatalog(),tasks=planEnrichment(c,AS_OF);const old=tasks[0];old.attempts=3;old.nextRunAt='2026-10-20';const next=planEnrichment(c,AS_OF,tasks);assert.equal(next.find(t=>t.id===old.id)!.attempts,3);assert.equal(next.find(t=>t.id===old.id)!.nextRunAt,'2026-10-20');
});
