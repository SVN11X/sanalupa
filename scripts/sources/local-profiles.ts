import {readJson} from '../io';
import {DoctoraliaIndexSchema,DoctoraliaProfileSchema,type DoctoraliaProfile} from '../../src/doctoralia';
import {normalizeProfile} from '../normalize-professional';
import type {Dossier} from '../../src/facts';
import type {SourceConnector} from './contract';
/** Adaptador del corpus ya autorizado; no implica una nueva consulta ni renueva checkedAt. */
export async function localProfilesConnector(root='public/data/doctoralia'):Promise<SourceConnector<{slug:string;checkedAt:string},DoctoraliaProfile,Dossier>>{
 const index=DoctoraliaIndexSchema.parse(await readJson(root+'/indice.json'));
 return {id:'doctoralia-local',
  async discover(cursor,limit){const rows=index.professionals.slice(cursor.offset,cursor.offset+limit);return {candidates:rows.map(r=>({slug:r.id,checkedAt:r.f})),cursor:cursor.offset+limit<index.professionals.length?{offset:cursor.offset+limit,token:null}:null};},
  async fetch(candidate){if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(candidate.slug))throw Error('invalid_slug');return DoctoraliaProfileSchema.parse(await readJson(root+'/perfiles/'+candidate.slug+'.json'));},
  normalize:(raw,candidate)=>normalizeProfile(raw,candidate.checkedAt),
  health:()=>({state:'implemented',lastAttempt:null,lastSuccess:index.generatedAt,lastFailure:null,reason:'Local authorized corpus, not a live provider health check'})};
}
