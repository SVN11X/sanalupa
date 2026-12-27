import {performance} from 'node:perf_hooks';
import {renderToString} from 'react-dom/server';
import {createElement} from 'react';
import {assessmentCatalog,AS_OF} from '../tests/fixtures/assessment';
import {resultsFromCatalog,searchResults,type Filters} from '../src/domain';
import {environmentFromCatalog,rankCandidates} from '../src/scoring';
import {atomicJson} from './io';
// Fixtures aislados: nunca se pasan a public/ ni a los conectores de red.
const runs=[];
for(const count of [5000,20000,50000]){
 const c=assessmentCatalog(count);const start=performance.now(),rows=resultsFromCatalog(c,'professional',null),built=performance.now();
 const filters:Filters={query:'',commune:'',specialty:'Cardiología',profession:'Médico cirujano',verified:false,favoritesOnly:false,expanded:true,sort:'name',ratingSource:'fixture',minCount:5};
 const matches=searchResults(rows,filters,[],c.ratings),searched=performance.now();
 const result=rankCandidates(matches.flatMap(r=>r.professional?[r.professional]:[]),{profession:'Médico cirujano',specialty:'Cardiología',reviewSource:'fixture',useReviews:true},environmentFromCatalog(c,AS_OF,'synthetic-benchmark')),ranked=performance.now();
 const html=renderToString(createElement('main',{},rows.slice(0,12).map(r=>createElement('article',{key:r.id},createElement('h3',{},r.name),createElement('p',{},r.specialties.join(' · '))))));const rendered=performance.now();
 runs.push({count,results:matches.length,groups:result.groups.length,buildRowsMs:Math.round(built-start),searchMs:Math.round(searched-built),rankingMs:Math.round(ranked-searched),render12CardsSSRMs:Math.round(rendered-ranked),renderedBytes:html.length});
}
await atomicJson('reports/performance.json',{asOf:AS_OF,runs,note:'Node SSR is not a browser render. Browser timings are measured in Playwright separately. No real patient data or network calls.'});
console.log(JSON.stringify(runs));
