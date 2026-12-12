import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {buildQuestionIndex} from '../flashcards/legacy-review-sessions.ts';
import {workingQuestionCriterion,type WorkingCriterion} from '../flashcards/working-recall.ts';
import {questionVersion,readReviewEvidence,sourceRefsKey} from './evidence-contract.ts';
import {DAY} from './engine.ts';
/** The first unmatched checkpoint is an observed result, not a diagnosis
 * of the calculation that caused it. No credit for unverified legacy rows. */
export function readWorkingRepairs(snapshot:LegacyStudySnapshot,scope:readonly string[],now:number,index=buildQuestionIndex(snapshot)){
 const result=new Map<string,string>(),learning=snapshot.flashcardLearning;
 if(!Number.isSafeInteger(now)||now<0||!isRecord(learning)||!Array.isArray(learning.reviewHistory)||learning.reviewHistory.length>20000)return result;
 const allowed=new Set(scope),rows=learning.reviewHistory.filter(isRecord),counts=new Map<string,number>(),sources=new Map<string,{key:string;version:string;refs:string;criterion:WorkingCriterion}|null>();
 for(const row of rows)if(typeof row.id==='string')counts.set(row.id,(counts.get(row.id)??0)+1);
 function resolve(id:string){
  if(sources.has(id))return sources.get(id);
  const q=index.questions.get(id),criterion=q?workingQuestionCriterion(q,snapshot):null;
  let source:{key:string;version:string;refs:string;criterion:WorkingCriterion}|null=null;
  if(q&&criterion&&Array.isArray(q.sourceRefs)&&q.sourceRefs.length===1){
   const ref=q.sourceRefs[0],version=questionVersion(q),refs=sourceRefsKey(q.sourceRefs);
   if(isRecord(ref)&&typeof ref.deckId==='string'&&typeof ref.cardId==='string'&&allowed.has(ref.deckId)&&version&&refs)source={key:JSON.stringify([ref.deckId,ref.cardId]),version,refs,criterion};
  }
  sources.set(id,source);return source;
 }
 const groups=new Map<string,{at:number;session:string;id:string;first:string|null}[]>();
 for(const row of rows){
  if(typeof row.id!=='string'||counts.get(row.id)!==1||typeof row.questionId!=='string'||typeof row.at!=='number'||!Number.isSafeInteger(row.at)||row.at<0||row.at>now||now-row.at>30*DAY||row.type!=='short'||row.dimension!=='application')continue;
  const evidence=readReviewEvidence(row.learningEvidence),v=row.learningWorkingResultV1;
  if(!evidence||evidence.marking!=='matching'||!evidence.firstAttempt||!isRecord(v)||v.version!==1||!Array.isArray(v.results)||!v.results.every(r=>r==='correct'||r==='incorrect'||r==='omitted'))continue;
  const source=resolve(row.questionId);if(!source||evidence.questionVersion!==source.version||sourceRefsKey(row.sourceRefs)!==source.refs||v.results.length!==source.criterion.steps.length)continue;
  const results=v.results;
  const total=source.criterion.steps.reduce((n,s)=>n+s.points,0),earned=source.criterion.steps.reduce((n,s,i)=>n+(results[i]==='correct'?s.points:0),0);
  if(typeof row.score!=='number'||Math.abs(row.score-earned/total)>1e-8||!Number.isFinite(row.score))continue;
  const first=v.results.findIndex(r=>r!=='correct'),list=groups.get(source.key)??[];
  list.push({at:row.at,session:evidence.reviewSessionId,id:row.id,first:first<0?null:source.criterion.steps[first]!.label});groups.set(source.key,list);
 }
 for(const [key,list] of groups){
  const sessions=new Set<string>(),accepted:typeof list=[];
  for(const row of list.sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id))){
   if(sessions.has(row.session))continue;sessions.add(row.session);
   if(accepted.length&&row.at-accepted.at(-1)!.at<DAY)continue;accepted.push(row);
  }
  const recent=accepted.slice(-2);
  if(recent.length===2&&recent[0]!.first&&recent[0]!.first===recent[1]!.first)result.set(key,recent[0]!.first);
 }
 return result;
}
