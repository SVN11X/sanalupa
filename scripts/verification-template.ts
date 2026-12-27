import {prepareCatalog} from './build-public-snapshot';
import {args,atomicJson,privatePath,isMain} from './io';
export async function main(){
 const a=args(),id=a.value('--professional');if(!id)throw Error('professional_id_required');
 const {catalog}=await prepareCatalog(),p=catalog.professionals.find(p=>p.id===id);if(!p)throw Error('professional_not_found');
 const today=new Date().toISOString().slice(0,10),output=privatePath(a.value('--output','private/verification/lote.json')!);
 const batch={version:2,origin:{sourceId:'rnpi',name:'Registro Nacional de Prestadores Individuales',url:'https://rnpi.superdesalud.gob.cl/',policyUrl:'https://www.superdesalud.gob.cl/normativa/circular-ip-n52/',authority:'official_registry',publishAllowed:false,retentionDays:365,grantReference:'COMPLETAR alcance del permiso para publicar'},records:[{professionalId:p.id,name:p.name.value,profession:p.profession.value,registryNumber:null,registryAuthority:'rnpi',aliases:[],mode:'official_verification',evidenceUrl:'https://rnpi.superdesalud.gob.cl/',recordLocator:'COMPLETAR registro y certificado específicos',checkedAt:today,academic:[],siteIds:[],services:[],languages:[],populations:[],accessibility:[],offers:[]}]};
 if(!a.has('--dry-run'))await atomicJson(output,batch);
 console.log(JSON.stringify({dryRun:a.has('--dry-run'),professionalId:id,note:'Plantilla pendiente: completar permiso, registro, comprobación, antecedentes por elemento y evidencia. No verifica ni publica.'}));
}
if(isMain(import.meta.url))main().catch(()=>{console.error('verification_template_failed: utiliza un ID existente y una ruta private/');process.exitCode=1;});
