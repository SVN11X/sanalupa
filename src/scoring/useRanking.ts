import {useEffect,useMemo,useRef,useState} from 'react';
import type {ProfessionalType} from '../schema';
import {rankCandidates,type Environment,type SearchContext} from './index';
type Ranking=ReturnType<typeof rankCandidates>;
/** Medición de referencia: ~1 s a 50.000; el cálculo pasa a un worker desde 10.000. */
export function useRanking(people:ProfessionalType[],context:SearchContext,environment:Environment|null){
 const worker=useRef<Worker|null>(null),request=useRef(0);
 const [state,setState]=useState<{people:ProfessionalType[];context:SearchContext;environment:Environment;result:Ranking}|null>(null);
 const [fallback,setFallback]=useState(false);
 const threaded=!!environment&&environment.professionals.length>=10000&&typeof Worker!=='undefined'&&!fallback;
 useEffect(()=>{
  if(!threaded||!environment)return;
  let w:Worker;
  try{w=new Worker(new URL('./worker.ts',import.meta.url),{type:'module'});worker.current=w;w.postMessage({type:'init',environment});w.onerror=()=>setFallback(true);}
  catch{setFallback(true);return;}
  return()=>{w.terminate();worker.current=null;};
 },[environment,threaded]);
 useEffect(()=>{
  if(!threaded||!environment||!worker.current)return;
  const id=++request.current,w=worker.current;
  w.onmessage=(event:MessageEvent<{request:number;result:Ranking}>)=>{if(event.data.request===request.current)setState({people,context,environment,result:event.data.result});};
  w.postMessage({type:'rank',request:id,ids:people.map(p=>p.id),context});
 },[people,context,environment,threaded]);
 const immediate=useMemo(()=>!threaded&&environment?rankCandidates(people,context,environment):null,[people,context,environment,threaded]);
 const ready=state?.people===people&&state.context===context&&state.environment===environment;
 return {ranking:threaded?(ready?state!.result:null):immediate,busy:threaded&&!ready};
}
