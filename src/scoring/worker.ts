import {rankCandidates,type Environment,type SearchContext} from './index';
import {buildReviewIndex} from './reviews';
let environment:Environment|null=null;
self.onmessage=(event:MessageEvent<{type:'init';environment:Environment}|{type:'rank';request:number;ids:string[];context:SearchContext}>)=>{
 const data=event.data;
 if(data.type==='init'){environment={...data.environment,reviewIndex:buildReviewIndex(data.environment.professionals,data.environment.ratings,data.environment.asOf)};return;}
 if(!environment)return;
 const ids=new Set(data.ids);const result=rankCandidates(environment.professionals.filter(p=>ids.has(p.id)),data.context,environment);
 self.postMessage({request:data.request,result});
};
