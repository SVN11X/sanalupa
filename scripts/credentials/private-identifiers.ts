import {createHmac} from 'node:crypto';
/** Solo identificadores aportados con autorización/acuerdo; no hay recolección ni búsquedas por RUN. */
export function normalizeRun(input:string):string|null{
 const s=input.replace(/\./g,'').replace(/\s/g,'').toUpperCase();if(!/^\d{7,8}-[0-9K]$/.test(s))return null;
 const [body,dv]=s.split('-');let sum=0;for(let i=body.length-1,m=2;i>=0;i--,m=m===7?2:m+1)sum+=Number(body[i])*m;
 const n=11-sum%11;return (n===11?'0':n===10?'K':String(n))===dv?s:null;
}
export function privateRunKey(input:string,secret:string,authorization:{reference:string;providedBy:'professional'|'access_agreement'}):string{
 if(secret.length<32||!authorization.reference||!['professional','access_agreement'].includes(authorization.providedBy))throw Error('private_identifier_authorization_required');
 const run=normalizeRun(input);if(!run)throw Error('invalid_private_identifier');return createHmac('sha256',secret).update('sanalupa-identity-v1|'+run).digest('hex');
}
