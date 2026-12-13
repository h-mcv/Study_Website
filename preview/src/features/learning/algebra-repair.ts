import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {buildQuestionIndex} from '../flashcards/legacy-review-sessions.ts';
import {algebraQuestionCriterion,type AlgebraResult} from '../flashcards/algebra-recall.ts';
import {questionVersion,readReviewEvidence,sourceRefsKey} from './evidence-contract.ts';
import {DAY} from './engine.ts';
import {spacedFirstExposures} from './spaced-exposures.ts';
export type AlgebraRepair=Exclude<AlgebraResult,'unsupported'|'correct'>;
/** A repeated result category can guide a repair exercise; it cannot tell
 * whether a student made a slip, misunderstood the concept or guessed.
 * Only current, deterministic, version-matched first attempts count. */
export function readAlgebraRepairs(snapshot:LegacyStudySnapshot,scope:readonly string[],now:number,index=buildQuestionIndex(snapshot)){
 const result=new Map<string,AlgebraRepair>(),learning=snapshot.flashcardLearning;
 if(!Number.isSafeInteger(now)||now<0||!isRecord(learning)||!Array.isArray(learning.reviewHistory)||learning.reviewHistory.length>20000)return result;
 const allowed=new Set(scope),rows=learning.reviewHistory.filter(isRecord),counts=new Map<string,number>(),sources=new Map<string,{key:string;version:string;refs:string;solutions:boolean;requiredForm:boolean}|null>();
 for(const row of rows)if(typeof row.id==='string')counts.set(row.id,(counts.get(row.id)??0)+1);
 function resolve(id:string){
  if(sources.has(id))return sources.get(id);
  const q=index.questions.get(id);let ref=null;
  const criterion=q?algebraQuestionCriterion(q,snapshot):null;
  if(q&&criterion&&Array.isArray(q.sourceRefs)&&q.sourceRefs.length===1){
   const r=q.sourceRefs[0],version=questionVersion(q),refs=sourceRefsKey(q.sourceRefs);
   if(isRecord(r)&&typeof r.deckId==='string'&&typeof r.cardId==='string'&&allowed.has(r.deckId)&&version&&refs)ref={key:JSON.stringify([r.deckId,r.cardId]),version,refs,solutions:criterion.mode==='solutions'||criterion.mode==='real-solutions',requiredForm:criterion.mode==='expanded'||criterion.mode==='factorised'};
  }
  sources.set(id,ref);return ref;
 }
 const groups=new Map<string,{at:number;session:string;id:string;eligible:boolean;result:Exclude<AlgebraResult,'unsupported'>|null}[]>();
 for(const row of rows){
  if(typeof row.id!=='string'||counts.get(row.id)!==1||typeof row.questionId!=='string'||typeof row.at!=='number'||!Number.isSafeInteger(row.at)||row.at<0||row.at>now||now-row.at>30*DAY||row.type!=='short'||row.dimension!=='application'||typeof row.score!=='number'||!Number.isFinite(row.score)||row.score<0||row.score>1)continue;
  const evidence=readReviewEvidence(row.learningEvidence),v=row.learningAlgebraResultV1;
  const source=resolve(row.questionId);
  if(!evidence||!source||evidence.questionVersion!==source.version||sourceRefsKey(row.sourceRefs)!==source.refs)continue;
  const result=isRecord(v)&&v.version===1&&(v.result==='correct'||v.result==='non-equivalent'||v.result==='missing-solutions'||v.result==='extra-solutions'||v.result==='mixed-solutions'||v.result==='wrong-form')&&(v.result==='correct'||(source.solutions?v.result!=='non-equivalent'&&v.result!=='wrong-form':v.result==='non-equivalent'||source.requiredForm&&v.result==='wrong-form'))&&row.score===Number(v.result==='correct')?v.result:null;
  const list=groups.get(source.key)??[];
  list.push({at:row.at,session:evidence.reviewSessionId,id:row.id,eligible:evidence.marking==='matching'&&evidence.firstAttempt&&result!==null,result});
  groups.set(source.key,list);
 }
 for(const [key,list] of groups){
  const accepted=spacedFirstExposures(list);
  const recent=accepted.slice(-2);
  if(recent.length===2&&recent[0]!.result!==null&&recent[0]!.result===recent[1]!.result&&recent[0]!.result!=='correct')result.set(key,recent[0]!.result);
 }
 return result;
}
