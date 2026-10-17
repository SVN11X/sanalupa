import {prepareCatalog} from './build-public-snapshot';
import {args,atomicJson,readJson,isMain} from './io';
import {emptyJournal,type Journal} from './credentials/verification';
import {inventory} from './enrichment/queue';
import {rankCandidates,environmentFromCatalog,DEFAULT_CONFIG,type SearchContext} from '../src/scoring';
export async function main(){const a=args(),asOf=a.value('--as-of',new Date().toISOString().slice(0,10))!;
 const journal=await readJson<Journal>('private/verification/journal.json',emptyJournal()),{catalog,profiles,index}=await prepareCatalog('.',journal,asOf);
 const gaps=inventory(catalog,asOf);
 let report:unknown={asOf,professionals:catalog.professionals.length,sites:catalog.sites.length,ratings:catalog.ratings.length,profiles:profiles.size,declaredEducation:catalog.professionals.filter(p=>p.dossier?.academic.length).length,officialTitles:catalog.professionals.filter(p=>p.dossier?.academic.some(a=>a.category==='professional_title'&&a.name.state==='verified')).length,confirmedIdentities:catalog.professionals.filter(p=>p.dossier?.identity==='confirmed').length,indexGeneratedAt:index.generatedAt,gaps:Object.fromEntries([...new Set(gaps.flatMap(x=>x.missing))].map(f=>[f,gaps.filter(x=>x.missing.includes(f)).length]))};
 if(a.has('--score')){const context:SearchContext={profession:a.value('--profession'),specialty:a.value('--specialty'),service:a.value('--service'),reviewSource:a.value('--source','doctoralia')!,useReviews:!a.has('--no-reviews')};
  const env=environmentFromCatalog(catalog,asOf);const r=rankCandidates(catalog.professionals,context,env);
  report={...report as object,context,model:DEFAULT_CONFIG,groups:r.groups.map(g=>({key:g.key,count:g.items.length,top:g.items.slice(0,5)})),incomplete:r.incomplete.length,
   weightSensitivity:[.1,.2,.3].map(reviews=>{const variation=rankCandidates(catalog.professionals,context,env,{...DEFAULT_CONFIG,weights:{...DEFAULT_CONFIG.weights,reviews}});return {reviewsWeight:reviews,groups:variation.groups.length,comparable:variation.groups.reduce((s,g)=>s+g.items.length,0)};}),sensitivity:[10,20,40].map(m=>{const variation=rankCandidates(catalog.professionals,context,env,{...DEFAULT_CONFIG,m});return {m,groups:variation.groups.length,comparable:variation.groups.reduce((s,g)=>s+g.items.length,0)};})};
 }
 if(!a.has('--dry-run'))await atomicJson(a.value('--output','reports/data-audit.json')!,report);console.log(JSON.stringify(report));
}
if(isMain(import.meta.url))main().catch(()=>{console.error('assessment_report_failed');process.exitCode=1;});
