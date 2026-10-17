/** Publicaciones por lista permitida + rechazo de campos privados inesperados, también en errores. */
export function assertPublicSafe(value:unknown):void{
 const walk=(v:unknown)=>{if(!v||typeof v!=='object')return;if(Array.isArray(v)){v.forEach(walk);return;}
  for(const [key,item] of Object.entries(v)){
   if(/^(rut|run|dv|birthdate|dateofbirth|fecha_nacimiento|apikey|api_key|authorization|access_token|secret|privateKey|rawResponse|patient|patientName)$/i.test(key))throw Error('private_field_in_public_projection');
   walk(item);
  }
 };walk(value);
 const s=JSON.stringify(value);
 if(/\b\d{1,2}\.?\d{3}\.?\d{3}-[\dkK]\b|[?&](?:apikey|api_key|access_token|rut|run)=|\/(?:rut|run)\/|ghp_[\w]{20}|BEGIN PRIVATE KEY|HF_TOKEN|AIza[\w-]{20}/i.test(s))throw Error('private_value_in_public_projection');
}
