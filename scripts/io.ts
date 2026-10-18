import {mkdir,readFile,writeFile,rename,rm} from 'node:fs/promises';
import {dirname,isAbsolute,relative,resolve,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
export async function readJson<T>(path:string,fallback?:T):Promise<T>{try{return JSON.parse(await readFile(path,'utf8'));}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT'&&fallback!==undefined)return fallback;throw e;}}
export async function atomicJson(path:string,value:unknown){await mkdir(dirname(path),{recursive:true});const tmp=path+'.'+process.pid+'.tmp';try{await writeFile(tmp,JSON.stringify(value,null,2)+'\n',{flag:'wx'});await rename(tmp,path);}finally{await rm(tmp,{force:true});}}
export function isMain(url:string,entry=process.argv[1],windows=process.platform==='win32'){
 return !!entry&&url===pathToFileURL(entry,{windows}).href;
}
export function args(){const a=process.argv.slice(2);const value=(flag:string,defaultValue?:string)=>{const i=a.indexOf(flag);return i<0?defaultValue:a[i+1];};return {has:(flag:string)=>a.includes(flag),value};}
export function privatePath(path:string){
 const p=resolve(path),r=relative(resolve('private'),p);
 if(!r||r==='..'||r.startsWith('..'+sep)||isAbsolute(r))throw Error('path_must_be_inside_ignored_private_directory');
 return p;
}
