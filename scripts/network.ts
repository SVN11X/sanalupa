import {lookup} from 'node:dns/promises';
import {isIP} from 'node:net';
// accept: tipo de contenido pedido (por defecto JSON, para OSM). maxRedirects: redirecciones permitidas, solo dentro de los dominios autorizados (por defecto 0).
export type FetchPolicy={domains:string[];maxRequests:number;minIntervalMs:number;timeoutMs:number;retries:number;maxBytes:number;userAgent:string;accept?:string;maxRedirects?:number;cache?:boolean};
export class ProviderError extends Error{constructor(public reason:string){super(reason);}}
export function privateIP(ip:string){
 if(isIP(ip)===6)return !/^[23][0-9a-f]{3}:/i.test(ip); // IPv6 global unicast only; reject mapped, loopback, ULA, link local.
 const n=ip.split('.').map(Number);return n.length!==4||n[0]===0||n[0]===10||n[0]===127||n[0]>=224||n[0]===169&&n[1]===254||n[0]===172&&n[1]>=16&&n[1]<=31||n[0]===192&&n[1]===168||n[0]===100&&n[1]>=64&&n[1]<=127;
}
export async function guardDestination(raw:string,domains:string[],resolver=lookup){
 const u=new URL(raw);if(u.protocol!=='https:'||u.port||u.username||u.password||!domains.includes(u.hostname))throw new ProviderError('destination_not_allowed');
 const addresses=await resolver(u.hostname,{all:true});if(!addresses.length||addresses.some(a=>privateIP(a.address)))throw new ProviderError('private_destination');return u;
}
export function createFetcher(p:FetchPolicy,deps:{fetch?:typeof fetch;wait?:(ms:number)=>Promise<void>;guard?:typeof guardDestination}={}){
 const cache=new Map<string,{text:string;etag:string|null;modified:string|null}>();
 let requests=0,last=0,suspended:string|null=null;const call=deps.fetch??fetch,wait=deps.wait??(ms=>new Promise(r=>setTimeout(r,ms))),guard=deps.guard??guardDestination;
 const get=async(raw:string,init:RequestInit={})=>{
  if(suspended)throw new ProviderError(suspended);await guard(raw,p.domains);
  for(let attempt=0;attempt<=p.retries;attempt++){
   if(requests>=p.maxRequests)throw new ProviderError('quota_exhausted');const delay=p.minIntervalMs-(Date.now()-last);if(delay>0)await wait(delay);
   requests++;last=Date.now();let response:Response;
   const maxRedirects=p.maxRedirects??0;
   try {
    let target=raw;
    for(let hop=0;;hop++){
     response=await call(target,{...init,redirect:maxRedirects?'manual':'error',signal:AbortSignal.timeout(p.timeoutMs),headers:{...(p.cache&&cache.get(raw)?.etag?{'If-None-Match':cache.get(raw)!.etag!}:{}),...(p.cache&&cache.get(raw)?.modified?{'If-Modified-Since':cache.get(raw)!.modified!}:{}),...init.headers,'User-Agent':p.userAgent,Accept:p.accept??'application/json','Accept-Language':'es-CL,es;q=0.9'}});
     if(!maxRedirects||response.status<300||response.status>=400||!response.headers.get('location'))break;
     if(hop>=maxRedirects)throw new ProviderError('too_many_redirects');
     const next=new URL(response.headers.get('location')!,target).toString();await response.body?.cancel();
     await guard(next,p.domains); // una redirección fuera de los dominios autorizados se rechaza
     if(requests>=p.maxRequests)throw new ProviderError('quota_exhausted');const d=p.minIntervalMs-(Date.now()-last);if(d>0)await wait(d);requests++;last=Date.now();target=next;
    }
   }catch(e){if(e instanceof ProviderError)throw e;if(attempt<p.retries){await wait(1500);continue;}suspended='network_or_timeout';throw new ProviderError(suspended);}
   if([401,403,406].includes(response.status)){suspended='access_denied';throw new ProviderError(suspended);}
   if(response.status===429){
    // Suspend this run. Honor Retry-After by making no further request; no endpoint rotation.
    const h=response.headers.get('Retry-After');const until=h&&/^\d+$/.test(h)?Date.now()+Number(h)*1000:h?Date.parse(h):Date.now()+30000;
    suspended='rate_limited_until_'+new Date(Number.isFinite(until)?until:Date.now()+30000).toISOString();throw new ProviderError(suspended);
   }
   if(response.status===304&&p.cache&&cache.has(raw))return cache.get(raw)!.text;
   if(!response.ok){if(response.status>=500&&attempt<p.retries){await wait(1500);continue;}throw new ProviderError('http_'+response.status);}
   if(Number(response.headers.get('content-length'))>p.maxBytes)throw new ProviderError('response_too_large');
   const reader=response.body?.getReader();if(!reader)throw new ProviderError('empty_response');let size=0;const chunks:Uint8Array[]=[];
   for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>p.maxBytes){await reader.cancel();throw new ProviderError('response_too_large');}chunks.push(value);}
   const bytes=new Uint8Array(size);let pos=0;for(const b of chunks){bytes.set(b,pos);pos+=b.length;}const text=new TextDecoder().decode(bytes);if(p.cache)cache.set(raw,{text,etag:response.headers.get('etag'),modified:response.headers.get('last-modified')});return text;
  }throw new ProviderError('retry_exhausted');
 };
 return Object.assign(get,{stats:()=>({requests,suspended})});
}
