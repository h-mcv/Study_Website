import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {findCourseSpec,parserVersion,type CourseSpec} from '../classes/course-catalogue.ts';
import {prerequisiteReadiness} from './engine.ts';
import {type ComponentEvidence} from './curriculum-evidence.ts';
export type PrerequisiteEdge={before:string;after:string};
export type PrerequisiteCommand={kind:'learning-prerequisite';subjectId:string;specId:string;specSha:string;before:string;after:string;remove?:boolean};
const key=(subjectId:string,spec:CourseSpec)=>JSON.stringify([subjectId,spec.id,spec.sha,parserVersion]);
const validId=(id:unknown,spec:CourseSpec):id is string=>typeof id==='string'&&id.length<=250&&id.startsWith(spec.id+'_')&&/^[a-zA-Z0-9_-]+$/.test(id);
export function validatePrerequisites(raw:unknown,spec:CourseSpec):PrerequisiteEdge[]|null{
 if(!Array.isArray(raw)||raw.length>1000)return null;
 const edges:PrerequisiteEdge[]=[],seen=new Set<string>(),adj=new Map<string,string[]>(),indegree=new Map<string,number>();
 for(const e of raw){
  if(!isRecord(e)||!validId(e.before,spec)||!validId(e.after,spec)||e.before===e.after)return null;
  const id=JSON.stringify([e.before,e.after]);if(seen.has(id))return null;seen.add(id);
  edges.push({before:e.before,after:e.after});
  const targets=adj.get(e.before)??[];targets.push(e.after);adj.set(e.before,targets);
  if(!indegree.has(e.before))indegree.set(e.before,0);
  indegree.set(e.after,(indegree.get(e.after)??0)+1);
 }
 const queue=[...indegree].filter(([,n])=>n===0).map(([id])=>id);
 let visited=0;
 for(let i=0;i<queue.length;i++){visited++;for(const target of adj.get(queue[i]!)??[]){const n=indegree.get(target)!-1;indegree.set(target,n);if(n===0)queue.push(target);}}
 return visited===indegree.size?edges:null;
}
export function readPrerequisites(snapshot:LegacyStudySnapshot,subjectId:string,spec:CourseSpec):PrerequisiteEdge[]|null{
 const learning=snapshot.flashcardLearning;
 if(learning===undefined)return [];
 if(!isRecord(learning))return null;
 const graphs=learning.curriculumPrerequisites;
 if(graphs===undefined)return [];
 if(!isRecord(graphs))return null;
 const value=graphs[key(subjectId,spec)];
 return value===undefined?[]:validatePrerequisites(value,spec);
}
export function applyPrerequisiteCommand(snapshot:LegacyStudySnapshot,command:PrerequisiteCommand):{snapshot:LegacyStudySnapshot}|{error:string}{
 const subjects=Array.isArray(snapshot.subjects)?snapshot.subjects.filter(s=>isRecord(s)&&s.id===command.subjectId):[];
 const subject=subjects.length===1&&isRecord(subjects[0])?subjects[0]:null;
 const spec=subject&&subject.active!==false&&typeof subject.name==='string'?findCourseSpec(subject.name):null;
 if(!spec||spec.id!==command.specId||spec.sha!==command.specSha||!validId(command.before,spec)||!validId(command.after,spec)||command.before===command.after)return {error:'Choose two different objectives in the current specification.'};
 const prior=readPrerequisites(snapshot,command.subjectId,spec);
 if(!prior)return {error:'Saved prerequisite relationships need recovery.'};
 const match=(e:PrerequisiteEdge)=>e.before===command.before&&e.after===command.after;
 if(command.remove&&!prior.some(match)||!command.remove&&prior.some(match))return {error:'This relationship is already in the requested state.'};
 const next=validatePrerequisites(command.remove?prior.filter(e=>!match(e)):[...prior,{before:command.before,after:command.after}],spec);
 if(!next)return {error:'This relationship would introduce a cycle or exceed the supported graph size.'};
 const learning=isRecord(snapshot.flashcardLearning)?snapshot.flashcardLearning:{};
 const graphs=isRecord(learning.curriculumPrerequisites)?learning.curriculumPrerequisites:{};
 return {snapshot:{...snapshot,flashcardLearning:{...learning,curriculumPrerequisites:{...graphs,[key(command.subjectId,spec)]:next}}}};
}
/** Unknown or insufficient evidence never becomes a prerequisite failure.
 * Only explicitly reviewed edges with current objective identities are used. */
export function assessPrerequisites(edges:readonly PrerequisiteEdge[],components:ReadonlyMap<string,ComponentEvidence>,target:string){
 const inputs=edges.filter(e=>e.after===target&&components.has(e.before)&&components.has(e.after)).map(e=>{
  const component=components.get(e.before)!;
  const levels=[component.levels[1],component.levels[2]].filter(l=>l.observations>=2&&l.effectiveN>=.15&&l.questionIds.length>=2&&l.estimate!==null);
  return {id:e.before,mastery:levels.length?Math.min(...levels.map(l=>l.estimate!)):null};
 });
 const unknown=inputs.filter(i=>i.mastery===null).map(i=>i.id);
 const weak=inputs.filter(i=>i.mastery!==null&&i.mastery<.65).map(i=>i.id);
 const readiness=inputs.length&&!unknown.length?prerequisiteReadiness(inputs.map(i=>({mastery:i.mastery!,weight:1}))):null;
 return {readiness,unknown,weak,count:inputs.length};
}
