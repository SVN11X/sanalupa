import {z} from 'zod';
export function safeUrl(v:string):boolean {
 try {const u=new URL(v);if([...u.searchParams.keys()].some(k=>/^(rut|run|patient|email|apikey|api_key|access_token|token|authorization|key)$/i.test(k))||/\/(rut|run)\//i.test(u.pathname))return false;return u.protocol==='https:' && !u.username && !u.password && u.port==='' && !/^localhost$|\.local$|\.internal$|\.test$|\.invalid$/i.test(u.hostname) && !/^[\d.]+$|:|^0x/i.test(u.hostname) && u.hostname.includes('.');} catch{return false;}
}
export const Url=z.string().refine(safeUrl,'URL pública HTTPS requerida');
export const DateText=z.string().regex(/^\d{4}-\d{2}-\d{2}(T.*Z)?$/).refine(x=>Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x.slice(0,10),'Fecha inválida');
export const Evidence=z.object({sourceId:z.string().min(1),url:Url,checkedAt:DateText,sourceUpdatedAt:DateText.nullable(),statement:z.enum(['source_record','declared','official','pending']),publicationUntil:DateText.optional()}).strict();
export const TextFact=z.object({value:z.string().min(1).max(180),evidence:Evidence}).strict();
