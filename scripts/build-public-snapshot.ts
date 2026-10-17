import {assertPublicSafe} from '../src/privacy';
import {retireExpired} from '../src/retention';
import {packCatalog,unpackCatalog} from '../src/packed-catalog';
import {createHash} from 'node:crypto';
import {mkdir,writeFile,readFile,rename,rm,access,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {CatalogSchema,type Catalog} from '../src/schema';
import {DoctoraliaIndexSchema,DoctoraliaProfileSchema,mergeIndexIntoCatalog} from '../src/doctoralia';
import {SnapshotManifest,type Manifest} from '../src/snapshot';
import {publicProfile} from './public-profile';
import {normalizeProfile} from './normalize-professional';
import {applyVerifications,emptyJournal,type Journal} from './credentials/verification';
import {applyProjection} from './credentials/projection';
import {assertPublishable} from './publication-policy';
import {atomicJson,readJson,args,isMain,privatePath} from './io';

export const hash=(text:string)=>createHash('sha256').update(text).digest('hex');
export async function prepareCatalog(root='.',journal:Journal=emptyJournal(),asOf=new Date().toISOString().slice(0,10)){
 const base=CatalogSchema.parse(await readJson(join(root,'public/data/catalog.json')));
 const index=DoctoraliaIndexSchema.parse(await readJson(join(root,'public/data/doctoralia/indice.json')));
 const c=mergeIndexIntoCatalog(base,index),profiles=new Map<string,string>();
 const people=new Map(c.professionals.map(p=>[p.id,p]));
 for(const row of index.professionals){
  const input=await readJson(join(root,'public/data/doctoralia/perfiles',row.id+'.json'));assertPublicSafe(input);
  const raw=DoctoraliaProfileSchema.parse(input);
  if(raw.slug!==row.id)throw Error('snapshot_profile_identity_mismatch');
  const p=people.get('doctoralia:'+row.id);if(!p)continue;
  const dossier=normalizeProfile(raw,row.f);dossier.links=dossier.links.filter(l=>p.siteIds.includes(l.siteId));
  dossier.offers=dossier.offers.filter(o=>o.siteId===null||p.siteIds.includes(o.siteId));p.dossier=dossier;
  if((Date.parse(asOf)-Date.parse(row.f))/86400000<=(c.sources.find(s=>s.id==='doctoralia')?.retentionDays??60))profiles.set(row.id,JSON.stringify(publicProfile(raw))+'\n');
 }
 c.schemaVersion=2;
 const projection=await readJson<unknown|null>(join(root,'public/data/verification-projection.json'),null);
 const projected=projection?applyProjection(c,projection,asOf):c;
 const catalog=retireExpired(applyVerifications(projected,journal,asOf),asOf);
 const retained=new Set(catalog.professionals.map(p=>p.id));for(const slug of profiles.keys())if(!retained.has('doctoralia:'+slug))profiles.delete(slug);
 return {catalog,profiles,index};
}
export async function validateSnapshot(manifest:Manifest,publicDir:string,allowFixture=false){
 SnapshotManifest.parse(manifest);
 let c:Catalog|null=null;
 for(const [key,file] of [['catalog',manifest.catalog],...Object.entries(manifest.profiles)] as [string,{path:string;sha256:string}][]){
  const text=await readFile(join(publicDir,file.path),'utf8');if(hash(text)!==file.sha256)throw Error('snapshot_hash_mismatch');
  if(key==='catalog'){c=CatalogSchema.parse(unpackCatalog(JSON.parse(text)));if(!allowFixture)assertPublishable(c);}else{const p=DoctoraliaProfileSchema.parse(JSON.parse(text));if(p.slug!==key||p.reviews.length||p.qna.items.length)throw Error('snapshot_profile_invalid_or_patient_text');}
 }
 if(!c)throw Error('snapshot_catalog_missing');
 for(const p of c.professionals)if(p.id.startsWith('doctoralia:')&&(p.name.evidence.sourceId==='doctoralia'||p.profileLinks.some(l=>l.evidence.sourceId==='doctoralia'))&&!manifest.profiles[p.id.slice(11)])throw Error('snapshot_profile_missing');
 return c;
}
export async function publishSnapshot(catalog:Catalog,profiles:Map<string,string>,publicDir:string,options:{dryRun?:boolean;now?:string;beforeCommit?:()=>Promise<void>;allowFixture?:boolean;health?:Manifest['health']}={}){
 CatalogSchema.parse(catalog);if(!options.allowFixture)assertPublishable(catalog);
 const text=JSON.stringify(packCatalog(catalog))+'\n',catalogHash=hash(text),profileHashes=Object.fromEntries([...profiles].sort(([a],[b])=>a.localeCompare(b)).map(([slug,value])=>[slug,hash(value)]));
 const version=hash(JSON.stringify([catalogHash,profileHashes,(options.now??new Date().toISOString()).slice(0,10)])).slice(0,24);
 const old=await readJson<Manifest|null>(join(publicDir,'data/manifest.json'),null);
 if(old){const prior=CatalogSchema.parse(unpackCatalog(await readJson(join(publicDir,old.catalog.path))));if(prior.professionals.length&&catalog.professionals.length<prior.professionals.length*.75)throw Error('large_snapshot_drop_requires_review');}
 const manifest:Manifest={version:2,snapshotVersion:version,generatedAt:options.now??new Date().toISOString(),catalog:{path:`data/snapshots/${version}/catalog.json`,sha256:catalogHash},
 profiles:Object.fromEntries(Object.entries(profileHashes).map(([slug,sha256])=>[slug,{path:`data/snapshots/${version}/perfiles/${slug}.json`,sha256}])),
 tombstones:[...new Set([...catalog.removedIds,...old?await readJson<unknown>(join(publicDir,old.catalog.path)).then(raw=>CatalogSchema.parse(unpackCatalog(raw))).then(c=>c.professionals.filter(p=>!catalog.professionals.some(q=>q.id===p.id)).map(p=>p.id)):[]])].sort(),
 health:options.health??catalog.sources.map(s=>({sourceId:s.id,lastAttempt:null,lastSuccess:[...catalog.professionals.filter(p=>p.name.evidence.sourceId===s.id).map(p=>p.name.evidence.checkedAt)].sort().at(-1)??null,lastFailure:null,status:'unknown',coverage:catalog.professionals.filter(p=>p.name.evidence.sourceId===s.id).length,limitations:s.id==='rnpi'?'Solo antecedentes con revisión individual; API no acreditada en esta entrega':'Cobertura parcial; el estado de red requiere informe de ejecución, no se infiere de la fecha de compilación.'}))};
 SnapshotManifest.parse(manifest);
 if(options.dryRun)return manifest;
 const target=join(publicDir,'data/snapshots',version),stage=target+'.'+process.pid+'.staging';
 await mkdir(join(stage,'perfiles'),{recursive:true});
 try{
  await writeFile(join(stage,'catalog.json'),text);
  for(const [slug,value] of profiles){if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))throw Error('snapshot_slug_invalid');await writeFile(join(stage,'perfiles',slug+'.json'),value);}
  // Verificar también bytes de staging antes de exponer una carpeta inmutable.
  if(hash(await readFile(join(stage,'catalog.json'),'utf8'))!==catalogHash)throw Error('snapshot_staging_corrupt');
  for(const [slug,sha] of Object.entries(profileHashes))if(hash(await readFile(join(stage,'perfiles',slug+'.json'),'utf8'))!==sha)throw Error('snapshot_staging_corrupt');
  const exists=await access(target).then(()=>true,()=>false);if(!exists)await rename(stage,target);
  await validateSnapshot(manifest,publicDir,options.allowFixture);
  await options.beforeCommit?.();
  await atomicJson(join(publicDir,'data/manifest.json'),manifest);
 }finally{await rm(stage,{force:true,recursive:true});}
 return manifest;
}
export async function buildSnapshot(root='.',options:{dryRun?:boolean;journalPath?:string}={}){
 const journal=await readJson<Journal>(options.journalPath??join(root,'private/verification/journal.json'),emptyJournal());
 const {catalog,profiles}=await prepareCatalog(root,journal);
 const sourceHealth=await readJson<Record<string,Manifest['health'][number]>>(join(root,'estado/provider-health.json'),{});
 const health:Manifest['health']=catalog.sources.map(s=>sourceHealth[s.id]??({sourceId:s.id,lastAttempt:null,lastSuccess:catalog.professionals.filter(p=>p.name.evidence.sourceId===s.id).map(p=>p.name.evidence.checkedAt).sort().at(-1)??null,lastFailure:null,status:'unknown',coverage:catalog.professionals.filter(p=>p.name.evidence.sourceId===s.id).length,limitations:s.id==='rnpi'?'Acceso API bloqueado; solo antecedentes con revisión individual.':'No hay informe de red asociado a esta versión. Cobertura parcial; la compilación no renueva la fecha de consulta.'}));
 const manifest=await publishSnapshot(catalog,profiles,join(root,'public'),{...options,health});
if(!options.dryRun){const dir=join(root,'public/data/snapshots');for(const name of await readdir(dir))if(name!==manifest.snapshotVersion)await rm(join(dir,name),{recursive:true,force:true});}
return manifest;
}
if(isMain(import.meta.url)){const a=args();buildSnapshot('.', {dryRun:a.has('--dry-run'),journalPath:a.value('--journal')?privatePath(a.value('--journal')!):undefined}).then(m=>console.log(JSON.stringify({dryRun:a.has('--dry-run'),snapshotVersion:m.snapshotVersion,profiles:Object.keys(m.profiles).length,tombstones:m.tombstones.length}))).catch(()=>{console.error('snapshot_failed: conserva el manifiesto anterior; revisa validación y relaciones');process.exitCode=1;});}
