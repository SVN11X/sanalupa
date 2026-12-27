/** Interna valores y estructuras repetidas sin perder evidencia. No usa librerías ni red. */
type Node=string|number|boolean|null|{a:number[]}|{o:[number,number][]};
export type PackedCatalog={encoding:'sanalupa-dag-v1';root:number;nodes:Node[]};
export function packCatalog(input:unknown):PackedCatalog{
 const nodes:Node[]=[],seen=new Map<string,number>();
 const intern=(node:Node)=>{const key=JSON.stringify(node),old=seen.get(key);if(old!==undefined)return old;const id=nodes.length;nodes.push(node);seen.set(key,id);return id;};
 const visit=(v:unknown):number=>{
  if(v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number')return intern(v);
  if(Array.isArray(v))return intern({a:v.map(visit)});
  if(v&&typeof v==='object')return intern({o:Object.entries(v).filter(([,value])=>value!==undefined).map(([k,value])=>[intern(k),visit(value)])});
  throw Error('unsupported_catalog_value');
 };
 const root=visit(input);return {encoding:'sanalupa-dag-v1',root,nodes};
}
export function unpackCatalog(input:unknown):unknown{
 if(!input||typeof input!=='object'||(input as {encoding?:string}).encoding!=='sanalupa-dag-v1')return input;
 const packed=input as PackedCatalog;
 if(!Array.isArray(packed.nodes)||packed.nodes.length>3000000||!Number.isInteger(packed.root)||packed.root!==packed.nodes.length-1)throw Error('invalid_packed_catalog');
 const decoded:unknown[]=[];
 const get=(ref:number,limit:number)=>{if(!Number.isInteger(ref)||ref<0||ref>=limit)throw Error('invalid_packed_reference');return decoded[ref];};
 for(let i=0;i<packed.nodes.length;i++){const node=packed.nodes[i];
  if(node===null||['string','number','boolean'].includes(typeof node)){decoded.push(node);continue;}
  if(!node||typeof node!=='object')throw Error('invalid_packed_node');
  if('a'in node&&Object.keys(node).length===1&&Array.isArray(node.a)){decoded.push(node.a.map(ref=>get(ref,i)));continue;}
  if('o'in node&&Object.keys(node).length===1&&Array.isArray(node.o)){
   const obj:Record<string,unknown>={};
   for(const pair of node.o){if(!Array.isArray(pair)||pair.length!==2)throw Error('invalid_packed_pair');const [key,value]=pair,k=get(key,i);if(typeof k!=='string'||['__proto__','constructor','prototype'].includes(k)||Object.hasOwn(obj,k))throw Error('invalid_packed_key');obj[k]=get(value,i);}decoded.push(obj);continue;
  }
  throw Error('invalid_packed_node');
 }
 return decoded[packed.root];
}
