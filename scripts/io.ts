import {mkdir,readFile,writeFile,rename,rm} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
export async function readJson<T>(path:string,fallback?:T):Promise<T>{try{return JSON.parse(await readFile(path,'utf8'));}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT'&&fallback!==undefined)return fallback;throw e;}}
export async function atomicJson(path:string,value:unknown){await mkdir(dirname(path),{recursive:true});const tmp=path+'.'+process.pid+'.tmp';try{await writeFile(tmp,JSON.stringify(value,null,2)+'\n',{flag:'wx'});await rename(tmp,path);}finally{await rm(tmp,{force:true});}}
export function isMain(url:string){return !!process.argv[1]&&new URL(url).pathname===resolve(process.argv[1]);}
export function args(){const a=process.argv.slice(2);const value=(flag:string,defaultValue?:string)=>{const i=a.indexOf(flag);return i<0?defaultValue:a[i+1];};return {has:(flag:string)=>a.includes(flag),value};}
export function privatePath(path:string){const p=resolve(path);if(!p.startsWith(resolve('private')+'/'))throw Error('path_must_be_inside_ignored_private_directory');return p;}
