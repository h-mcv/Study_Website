import { isRecord,type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import {reviewedCardIndex} from './reviewed-card-index.ts';
import { readStudyDecks,mixedRecallCards } from './backup-decks.ts';
import { buildQuestionIndex,type ReadySavedReview } from './legacy-review-sessions.ts';
import { isWritableQuestion } from './review-checkpoint.ts';
import { canStoreStudyCard,studyQuestion,type StoredQuestion } from './stored-study-question.ts';

import { reviewRecording } from './music-review-source.ts';
import {chooseQuestionIntent,chooseQuestionTarget,type IntentSource} from '../learning/question-intent.ts';
import {sourceIntentEvidence} from '../learning/source-intent-evidence.ts';
import { readObjectiveEvidence,recentQuestionNeed } from '../learning/evidence-projection.ts';
import { interleaveComparable } from '../learning/session-sequence.ts';
import {readReviewSummary} from './review-summary.ts';
import {isUnseenQuestion} from '../learning/guided-admission.ts';

export const bankModes=['mixed','definitions','diagrams','structured','mcq','short'] as const;
export type BankMode=typeof bankModes[number];
export type AdaptiveScopeKind='deck'|'subject'|'all';
export const bankModeLabels:Readonly<Record<BankMode,string>>={mixed:'Mixed questions',definitions:'Definitions focus',diagrams:'Diagram focus',structured:'Lists and timelines',mcq:'Multiple choice',short:'Written and structured answers'};
/** One shared predicate for generation, saved-bank selection and continuous refill.
 * Match the reachable legacy modes; absent type is a historical short answer. */
export function bankModeAllows(mode:BankMode,type:unknown):boolean{
 const t=type==null?'short':type;
 if(mode==='mixed')return true;
 if(mode==='mcq')return t==='mcq';
 if(mode==='definitions')return t==='definition';
 if(mode==='diagrams')return ['diagram_identify','diagram_describe','diagram_label','diagram_complete','diagram_draw'].includes(String(t));
 if(mode==='structured')return t==='list'||t==='timeline';
 return ['short','definition','list','timeline','diagram_identify','diagram_describe','diagram_label'].includes(String(t));
}
export type BankScope={deckIds:readonly string[];mode:BankMode};
type BankRow={question:StoredQuestion;priority:number;due:number;modelPriority:number|null;intentFit?:number;observedNeed?:number};
const order=(a:BankRow,b:BankRow)=>b.priority-a.priority||a.due-b.due||a.question.id.localeCompare(b.question.id);
/** Only compare model scores in a complete comparable legacy priority tier.
 * Preserve eligibility, due/weak tiers, and subject/deck rotation.
 */
function orderWithinDeck(rows:BankRow[],guided=false,history:readonly StoredQuestion[]=[]){
 const sorted=rows.sort(order),output:BankRow[]=[];
 for(let start=0;start<sorted.length;){
  let end=start+1;
  while(end<sorted.length&&sorted[end]!.priority===sorted[start]!.priority)end++;
  const tier=sorted.slice(start,end);
  if(guided)tier.sort((a,b)=>(b.intentFit??0)-(a.intentFit??0)||(b.observedNeed??0)-(a.observedNeed??0)||order(a,b));
  else if(tier.every(row=>row.modelPriority!==null))tier.sort((a,b)=>b.modelPriority!-a.modelPriority!||order(a,b));
  if(guided){
   // A variation safeguard must not displace a better-fitting pedagogical
   // intent or a higher due/weak priority tier.
   for(let i=0;i<tier.length;){
    let j=i+1;while(j<tier.length&&(tier[j]!.intentFit??0)===(tier[i]!.intentFit??0))j++;
    const prior=[...history,...output.slice(-2).map(row=>row.question)].slice(-2);
    output.push(...interleaveComparable(tier.slice(i,j),row=>row.question,prior));i=j;
   }
  }else output.push(...interleaveComparable(tier,row=>row.question));
  start=end;
 }
 return output;
}
const validTime=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;
export function bankMode(value:unknown):value is BankMode{return typeof value==='string'&&bankModes.some(mode=>mode===value);}
export function bankSelection(snapshot:LegacyStudySnapshot,scope:BankScope,now:number,limit=12,excluded:readonly string[]=[],only?:ReadonlySet<string>,guided=false){
 if(!validTime(now)||!bankMode(scope.mode)||!Array.isArray(scope.deckIds)||!scope.deckIds.length||!Number.isSafeInteger(limit)||limit<1||limit>80)return [];
 const library=readStudyDecks(snapshot);
 if(library.status!=='ready')return [];
 const allowed=new Set(scope.deckIds),ignore=new Set(excluded),decks=new Map(library.decks.map(deck=>[deck.id,deck]));
 if(allowed.size!==scope.deckIds.length||[...allowed].some(id=>!decks.has(id)))return [];
 const index=buildQuestionIndex(snapshot),{questions}=index;
 const learning=snapshot.flashcardLearning;
 const hasNativeEvidence=isRecord(learning)&&Array.isArray(learning.reviewHistory)&&learning.reviewHistory.some(row=>isRecord(row)&&isRecord(row.learningEvidence)&&row.learningEvidence.version===1);
 const projection=hasNativeEvidence?readObjectiveEvidence(snapshot,now,index):null;
 const modelPriorities=new Map(!guided&&projection?.status==='ready'?projection.objectives.map(o=>[o.id,o.provisionalPriority] as const):[]);
 const observedNeeds=guided?recentQuestionNeed(projection,now):null;
 const sourceEvidence=guided&&projection?.status==='ready'?sourceIntentEvidence(snapshot,scope.deckIds,now,index,projection):null;
 const summary=guided?readReviewSummary(snapshot,now,{snapshot,asOf:now,library,index,evidence:projection}):null;
 const rawCards=reviewedCardIndex(snapshot),decodedCards=new Map(library.decks.flatMap(d=>d.cards.map(c=>[JSON.stringify([d.id,c.id]),c] as const)));
 const allowNew=summary?.status==='ready'&&(summary.admission?.remaining??0)>0;
 const groups=new Map<string,Map<string,BankRow[]>>();
 for(const question of questions.values()){
  if(!question||ignore.has(question.id)||only&&!only.has(question.id)||!isWritableQuestion(question))continue;
  if(!bankModeAllows(scope.mode,question.type))continue;
  if(!Array.isArray(question.sourceRefs)||!question.sourceRefs.length||question.sourceRefs.some(ref=>!isRecord(ref)||typeof ref.deckId!=='string'||!allowed.has(ref.deckId)))continue;
  if(question.dueAt!=null&&!validTime(question.dueAt)||validTime(question.dueAt)&&question.dueAt>now)continue;
  if(question.lastReviewed!=null&&!validTime(question.lastReviewed))continue;
  if(guided&&!validTime(question.dueAt)&&(!allowNew||!isUnseenQuestion(question)))continue;
  const model=studyQuestion(question,snapshot,rawCards,decodedCards);
  if(!model||reviewRecording(question,library.decks,decodedCards).kind==='unavailable')continue;
  const source=question.sourceRefs[0];
  const deck=decks.get(source.deckId);
  if(!deck)continue;
  const subject=deck.subjectId??deck.id,group=groups.get(subject)??new Map<string,BankRow[]>();
  const list=group.get(deck.id)??[];
  const due=validTime(question.dueAt)?question.dueAt:now;
  const priority=(validTime(question.dueAt)?2:0)+(question.struggling===true?1:0);
  let intentFit:number|undefined;
  if(guided&&scope.mode==='mixed'&&question.sourceRefs.length===1){
   const card=decodedCards.get(JSON.stringify([deck.id,source.cardId])),kind=card?.answer.kind;
   if(card&&kind&&kind!=='fallback'){
    const input:IntentSource={kind,...(card.mathTemplate?{mathTemplate:true}:{}),...(card.workingCriterion?{working:true}:{}),...(card.algebraCriterion?{algebra:true,algebraSolutions:card.algebraCriterion.mode==='solutions'||card.algebraCriterion.mode==='real-solutions',algebraRequiredForm:card.algebraCriterion.mode==='expanded'||card.algebraCriterion.mode==='factorised'}:{}),...(card.numericCriterion?{numeric:true}:{}),...(card.answer.kind==='graph'&&isRecord(card.answer.board)&&Array.isArray(card.answer.board.shapes)?{labelCount:card.answer.board.shapes.filter(s=>isRecord(s)&&typeof s.text==='string'&&s.text.trim()).length,removable:card.answer.board.shapes.length>1&&card.answer.board.shapes.some(s=>isRecord(s)&&s.t!=='text'&&s.t!=='image'),canDraw:true}:{}),...(card.answer.kind==='music'?{extract:card.answer.extract}:{}),...(card.answer.kind==='timeline'?{sequenceLength:new Set(card.answer.events.map(e=>e.label)).size}:{})};
    const evidence=sourceEvidence?.get(JSON.stringify([deck.id,card.id])),observations=evidence?.observations??[];
    const goal=chooseQuestionIntent({...input,numericRepair:evidence?.numericRepair,algebraRepair:evidence?.algebraRepair,workingRepair:evidence?.workingRepair},observations,!!evidence?.repairPoints.length),target=chooseQuestionTarget(goal,observations);
    intentFit=target.type===(question.type??'short')&&target.dimension===(question.dimension??'recall')?2:goal.types.some(t=>t===(question.type??'short'))&&goal.dimensions.some(d=>d===(question.dimension??'recall'))?1:0;
   }
  }
  const observedNeed=observedNeeds?.get(question.id);
  list.push({question,priority,due,modelPriority:modelPriorities.get(question.id)??null,...(intentFit===undefined?{}:{intentFit}),...(observedNeed===undefined?{}:{observedNeed})});group.set(deck.id,list);groups.set(subject,group);
 }
 const recent=guided?excluded.slice(-2).flatMap(id=>{const q=questions.get(id);return q?[q]:[];}):[];
 const subjects=[...groups.values()].map(group=>({decks:[...group.values()].map(rows=>orderWithinDeck(rows,guided,recent)).sort((a,b)=>order(a[0]!,b[0]!)),cursor:0}));
 subjects.sort((a,b)=>order(a.decks[0]![0]!,b.decks[0]![0]!));
 const output:StoredQuestion[]=[];
 while(output.length<limit){
  let added=false;
  for(const subject of subjects){
   for(let i=0;i<subject.decks.length;i++){
    const rows=subject.decks[subject.cursor++%subject.decks.length]!;
    const item=rows.shift();
    if(item){output.push(item.question);added=true;break;}
   }
   if(output.length>=limit)break;
  }
  if(!added)break;
 }
 return output;
}

/** A guided feed chooses one question per saved response, so new-content
 * admission is reevaluated against the latest verified account snapshot. */
export function guidedBankSelection(snapshot:LegacyStudySnapshot,scope:BankScope,now:number,excluded:readonly string[]=[]){
 return bankSelection(snapshot,scope,now,1,excluded,undefined,true);
}
export function guidedGenerationAllowed(snapshot:LegacyStudySnapshot,now:number){
 const summary=readReviewSummary(snapshot,now);
 return summary.status==='ready'&&(summary.admission?.remaining??0)>0;
}

export function isAdaptiveReview(row:Readonly<Record<string,unknown>>,queue:ReadySavedReview['queue']){
 if(typeof row.nativeBankFeed==='boolean')return row.nativeBankFeed;
 // Older React rounds used the same mode and scope fields as original adaptive
 // sessions. Their saved prompts are marked as local card recall.
 return bankMode(row.typeMode)&&Array.isArray(row.scopeDeckIds)&&queue.some(question=>question.stagedCardRecall!==true);
}
export function isAiAdaptiveReview(row:Readonly<Record<string,unknown>>,queue:ReadySavedReview['queue']){
 return isAdaptiveReview(row,queue)&&(row.nativeBankFeed!==true||row.nativeAiFeed===true);
}

export function adaptiveRefillScope(snapshot:LegacyStudySnapshot,entry:ReadySavedReview,now:number):BankScope|null{
 if(!isAiAdaptiveReview(entry.raw,entry.queue)||entry.raw.currentResult==null||entry.index+1<entry.queue.length||entry.retryQueue.length||!bankMode(entry.raw.typeMode)||!Array.isArray(entry.raw.scopeDeckIds))return null;
 const scope={deckIds:entry.raw.scopeDeckIds as string[],mode:entry.raw.typeMode};
 const excluded=entry.queue.map(question=>question.id);
 if(entry.raw.nativeGuidedFeed===true)return guidedBankSelection(snapshot,scope,now,excluded).length||!guidedGenerationAllowed(snapshot,now)?null:scope;
 return bankSelection(snapshot,scope,now,12,excluded).length?null:scope;
}

/** Re-evaluate the unplayed part of a native AI feed after a saved result.
 * Preserve the answered prefix, every queued question, and the saved cursor.
 * If eligibility changed, retain the original tail rather than silently dropping
 * work or altering recovery behaviour. Fixed and corrective sessions stay fixed. */
export function replanAdaptiveTail(snapshot:LegacyStudySnapshot,entry:ReadySavedReview,now:number):string[]|null{
 if(entry.raw.nativeBankFeed!==true||entry.raw.nativeAiFeed!==true||entry.raw.stage!=='first-pass'||entry.raw.currentResult==null||entry.retryQueue.length||!bankMode(entry.raw.typeMode)||!Array.isArray(entry.raw.scopeDeckIds))return null;
 const prefix=entry.queue.slice(0,entry.index+1),tail=entry.queue.slice(entry.index+1);
 if(tail.length<2||tail.length>80||new Set(entry.queue.map(q=>q.id)).size!==entry.queue.length)return null;
 const ranked=bankSelection(snapshot,{deckIds:entry.raw.scopeDeckIds as string[],mode:entry.raw.typeMode},now,tail.length,[],new Set(tail.map(q=>q.id)));
 if(ranked.length!==tail.length)return null;
 // Keep the original subject/deck rotation across the answered boundary.
 // Re-rank only the slots belonging to each source deck; otherwise restarting
 // round-robin after every answer can repeatedly favour the first subject.
 const owner=(q:StoredQuestion)=>Array.isArray(q.sourceRefs)&&isRecord(q.sourceRefs[0])&&typeof q.sourceRefs[0].deckId==='string'?q.sourceRefs[0].deckId:null;
 const byOwner=new Map<string,StoredQuestion[]>();
 for(const q of ranked){const id=owner(q);if(!id)return null;const rows=byOwner.get(id)??[];rows.push(q);byOwner.set(id,rows);}
 const next:string[]=[];
 for(const q of tail){const id=owner(q);const candidate=id?byOwner.get(id)?.shift():undefined;if(!candidate)return null;next.push(candidate.id);}
 return [...prefix.map(q=>q.id),...next];
}

/** Cards without a stored question are eligible for local recall. Existing future
 * questions remain covered, so the local feed never bypasses their schedule.
 * Ambiguous legacy bank records are not overwritten or guessed. */
export function unseenRecallCards(snapshot:LegacyStudySnapshot,deckIds:readonly string[],limit=12){
 const library=readStudyDecks(snapshot),raw=snapshot.flashcardDecks;
 if(library.status!=='ready'||!Array.isArray(raw)||!Number.isSafeInteger(limit)||limit<1||limit>80||!deckIds.length||new Set(deckIds).size!==deckIds.length)return [];
 const ids=new Set(deckIds),covered=new Set<string>(),blocked=new Set<string>();
 if(deckIds.some(id=>!library.decks.some(deck=>deck.id===id)))return [];
 for(const row of raw){
  if(!isRecord(row)||typeof row.id!=='string')continue;
  if(!Object.hasOwn(row,'aiQuiz'))continue;
  if(!isRecord(row.aiQuiz)||!Array.isArray(row.aiQuiz.questions)){blocked.add(row.id);continue;}
  for(const question of row.aiQuiz.questions){
   if(!isRecord(question)||!Array.isArray(question.sourceRefs)||!question.sourceRefs.length){blocked.add(row.id);continue;}
   for(const source of question.sourceRefs){
    if(!isRecord(source)||typeof source.deckId!=='string'||typeof source.cardId!=='string'){blocked.add(row.id);continue;}
    covered.add(JSON.stringify([source.deckId,source.cardId]));
   }
  }
 }
 return mixedRecallCards(library.decks.filter(deck=>ids.has(deck.id)&&!blocked.has(deck.id)).map(deck=>({...deck,cards:deck.cards.filter(card=>!covered.has(JSON.stringify([deck.id,card.id])))})),canStoreStudyCard,limit);
}
