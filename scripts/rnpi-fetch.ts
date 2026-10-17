import {createRnpiConnector,type RnpiCandidate} from './adapters/rnpi';
import {args,readJson,atomicJson,privatePath,isMain} from './io';
export async function main(){const a=args(),file=a.value('--file');if(!file)throw Error('private_candidates_file_required');
 const candidates=await readJson<RnpiCandidate[]>(privatePath(file)),connector=createRnpiConnector(candidates);
 if(a.has('--dry-run')){console.log(JSON.stringify({dryRun:true,candidates:candidates.length,health:connector.health(),note:'No network call. API credentials and host require authorized confirmation.'}));return;}
 const output:unknown[]=[];let cursor:{offset:number;token:string|null}|null={offset:0,token:null};
 try{while(cursor){const page=await connector.discover(cursor,10);for(const candidate of page.candidates)output.push({candidate,projection:connector.normalize(await connector.fetch(candidate),candidate),state:'pending_review'});cursor=page.cursor;}}finally{await atomicJson(privatePath(a.value('--output','private/rnpi/projections.json')!),{version:2,records:output,health:connector.health()});}
 console.log(JSON.stringify({fetched:output.length,health:connector.health(),note:'Private minimal projection; identity and publication still require review.'}));
}
if(isMain(import.meta.url))main().catch(()=>{console.error('rnpi_fetch_pending: access, schema, quota or identity needs review; no raw response logged');process.exitCode=1;});
