import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {DAY} from './engine.ts';
import {FSRS_VERSION,fsrsReview,fsrsProposedDue,scoreToFsrsRating,type FsrsMemory,type FsrsRating} from './fsrs-memory.ts';
import {questionVersion,sourceRefsKey,type MarkingOrigin} from './evidence-contract.ts';
import {curriculumCardSignature} from '../classes/course-progress.ts';
import {exactQuestionAnswers,exactRecallScore} from '../flashcards/exact-recall.ts';
import {readStudyDecks} from '../flashcards/backup-decks.ts';

export type PilotFormat='list'|'timeline'|'typed';
export type RecallPilot={version:1;enabled:boolean;epoch:string;timelineEnabled?:boolean;timelineEpoch?:string;typedEnabled?:boolean;typedEpoch?:string};
export type PilotState={version:1;epoch:string;questionVersion:string;sourceVersion:string;memory:FsrsMemory;previousDue:number|null;dueAt:number;lastObservedAt?:number};
export type PilotAttempt={marking:MarkingOrigin;firstAttempt:boolean;score:number;now:number;answerKind:string;selfScored:boolean;answerText?:string;answerOrder?:readonly string[]};
const time=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const epoch=(x:unknown):x is string=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x);
export function readRecallPilot(settings:unknown):RecallPilot|null{
 if(!isRecord(settings))return null;
 const raw=settings.recallPilotV1;
 if(raw===undefined)return null;
 if(!isRecord(raw)||raw.version!==1||typeof raw.enabled!=='boolean'||!epoch(raw.epoch))return null;
 return {version:1,enabled:raw.enabled,epoch:raw.epoch,...(typeof raw.timelineEnabled==='boolean'&&epoch(raw.timelineEpoch)?{timelineEnabled:raw.timelineEnabled,timelineEpoch:raw.timelineEpoch}:{}),...(typeof raw.typedEnabled==='boolean'&&epoch(raw.typedEpoch)?{typedEnabled:raw.typedEnabled,typedEpoch:raw.typedEpoch}:{})};
}
export function changeRecallPilot(snapshot:LegacyStudySnapshot,enabled:boolean,format:PilotFormat='list'):{snapshot:LegacyStudySnapshot}|{error:string}{
 if(typeof enabled!=='boolean'||(format!=='list'&&format!=='timeline'&&format!=='typed'))return {error:'Choose a valid scheduling preference.'};
 const prior=readRecallPilot(snapshot.settings);
 if(format==='list'&&prior?.enabled===enabled||format==='timeline'&&prior?.timelineEnabled===enabled||format==='typed'&&prior?.typedEnabled===enabled)return {snapshot};
 const base=prior??{version:1 as const,enabled:false,epoch:crypto.randomUUID()};
 const next=format==='list'?{...base,enabled,epoch:crypto.randomUUID()}:format==='timeline'?{...base,timelineEnabled:enabled,timelineEpoch:crypto.randomUUID()}:{...base,typedEnabled:enabled,typedEpoch:crypto.randomUUID()};
 return {snapshot:{...snapshot,settings:{...snapshot.settings,recallPilotV1:next}}};
}
function sourceVersion(snapshot:LegacyStudySnapshot,q:Record<string,unknown>,library=readStudyDecks(snapshot)){
 if(!sourceRefsKey(q.sourceRefs)||!Array.isArray(q.sourceRefs)||q.sourceRefs.length!==1||!Array.isArray(snapshot.flashcardDecks))return null;
 const ref=q.sourceRefs[0];
 if(!isRecord(ref))return null;
 const decks=snapshot.flashcardDecks.filter(d=>isRecord(d)&&d.id===ref.deckId);
 const deck=decks[0];
 if(decks.length!==1||!isRecord(deck)||deck._flashcardCardsMissing||!Array.isArray(deck.cards))return null;
 const cards=deck.cards.filter(c=>isRecord(c)&&c.id===ref.cardId),card=cards[0];
 if(cards.length!==1||!isRecord(card))return null;
 const source=library.status==='ready'?library.decks.find(d=>d.id===ref.deckId)?.cards.find(c=>c.id===ref.cardId):undefined;
 if(!source||source.front!==q.question||!isRecord(q.taskData))return null;
 if(q.type==='list'){
  if(source.answer.kind!=='list'||JSON.stringify(q.taskData.items)!==JSON.stringify(source.answer.items)||q.taskData.ordered!==source.answer.ordered||q.answer!==source.answer.items.join('\n'))return null;
 }else if(q.type==='timeline'){
  if(source.answer.kind!=='timeline')return null;
  const labels=source.answer.events.map(event=>event.label);
  if(new Set(labels).size!==labels.length||q.taskData.ordered!==true||JSON.stringify(q.taskData.timelineItems)!==JSON.stringify(labels)||q.answer!==JSON.stringify(labels))return null;
 }else if(q.type==='definition'){
  if(source.answer.kind!=='term'||!exactQuestionAnswers(q,snapshot))return null;
 }else return null;
 return JSON.stringify([ref.deckId,ref.cardId,curriculumCardSignature(deck,card)]);
}
function readMemory(raw:unknown):FsrsMemory|null{
 if(!isRecord(raw)||raw.version!==FSRS_VERSION||typeof raw.stability!=='number'||!(raw.stability>=.001&&raw.stability<=36500)||typeof raw.difficulty!=='number'||!(raw.difficulty>=1&&raw.difficulty<=10)||!time(raw.lastReviewAt)||typeof raw.reviews!=='number'||!Number.isSafeInteger(raw.reviews)||raw.reviews<1||raw.reviews>100000||![1,2,3,4].includes(raw.lastRating as number))return null;
 return {version:FSRS_VERSION,stability:raw.stability,difficulty:raw.difficulty,lastReviewAt:raw.lastReviewAt,reviews:raw.reviews,lastRating:raw.lastRating as FsrsRating};
}
/** The existing UI may accept fuzzy text matches, but only a score also
 * supported by strict, case/sign/accent-preserving matching may update FSRS.
 * Whitespace and canonically equivalent Unicode are immaterial. */
export function strictListScore(items:readonly string[],response:string,ordered:boolean){
 if(!items.length||typeof response!=='string'||response.length>3000)return null;
 const normalize=(s:string)=>s.normalize('NFC').trim().replace(/\s+/gu,' ');
 const expected=items.map(normalize),answers=response.split('\n').slice(0,items.length).map(normalize);
 if(expected.some(s=>!s))return null;
 const used=new Set<number>();let correct=0;
 for(const [i,item] of expected.entries()){
  const index=ordered?i:answers.findIndex((value,j)=>!used.has(j)&&value===item);
  if(index>=0&&answers[index]===item){correct++;used.add(index);}
 }
 return correct/items.length;
}
/** Source/format eligibility is shared by independent reviews and retries. */
function pilotIdentity(snapshot:LegacyStudySnapshot,question:Record<string,unknown>,attempt:PilotAttempt){
 const config=readRecallPilot(snapshot.settings),format=question.type;
 const activeEpoch=format==='list'&&config?.enabled?config.epoch:format==='timeline'&&config?.timelineEnabled?config.timelineEpoch:format==='definition'&&config?.typedEnabled?config.typedEpoch:null;
 if(!activeEpoch||attempt.marking!=='matching'||attempt.selfScored||question.dimension!=='recall'||question.stagedCardRecall!==true||!time(attempt.now)||!Number.isFinite(attempt.score)||attempt.score<0||attempt.score>1||!isRecord(question.taskData))return null;
 if((format==='list'||format==='definition')&&attempt.answerKind!=='text'||format==='timeline'&&attempt.answerKind!=='timeline')return null;
 if(format==='definition'){
  const answers=exactQuestionAnswers(question,snapshot),verified=answers&&typeof attempt.answerText==='string'?exactRecallScore(answers,attempt.answerText):null;
  if(verified===null||verified!==attempt.score)return null;
  const qv=questionVersion(question),sv=sourceVersion(snapshot,question);
  return qv&&sv?{epoch:activeEpoch,questionVersion:qv,sourceVersion:sv}:null;
 }
 const items=format==='list'?question.taskData.items:question.taskData.timelineItems;
 if(!Array.isArray(items)||items.length<2||items.length>50||!items.every(x=>typeof x==='string'&&x.trim()))return null;
 let verified:number|null=null;
 if(format==='list'&&typeof attempt.answerText==='string')verified=strictListScore(items,attempt.answerText,question.taskData.ordered===true);
 if(format==='timeline'&&Array.isArray(attempt.answerOrder)&&attempt.answerOrder.length===items.length&&new Set(items).size===items.length&&new Set(attempt.answerOrder).size===items.length&&attempt.answerOrder.every(item=>items.includes(item)))verified=items.filter((item,index)=>attempt.answerOrder![index]===item).length/items.length;
 if(verified===null||Math.abs(verified-attempt.score)>1e-8)return null;
 const qv=questionVersion(question),sv=sourceVersion(snapshot,question);
 return qv&&sv?{epoch:activeEpoch,questionVersion:qv,sourceVersion:sv}:null;
}
function matchingMemory(question:Record<string,unknown>,identity:NonNullable<ReturnType<typeof pilotIdentity>>){
 const raw=question.learningRecallPilot;
 if(!isRecord(raw)||raw.version!==1||raw.epoch!==identity.epoch||raw.questionVersion!==identity.questionVersion||raw.sourceVersion!==identity.sourceVersion||!time(raw.dueAt)||raw.dueAt!==question.dueAt)return null;
 const memory=readMemory(raw.memory);
 if(!memory)return null;
 const observed=raw.lastObservedAt??memory.lastReviewAt;
 if(!time(observed)||observed<memory.lastReviewAt||observed!==question.lastReviewed)return null;
 return {memory,observed};
}
/** Forward-only format-specific pilots. List recall and cued timeline
 * ordering have separate opt-ins and epochs; neither implies transfer or
 * general mastery. Nothing migrates a saved due date before a response. */
export function recallPilotTransition(snapshot:LegacyStudySnapshot,question:Record<string,unknown>,attempt:PilotAttempt):PilotState|null{
 if(!attempt.firstAttempt||time(question.lastReviewed)&&attempt.now-question.lastReviewed<DAY)return null;
 const identity=pilotIdentity(snapshot,question,attempt);
 if(!identity)return null;
 const prior=matchingMemory(question,identity);
 const previous=prior&&attempt.now-prior.memory.lastReviewAt>=DAY?prior.memory:null;
 try{
  const memory=fsrsReview(previous,scoreToFsrsRating(attempt.score),attempt.now),dueAt=fsrsProposedDue(memory);
  return {version:1,...identity,memory,previousDue:time(question.dueAt)?question.dueAt:null,dueAt};
 }catch{return null;}
}
/** A known deterministic retry can use the existing short-term scheduling
 * rule without erasing the last independent FSRS observation. Record the
 * actual legacy due date and last observation separately. No FSRS rating
 * is inferred from this retry. Unsupported or stale sources fail closed. */
export function retainRecallPilotOnRetry(snapshot:LegacyStudySnapshot,question:Record<string,unknown>,attempt:PilotAttempt,legacyDue:unknown):PilotState|null{
 if(!time(legacyDue)||!time(question.lastReviewed)||attempt.now<=question.lastReviewed||attempt.firstAttempt&&attempt.now-question.lastReviewed>=DAY)return null;
 const identity=pilotIdentity(snapshot,question,attempt);
 if(!identity)return null;
 const prior=matchingMemory(question,identity);
 if(!prior)return null;
 return {version:1,...identity,memory:prior.memory,previousDue:time(question.dueAt)?question.dueAt:null,dueAt:legacyDue,lastObservedAt:attempt.now};
}

/** Inspect already persisted state without manufacturing an attempt or
 * changing due dates. The source and current consent epoch must still match. */
export function inspectRecallPilotState(snapshot:LegacyStudySnapshot,question:Record<string,unknown>,now:number,library=readStudyDecks(snapshot)){
 const config=readRecallPilot(snapshot.settings),format=question.type;
 const activeEpoch=format==='list'&&config?.enabled?config.epoch:format==='timeline'&&config?.timelineEnabled?config.timelineEpoch:format==='definition'&&config?.typedEnabled?config.typedEpoch:null;
 if(!activeEpoch||question.dimension!=='recall'||question.stagedCardRecall!==true||!time(now)||!time(question.dueAt)||!isRecord(question.taskData))return null;
 if(format==='definition'){if(!exactQuestionAnswers(question,snapshot))return null;}else{
  const items=format==='list'?question.taskData.items:question.taskData.timelineItems;
  if(!Array.isArray(items)||items.length<2||items.length>50||!items.every(x=>typeof x==='string'&&x.trim()))return null;
 }
 const qv=questionVersion(question),sv=sourceVersion(snapshot,question,library);
 if(!qv||!sv)return null;
 const prior=matchingMemory(question,{epoch:activeEpoch,questionVersion:qv,sourceVersion:sv});
 if(!prior||prior.observed>now)return null;
 return {format:format==='definition'?'typed' as const:format as PilotFormat,dueAt:question.dueAt,reviews:prior.memory.reviews,lastModelledAt:prior.memory.lastReviewAt,lastObservedAt:prior.observed,usesRetryDate:prior.observed!==prior.memory.lastReviewAt};
}
