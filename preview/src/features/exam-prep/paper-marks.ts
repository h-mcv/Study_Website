/** Marked paper questions kept in the account under the optional
 * `examPrep.markings` field, so results reopen with the paper. */
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {decodeMarkResponse} from '../papers/practice-marking.ts';
import type {Flashcard,QuestionResult} from '../papers/paper-marking.ts';

export const maxMarkedPapers=12;
const clip=(value:unknown,max:number)=>typeof value==='string'?value.trim().slice(0,max):'';

/** A bounded, checked copy, or null when the result cannot be trusted. */
export function storedResult(raw:unknown):QuestionResult|null{
 if(!isRecord(raw)||!clip(raw.key,80)||!clip(raw.label,100)||typeof raw.max!=='number'||typeof raw.at!=='number'||!Number.isFinite(raw.at)||raw.at<0||raw.at>8640000000000000||!Array.isArray(raw.points))return null;
 const decoded=decodeMarkResponse({points:raw.points,workedAnswer:clip(raw.summary,900)||'No overall explanation was given.',next:clip(raw.next,400)||'Retry this question later.',mistakeType:raw.mistakeType},raw.max);
 if(!decoded||'error' in decoded)return null;
 const cards=(Array.isArray(raw.cards)?raw.cards:[]).flatMap((card):Flashcard[]=>{
  const front=isRecord(card)?clip(card.front,300):'',back=isRecord(card)?clip(card.back,500):'';
  return front&&back?[{front,back}]:[];
 }).slice(0,3);
 const f=decoded.feedback;
 return {key:clip(raw.key,80),label:clip(raw.label,100),section:clip(raw.section,8),earned:f.earned,max:f.max,
  points:f.points.map(p=>({...p,criterion:p.criterion.slice(0,200),feedback:p.feedback.slice(0,400)})),
  summary:f.workedAnswer,next:f.next,mistakeType:f.mistakeType,topic:clip(raw.topic,100),cards,at:raw.at,
  hash:clip(raw.hash,16),notes:(Array.isArray(raw.notes)?raw.notes:[]).flatMap(n=>clip(n,300)?[clip(n,300)]:[]).slice(0,4)};
}
export function readPaperMarks(snapshot:LegacyStudySnapshot|undefined,paperId:string):Record<string,QuestionResult>{
 const prep=snapshot?.examPrep;
 const paper=isRecord(prep)&&isRecord(prep.markings)&&Object.hasOwn(prep.markings,paperId)?prep.markings[paperId]:null;
 if(!isRecord(paper)||!isRecord(paper.results))return {};
 return Object.fromEntries(Object.entries(paper.results).slice(0,60).flatMap(([key,raw])=>{const result=storedResult(raw);return result&&result.key===key?[[key,result]]:[];}));
}
