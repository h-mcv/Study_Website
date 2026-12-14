import type {ClassCoverage} from './class-coverage.ts';
import {isRecord} from '../../data/legacy-snapshot.ts';
import {type StudyMaterials} from './study-materials.ts';
import {sectionWrittenExposures} from './section-exposures.ts';
export type SectionDependency={before:string;after:string};
export function validateSectionDependencies(raw:unknown,chapters:ClassCoverage['chapters']):SectionDependency[]|null{
 if(!Array.isArray(raw)||raw.length>1000)return null;
 const sources=new Set(edges.map(e=>e.before));
 for(const id of sources){
  const section=sections.get(id);if(!section||section.status!=='covered')continue;
  const {pair}=sectionWrittenExposures(library,section.subjectId,id,date);
  if(pair.length!==2||!pair.every(a=>a.score<.65))continue;
  const reachable=new Set<string>(),queue=[id];
  for(let i=0;i<queue.length;i++)for(const edge of edges)if(edge.before===queue[i]&&!reachable.has(edge.after)&&sections.get(edge.after)?.status==='covered'){reachable.add(edge.after);queue.push(edge.after);}
  if(reachable.size)result.set(id,{bonus:Math.min(18,8+4*reachable.size),dependents:reachable.size});
 }
 return result;
}
