import {retireExpired} from './retention';
import {unpackCatalog} from './packed-catalog';
import {z} from 'zod';
import {CatalogSchema,type Catalog} from './schema';
import {DoctoraliaIndexSchema,mergeIndexIntoCatalog,type DoctoraliaProfile} from './doctoralia';
const Hash=z.string().regex(/^[a-f0-9]{64}$/);
const SnapshotPath=z.string().regex(/^data\/snapshots\/[a-f0-9]{24}\/(catalog\.json|perfiles\/[a-z0-9-]+\.json)$/);
export const SnapshotManifest=z.object({version:z.literal(2),snapshotVersion:z.string().regex(/^[a-f0-9]{24}$/),generatedAt:z.string().datetime(),
 catalog:z.object({path:SnapshotPath,sha256:Hash}).strict(),
 profiles:z.record(z.string().regex(/^[a-z0-9-]+$/),z.object({path:SnapshotPath,sha256:Hash}).strict()),
 tombstones:z.array(z.string()),
 health:z.array(z.object({sourceId:z.string(),lastAttempt:z.string().nullable(),lastSuccess:z.string().nullable(),lastFailure:z.string().nullable(),status:z.enum(['ok','failed','unknown']),coverage:z.number().nonnegative(),limitations:z.string()}).strict()),
}).strict().superRefine((m,ctx)=>{for(const file of [m.catalog,...Object.values(m.profiles)])if(!file.path.startsWith('data/snapshots/'+m.snapshotVersion+'/'))ctx.addIssue({code:'custom',message:'Archivo de otra versión'});});
export type Manifest=z.infer<typeof SnapshotManifest>;
export async function sha256(text:string){const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('');}
export async function checkedJson(file:{path:string;sha256:string},base:string,signal?:AbortSignal){const r=await fetch(new URL(file.path,base),{signal,cache:'no-cache'});if(!r.ok)throw Error('snapshot_file_unavailable');const text=await r.text();if(await sha256(text)!==file.sha256)throw Error('snapshot_hash_mismatch');return JSON.parse(text) as unknown;}
export type LoadedCatalog={catalog:Catalog;manifest:Manifest|null;indexFailed:boolean};
export async function loadPublicCatalog(base:string,signal?:AbortSignal):Promise<LoadedCatalog>{
 const response=await fetch(new URL('data/manifest.json',base),{signal,cache:'no-cache'});
 if(response.ok){const manifest=SnapshotManifest.parse(await response.json()),catalog=CatalogSchema.parse(unpackCatalog(await checkedJson(manifest.catalog,base,signal)));return {catalog:retireExpired(catalog,new Date().toISOString().slice(0,10)),manifest,indexFailed:false};}
 if(response.status!==404)throw Error('snapshot_manifest_unavailable');
 // Transición explícita v1: ausencia del manifiesto, no errores de una versión ya publicada.
 const raw=await fetch(new URL('data/catalog.json',base),{signal});if(!raw.ok)throw Error('catalog_unavailable');const catalog=CatalogSchema.parse(await raw.json());
 let indexFailed=false;
 const ix=await fetch(new URL('data/doctoralia/indice.json',base),{signal}).then(async r=>{if(!r.ok){indexFailed=r.status!==404;return null;}return DoctoraliaIndexSchema.parse(await r.json());}).catch(e=>{if(e.name==='AbortError')throw e;indexFailed=true;return null;});
 return {catalog:retireExpired(CatalogSchema.parse(mergeIndexIntoCatalog(catalog,ix)),new Date().toISOString().slice(0,10)),manifest:null,indexFailed};
}
export function omitPatientText(p:DoctoraliaProfile):DoctoraliaProfile{return {...p,reviews:[],qna:{...p.qna,items:[]}};}
