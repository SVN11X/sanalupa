import {normalize} from './geo';
/** Equivalencias de denominación profesional; no clasifica síntomas ni convierte cursos en profesiones. */
const aliases=new Map<string,string>([
 ...['medico','medica','medico cirujano','medica cirujana'].map(x=>[x,'medico cirujano'] as const),
 ...['psicologo','psicologa','psicologia'].map(x=>[x,'psicologo'] as const),
 ...['cirujano dentista','cirujana dentista','odontologo','odontologa','odontologia','dentista'].map(x=>[x,'cirujano dentista'] as const),
 ...['kinesiologo','kinesiologa','kinesiologia'].map(x=>[x,'kinesiologo'] as const),
]);
export function canonicalProfession(value:string){const key=normalize(value).replace(/[-()/]/g,' ').replace(/\s+/g,' ').trim();return aliases.get(key)??key;}
