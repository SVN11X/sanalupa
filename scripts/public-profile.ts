import {DoctoraliaProfileSchema,type DoctoraliaProfile} from '../src/doctoralia';
import {assertPublicSafe} from '../src/privacy';
/** Los agregados bastan. Quitar nombres de autores no vuelve anónima la narrativa clínica. */
export function publicProfile(input:DoctoraliaProfile):DoctoraliaProfile{
 const p=DoctoraliaProfileSchema.parse({...input,reviews:[],qna:{count:input.qna.count,url:input.qna.url,items:[]},rating:{...input.rating,tags:[]}});
 assertPublicSafe(p);return p;
}
