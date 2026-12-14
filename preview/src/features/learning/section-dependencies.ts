import type {ClassCoverage} from './class-coverage.ts';
import {isRecord} from '../../data/legacy-snapshot.ts';
import {type StudyMaterials} from './study-materials.ts';
import {sectionWrittenExposures} from './section-exposures.ts';
export type SectionDependency={before:string;after:string};
export function validateSectionDependencies(raw:unknown,chapters:ClassCoverage['chapters']):SectionDependency[]|null{
 if(!Array.isArray(raw)||raw.length>1000)return null;
 const owners=new Map(chapters.flatMap(c=>c.sections.map(s=>[s.id,c.subjectId] as const))),seen=new Set<string>(),adj=new Map<string,string[]>(),degrees=new Map<string,number>(),edges:SectionDependency[]=[];
 for(const e of raw){
  if(!isRecord(e)||typeof e.before!=='string'||typeof e.after!=='string'||e.before===e.after||!owners.has(e.before)||owners.get(e.before)!==owners.get(e.after))return null;
  const key=JSON.stringify([e.before,e.after]);if(seen.has(key))return null;seen.add(key);
  edges.push({before:e.before,after:e.after});const targets=adj.get(e.before)??[];targets.push(e.after);adj.set(e.before,targets);
  if(!degrees.has(e.before))degrees.set(e.before,0);degrees.set(e.after,(degrees.get(e.after)??0)+1);
 }
 const queue=[...degrees].filter(([,n])=>n===0).map(([id])=>id);
 for(let i=0;i<queue.length;i++)for(const target of adj.get(queue[i]!)??[]){const n=degrees.get(target)!-1;degrees.set(target,n);if(!n)queue.push(target);}
 return queue.length===degrees.size?edges:null;
}
/** Weakness is a conservative signal from recent reviewed, unassisted,
 * distinct-day attempts on exactly one section. It is not mastery. */
export function sectionDependencyPriorities(coverage:ClassCoverage|null|undefined,library:StudyMaterials|null|undefined,date:string){
 const result=new Map<string,{bonus:number;dependents:number}>();
 if(!coverage||!library||!coverage.dependencies?.length)return result;
 const edges=validateSectionDependencies(coverage.dependencies,coverage.chapters);if(!edges)return result;
 const sections=new Map(coverage.chapters.flatMap(c=>c.sections.map(s=>[s.id,{...s,subjectId:c.subjectId}] as const)));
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
