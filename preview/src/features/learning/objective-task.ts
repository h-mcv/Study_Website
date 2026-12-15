import {isRecord} from '../../data/legacy-snapshot.ts';
import {validateExactAnswers,exactRecallScore} from '../flashcards/exact-recall.ts';
import type {MarkFeedback} from '../papers/practice-marking.ts';

export const objectiveKinds=['matching','cloze','listening'] as const;
export type ObjectiveKind=typeof objectiveKinds[number];
type Item={id:string;prompt:string;marks:number;repair:string};
export type ObjectiveItem=Item&({kind:'text';answers:string[]}|{kind:'choice';options:string[];answer:string}|{kind:'match';answerId:string});
export type ObjectiveTask={version:1;kind:ObjectiveKind;items:ObjectiveItem[];options?:{id:string;label:string}[]};
export type ObjectiveResponse={id:string;value:string};
export type ObjectiveOutcome={id:string;correct:boolean};
const text=(v:unknown,n:number):v is string=>typeof v==='string'&&!!v.trim()&&v.length<=n;
const id=(v:unknown):v is string=>text(v,80)&&/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(v);
const int=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;
const norm=(s:string)=>s.normalize('NFC').trim().replace(/\s+/gu,' ');
export function decodeObjectiveTask(raw:unknown,max:unknown):ObjectiveTask|null{
 if(!isRecord(raw)||raw.version!==1||!objectiveKinds.includes(raw.kind as ObjectiveKind)||!int(max,1,400)||!Array.isArray(raw.items)||raw.items.length<2||raw.items.length>20)return null;
 let options:ObjectiveTask['options'];
 if(raw.kind==='matching'){
  if(!Array.isArray(raw.options)||raw.options.length<raw.items.length||raw.options.length>24)return null;
  options=[];const ids=new Set<string>(),labels=new Set<string>();
  for(const o of raw.options){
   if(!isRecord(o)||!id(o.id)||ids.has(o.id)||!text(o.label,250)||labels.has(norm(o.label)))return null;
   ids.add(o.id);labels.add(norm(o.label));options.push({id:o.id,label:o.label.trim()});
  }
 }else if(raw.options!==undefined)return null;
 const items:ObjectiveItem[]=[],ids=new Set<string>(),prompts=new Set<string>(),matches=new Set<string>();
 for(const i of raw.items){
  if(!isRecord(i)||!id(i.id)||ids.has(i.id)||!text(i.prompt,600)||prompts.has(norm(i.prompt))||!int(i.marks,1,max)||!text(i.repair,300))return null;
  ids.add(i.id);prompts.add(norm(i.prompt));
  const common={id:i.id,prompt:i.prompt.trim(),marks:i.marks,repair:i.repair.trim()};
  if(raw.kind==='matching'){
   if(i.kind!=='match'||!id(i.answerId)||matches.has(i.answerId)||!options?.some(o=>o.id===i.answerId))return null;
   matches.add(i.answerId);items.push({...common,kind:'match',answerId:i.answerId});
  }else if(i.kind==='text'){
   const answers=validateExactAnswers(i.answers);if(!answers)return null;
   if(raw.kind==='cloze'&&(i.prompt.match(/\[blank\]/g)??[]).length!==1)return null;
   items.push({...common,kind:'text',answers});
  }else if(raw.kind==='listening'&&i.kind==='choice'){
   if(!Array.isArray(i.options)||i.options.length<2||i.options.length>8||!i.options.every(o=>text(o,250))||new Set(i.options.map(norm)).size!==i.options.length||typeof i.answer!=='string'||!i.options.includes(i.answer))return null;
   items.push({...common,kind:'choice',options:i.options.slice(),answer:i.answer});
  }else return null;
 }
 if(items.reduce((n,i)=>n+i.marks,0)!==max)return null;
 return {version:1,kind:raw.kind as ObjectiveKind,items,...(options?{options}:{})};
}
/** Missing response is an explicit blank worth zero, not an omitted item.
 * Matching is one-to-one; duplicate selections are refused, not rewarded.
 * Typed keys preserve case and accents and allow only reviewed alternatives. */
export function assessObjectiveTask(task:ObjectiveTask,raw:unknown){
 if(!Array.isArray(raw)||raw.length!==task.items.length)return null;
 const responses=new Map<string,string>(),used=new Set<string>();
 for(const r of raw){
  if(!isRecord(r)||typeof r.id!=='string'||responses.has(r.id)||typeof r.value!=='string'||r.value.length>250)return null;
  responses.set(r.id,r.value);
 }
 const outcomes:ObjectiveOutcome[]=[];
 for(const i of task.items){
  const v=responses.get(i.id);if(v===undefined)return null;
  if(i.kind==='match'&&v!==''){
   if(!task.options?.some(o=>o.id===v)||used.has(v))return null;used.add(v);
  }
  if(i.kind==='choice'&&v!==''&&!i.options.includes(v))return null;
  outcomes.push({id:i.id,correct:i.kind==='text'?exactRecallScore(i.answers,v)===1:i.kind==='match'?v===i.answerId:v===i.answer});
 }
 return objectiveFeedback(task,outcomes);
}
/** History stores checked per-item outcomes, not the student's raw text.
 * Replay recomputes the original weighted total against immutable keys. */
export function objectiveFeedback(task:ObjectiveTask,raw:unknown):{outcomes:ObjectiveOutcome[];feedback:MarkFeedback}|null{
 if(!Array.isArray(raw)||raw.length!==task.items.length)return null;
 const outcomes:ObjectiveOutcome[]=[],points:MarkFeedback['points']=[],seen=new Set<string>();
 let weakest:ObjectiveItem|undefined;
 for(let n=0;n<task.items.length;n++){
  const i=task.items[n]!,o=raw[n];
  if(!isRecord(o)||o.id!==i.id||seen.has(i.id)||typeof o.correct!=='boolean')return null;
  seen.add(i.id);outcomes.push({id:i.id,correct:o.correct});
  points.push({criterion:'Item '+(n+1),available:i.marks,awarded:o.correct?i.marks:0,feedback:o.correct?'Matches the reviewed key.':i.repair});
  if(!o.correct&&(!weakest||i.marks>weakest.marks))weakest=i;
 }
 return {outcomes,feedback:{points,earned:points.reduce((n,p)=>n+p.awarded,0),max:points.reduce((n,p)=>n+p.available,0),workedAnswer:'Compare each response with its reviewed key.',next:weakest?.repair??'Revisit this skill in a different suitable task.',mistakeType:'other'}};
}
export function objectiveKeyLabel(task:ObjectiveTask,i:ObjectiveItem){
 return i.kind==='text'?i.answers.join(' / '):i.kind==='choice'?i.answer:task.options?.find(o=>o.id===i.answerId)?.label??'';
}
