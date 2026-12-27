import {z} from 'zod';
import {createFetcher,ProviderError} from '../network';
import type {SourceConnector,Health,Cursor} from '../sources/contract';

const Candidate=z.object({registryNumber:z.string().regex(/^\d{1,9}$/),name:z.string().min(3),profession:z.string().min(3)}).strict();
export type RnpiCandidate=z.infer<typeof Candidate>;
// Esquema mínimo de la documentación oficial: campos personales extra se descartan al parsear.
const ResponseSchema=z.object({nro_registro:z.string().regex(/^\d{1,9}$/),nombres:z.string().min(1),apellido_paterno:z.string().min(1),apellido_materno:z.string(),codigo_busqueda:z.string().min(1),
 antecedentes:z.array(z.object({clase_antecedente:z.string(),cod_antecedente:z.string(),fecha_antecedente:z.string(),procedencia:z.string(),tipo_antecedente:z.string()}))});
export type RnpiProjection={registryNumber:string;name:string;profession:string;academic:Array<{category:'professional_title'|'specialty'|'unclassified';name:string;institution:string|null;grantedAt:string|null}>};
export function projectRnpi(raw:unknown,expected:string):RnpiProjection {
 const data=ResponseSchema.safeParse(raw);if(!data.success)throw new ProviderError('rnpi_schema_changed');const r=data.data;
 if(r.nro_registro!==expected)throw new ProviderError('rnpi_registry_mismatch');
 return {registryNumber:r.nro_registro,name:[r.nombres,r.apellido_paterno,r.apellido_materno].filter(Boolean).join(' '),profession:r.codigo_busqueda,
  academic:r.antecedentes.map(a=>({category:a.tipo_antecedente==='T'&&a.clase_antecedente==='Título'?'professional_title':a.clase_antecedente==='Especialidad'?'specialty':'unclassified',name:a.cod_antecedente,
    institution:a.procedencia==='No Informada'?null:a.procedencia,
    // El ejemplo oficial mezcla formatos; no atribuir fecha ambigua.
    grantedAt:/^\d{4}-\d{2}-\d{2}$/.test(a.fecha_antecedente)?a.fecha_antecedente:null}))};
}
export function createRnpiConnector(candidates:RnpiCandidate[],env:NodeJS.ProcessEnv=process.env,deps:Parameters<typeof createFetcher>[1]={}):SourceConnector<RnpiCandidate,RnpiProjection,RnpiProjection>{
 let health:Health={state:'blocked_external',lastAttempt:null,lastSuccess:null,lastFailure:null,reason:'authorized_access_required'};
 const configured=!!(env.RNPI_API_KEY&&env.RNPI_API_BASE&&env.RNPI_ACCESS_REFERENCE&&env.RNPI_SCHEMA_CONFIRMED==='true');
 let base:URL|null=null;
 if(configured){base=new URL(env.RNPI_API_BASE!);if(!['apis-portal.superdesalud.gob.cl','apis-portal.supersalud.gob.cl'].includes(base.hostname)||base.protocol!=='https:'||base.port||base.username||base.password||base.search||base.pathname!=='/')throw new ProviderError('rnpi_unconfirmed_host');}
 const request=base?createFetcher({domains:[base.hostname],maxRequests:Math.min(100,Math.max(1,Number(env.RNPI_MAX_REQUESTS)||20)),minIntervalMs:1000,timeoutMs:10000,retries:0,maxBytes:500000,userAgent:'SanalupaMaintenance/2.0',maxRedirects:0},deps):null;
 return {id:'rnpi',
  async discover(cursor:Cursor,limit:number){const offset=cursor.offset;return {candidates:candidates.slice(offset,offset+limit).map(x=>Candidate.parse(x)),cursor:offset+limit<candidates.length?{offset:offset+limit,token:null}:null};},
  async fetch(candidate){Candidate.parse(candidate);if(!request||!base)throw new ProviderError('rnpi_access_not_configured');
   const at=new Date().toISOString();health.lastAttempt=at;
   try{const url=new URL('api/v2/prestadores/registro/'+candidate.registryNumber,base);url.searchParams.set('apikey',env.RNPI_API_KEY!);
    const projection=projectRnpi(JSON.parse(await request(url.toString())),candidate.registryNumber);health={...health,state:'implemented',lastSuccess:at,reason:null};return projection;
   }catch(e){health={...health,lastFailure:at,reason:e instanceof ProviderError?e.reason:'rnpi_invalid_response'};throw new ProviderError(health.reason!);}
  },normalize:(raw,candidate)=>{if(raw.registryNumber!==candidate.registryNumber)throw new ProviderError('rnpi_registry_mismatch');return raw;},health:()=>({...health})};
}
