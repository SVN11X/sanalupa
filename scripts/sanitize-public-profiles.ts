import {readdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {DoctoraliaProfileSchema} from '../src/doctoralia';
import {publicProfile} from './public-profile';
import {args,isMain} from './io';
export async function sanitizeProfiles(dir='public/data/doctoralia/perfiles',dryRun=false){
 let changed=0,profiles=0;
 for(const file of await readdir(dir)){if(!file.endsWith('.json'))continue;profiles++;
  const path=join(dir,file),text=await readFile(path,'utf8'),p=DoctoraliaProfileSchema.parse(JSON.parse(text)),next=JSON.stringify(publicProfile(p))+'\n';
  if(next!==text){changed++;if(!dryRun)await writeFile(path,next);}
 }
 return {profiles,changed,dryRun};
}
if(isMain(import.meta.url))sanitizeProfiles(undefined,args().has('--dry-run')).then(r=>console.log(JSON.stringify(r)));
