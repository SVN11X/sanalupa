import {useState} from 'react';
import {z} from 'zod';
import {assertPublicSafe} from './privacy';
import {Url} from './evidence';
const Request=z.object({id:z.string().max(100),professionalId:z.string().max(180),field:z.string().max(100),description:z.string().min(8).max(1000),sourceUrl:Url,status:z.enum(['open','reviewing','resolved','rejected']),updatedAt:z.string().datetime()}).strict();
const Inbox=z.object({version:z.literal(1),requests:z.array(Request).max(100)}).strict();
type RequestType=z.infer<typeof Request>;
const key='sanalupa:corrections:v1';
function saved(){try{return Inbox.parse(JSON.parse(localStorage.getItem(key)??'{"version":1,"requests":[]}')).requests;}catch{return [];}}
export default function CorrectionDesk(){const [requests,setRequests]=useState<RequestType[]>(saved),[error,setError]=useState(''),[message,setMessage]=useState('');
 const persist=(next:RequestType[])=>{assertPublicSafe(next);localStorage.setItem(key,JSON.stringify({version:1,requests:next}));setRequests(next);};
 return <section className="correction-desk"><h2>Bandeja local de correcciones</h2><p>Guarda y exporta solicitudes para su revisión. No hay receptor configurado y no se envía información. Los cambios de estado de esta bandeja no modifican ni verifican el catálogo.</p>
 <form onSubmit={e=>{e.preventDefault();const form=e.currentTarget,v=new FormData(form);try{const request=Request.parse({id:crypto.randomUUID(),professionalId:v.get('professionalId'),field:v.get('field'),description:v.get('description'),sourceUrl:v.get('sourceUrl'),status:'open',updatedAt:new Date().toISOString()});persist([...requests,request]);setError('');setMessage('Solicitud guardada en este navegador.');form.reset();}catch{setError('Revisa los campos. No incluyas RUN/RUT, datos clínicos ni credenciales.');}}}>
  <label>ID del registro<input name="professionalId" required maxLength={180}/></label><label>Campo por corregir<input name="field" required maxLength={100}/></label><label>Descripción, sin datos de pacientes<textarea name="description" required minLength={8} maxLength={1000}/></label><label>Fuente pública HTTPS<input name="sourceUrl" type="url" required/></label><button className="primary">Guardar solicitud local</button>
 </form>{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
 <label>Importar solicitudes o estados revisados<input type="file" accept=".json,application/json" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;try{if(file.size>200000)throw Error();const inbox=Inbox.parse(JSON.parse(await file.text()));assertPublicSafe(inbox);const map=new Map(requests.map(r=>[r.id,r]));for(const r of inbox.requests)map.set(r.id,r);persist([...map.values()].slice(0,100));setError('');setMessage('Solicitudes importadas; catálogo sin modificar.');}catch{setError('El archivo no tiene el esquema permitido o contiene información privada.');}}}/></label>
 <button className="secondary" onClick={()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,requests},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='sanalupa-correcciones.json';a.click();URL.revokeObjectURL(url);}}>Exportar solicitudes y estados</button>
 <ul>{requests.map(r=><li key={r.id}><strong>{r.professionalId} · {r.field}</strong><p>{r.description}</p><a href={r.sourceUrl} target="_blank" rel="noopener noreferrer">Fuente aportada</a><label>Estado de la solicitud {r.id.slice(0,6)}<select value={r.status} onChange={e=>{try{persist(requests.map(x=>x.id===r.id?{...x,status:e.target.value as RequestType['status'],updatedAt:new Date().toISOString()}:x));}catch{setError('No se pudo guardar el cambio.');}}}><option value="open">Pendiente</option><option value="reviewing">En revisión</option><option value="resolved">Resuelta por revisor</option><option value="rejected">Rechazada por revisor</option></select></label></li>)}</ul>
 <button className="text-button" onClick={()=>{try{persist([]);setMessage('Bandeja local vaciada.');}catch{setError('El navegador no permite cambiar el almacenamiento.');}}}>Vaciar bandeja local</button>
 </section>;
}
