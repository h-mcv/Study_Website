import {isRecord} from '../../data/legacy-snapshot.ts';
import type {MarkFeedback} from '../papers/practice-marking.ts';

export const rubricModalities=['written','listening','speaking','practical','performance'] as const;
export type RubricModality=typeof rubricModalities[number];
export type RubricCriterion={id:string;label:string;available:number;guidance:string;repair:string};
export type ReviewedRubric={version:1;modality:RubricModality;criteria:RubricCriterion[]};
export type RubricScore={id:string;awarded:number};
export type RubricOrigin='self-rubric'|'teacher-reported';
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const norm=(s:string)=>s.trim().replace(/\s+/g,' ').toLowerCase();
const points=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;

export function decodeReviewedRubric(value:unknown,max:unknown):ReviewedRubric|null{
 if(!isRecord(value)||value.version!==1||!rubricModalities.includes(value.modality as RubricModality)||!points(max,1,400)||!Array.isArray(value.criteria)||!value.criteria.length||value.criteria.length>12)return null;
 const criteria:RubricCriterion[]=[],ids=new Set<string>(),labels=new Set<string>();
 for(const c of value.criteria){
  if(!isRecord(c)||!text(c.id,80)||!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(c.id)||ids.has(c.id)||!text(c.label,160)||labels.has(norm(c.label))||!points(c.available,1,max)||!text(c.guidance,500)||!text(c.repair,300))return null;
  ids.add(c.id);labels.add(norm(c.label));criteria.push({id:c.id,label:c.label.trim(),available:c.available,guidance:c.guidance.trim(),repair:c.repair.trim()});
 }
 if(criteria.reduce((n,c)=>n+c.available,0)!==max)return null;
 return {version:1,modality:value.modality as RubricModality,criteria};
}

/** All awards must be explicitly supplied against the same reviewed rubric.
 * Zero is a real award; missing criteria, unknown IDs and fractions are not.
 * No generated answer, diagnostic claim or inferred performance. */
export function assessReviewedRubric(rubric:ReviewedRubric,raw:unknown):{scores:RubricScore[];feedback:MarkFeedback}|null{
 if(!Array.isArray(raw)||raw.length!==rubric.criteria.length)return null;
 const byId=new Map<string,number>();
 for(const s of raw){
  if(!isRecord(s)||typeof s.id!=='string'||byId.has(s.id)||!points(s.awarded,0,400))return null;
  byId.set(s.id,s.awarded);
 }
 const scores:RubricScore[]=[],result:MarkFeedback['points']=[];
 let weakest:RubricCriterion|undefined,loss=0;
 for(const c of rubric.criteria){
  const awarded=byId.get(c.id);
  if(awarded===undefined||awarded>c.available)return null;
  scores.push({id:c.id,awarded});
  result.push({criterion:c.label,available:c.available,awarded,feedback:awarded===c.available?'Full marks reported for this criterion.':c.repair});
  if(c.available-awarded>loss){weakest=c;loss=c.available-awarded;}
 }
 return {scores,feedback:{points:result,earned:result.reduce((n,c)=>n+c.awarded,0),max:result.reduce((n,c)=>n+c.available,0),workedAnswer:'Compare the completed attempt with the reviewed criteria.',next:weakest?weakest.repair:'Repeat a suitable independent task later; use the reviewed criteria to check it.',mistakeType:'other'}};
}

export const rubricLabel=(origin:RubricOrigin)=>origin==='teacher-reported'?'Teacher-awarded (student-reported)':'Self-assessed rubric';
