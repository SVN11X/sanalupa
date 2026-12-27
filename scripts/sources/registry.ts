import matrix from './registry.json';
export const sourceMatrix=matrix;
export function sourcePolicy(id:string){const source=matrix.sources.find(s=>s.id===id);if(!source)throw Error('unknown_source');return source;}
