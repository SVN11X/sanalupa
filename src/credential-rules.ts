import type {Academic} from './facts';
/** Revisión humana normativa pendiente antes de cambiar esta tabla. No infiere inhabilitación. */
export const SPECIALTY_RULES={version:'cl-ds18-2025/review-2026-10-15',reviewedAt:'2026-10-15',
  source:'https://www.superdesalud.gob.cl/noticias/2026/01/certificacion-de-especialidades-de-los-prestadores-individuales-de-salud-decreto-no-18-2025-minsal-mineduc-prorroga-automaticamente-las-certificaciones-que-vencian-el-31-de-diciembre-de-2025/',
  renewalDecreePublishedAt:null as string|null};
export function specialtyValidity(a:Academic,asOf:string,rules=SPECIALTY_RULES):'historical'|'current'|'extended'|'review_required'{
  if(!['specialty','subspecialty'].includes(a.category))return 'historical';
  if(!a.expiresAt)return 'review_required';
  if(a.expiresAt>=asOf)return 'current';
  if(a.ruleId==='cl-ds18-2025'&&a.expiresAt==='2025-12-31'){
    if(!rules.renewalDecreePublishedAt)return (Date.parse(asOf)-Date.parse(rules.reviewedAt))/86400000<=90?'extended':'review_required';
    const end=new Date(rules.renewalDecreePublishedAt+'T00:00:00Z');end.setUTCMonth(end.getUTCMonth()+7,0);
    return asOf<=end.toISOString().slice(0,10)?'extended':'review_required';
  }
  return 'review_required';
}
