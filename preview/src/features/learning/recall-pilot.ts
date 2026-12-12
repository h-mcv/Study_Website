import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {DAY} from './engine.ts';
import {FSRS_VERSION,fsrsReview,fsrsProposedDue,scoreToFsrsRating,type FsrsMemory,type FsrsRating} from './fsrs-memory.ts';
import {questionVersion,sourceRefsKey,type MarkingOrigin} from './evidence-contract.ts';
import {curriculumCardSignature} from '../classes/course-progress.ts';
import {readStudyDecks} from '../flashcards/backup-decks.ts';

export type PilotFormat='list'|'timeline';
export type RecallPilot={version:1;enabled:boolean;epoch:string;timelineEnabled?:boolean;timelineEpoch?:string};
export type PilotState={version:1;epoch:string;questionVersion:string;sourceVersion:string;memory:FsrsMemory;previousDue:number|null;dueAt:number};
const time=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const epoch=(x:unknown):x is string=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x);
export function readRecallPilot(settings:unknown):RecallPilot|null{
 if(!isRecord(settings))return null;
 const raw=settings.recallPilotV1;
 if(raw===undefined)return null;
 if(!isRecord(raw)||raw.version!==1||typeof raw.enabled!=='boolean'||!epoch(raw.epoch))return null;
 return {version:1,enabled:raw.enabled,epoch:raw.epoch,...(typeof raw.timelineEnabled==='boolean'&&epoch(raw.timelineEpoch)?{timelineEnabled:raw.timelineEnabled,timelineEpoch:raw.timelineEpoch}:{})};
}
export function changeRecallPilot(snapshot:LegacyStudySnapshot,enabled:boolean,format:PilotFormat='list'):{snapshot:LegacyStudySnapshot}|{error:string}{
 if(typeof enabled!=='boolean'||(format!=='list'&&format!=='timeline'))return {error:'Choose a valid scheduling preference.'};
 const prior=readRecallPilot(snapshot.settings);
 if(format==='list'&&prior?.enabled===enabled||format==='timeline'&&prior?.timelineEnabled===enabled)return {snapshot};
 const base=prior??{version:1 as const,enabled:false,epoch:crypto.randomUUID()};
 const next=format==='list'?{...base,enabled,epoch:crypto.randomUUID()}:{...base,timelineEnabled:enabled,timelineEpoch:crypto.randomUUID()};
 return {snapshot:{...snapshot,settings:{...snapshot.settings,recallPilotV1:next}}};
}
function sourceVersion(snapshot:LegacyStudySnapshot,q:Record<string,unknown>){
 if(!sourceRefsKey(q.sourceRefs)||!Array.isArray(q.sourceRefs)||q.sourceRefs.length!==1||!Array.isArray(snapshot.flashcardDecks))return null;
 const ref=q.sourceRefs[0];
 if(!isRecord(ref))return null;
 const decks=snapshot.flashcardDecks.filter(d=>isRecord(d)&&d.id===ref.deckId);
 const deck=decks[0];
 if(decks.length!==1||!isRecord(deck)||deck._flashcardCardsMissing||!Array.isArray(deck.cards))return null;
 const cards=deck.cards.filter(c=>isRecord(c)&&c.id===ref.cardId),card=cards[0];
 if(cards.length!==1||!isRecord(card))return null;
 const library=readStudyDecks(snapshot);
 const source=library.status==='ready'?library.decks.find(d=>d.id===ref.deckId)?.cards.find(c=>c.id===ref.cardId):undefined;
 if(!source||source.front!==q.question||!isRecord(q.taskData))return null;
 if(q.type==='list'){
  if(source.answer.kind!=='list'||JSON.stringify(q.taskData.items)!==JSON.stringify(source.answer.items)||q.taskData.ordered!==source.answer.ordered||q.answer!==source.answer.items.join('\n'))return null;
 }else if(q.type==='timeline'){
  if(source.answer.kind!=='timeline')return null;
  const labels=source.answer.events.map(event=>event.label);
  if(new Set(labels).size!==labels.length||q.taskData.ordered!==true||JSON.stringify(q.taskData.timelineItems)!==JSON.stringify(labels)||q.answer!==JSON.stringify(labels))return null;
 }else return null;
 return JSON.stringify([ref.deckId,ref.cardId,curriculumCardSignature(deck,card)]);
}
function readMemory(raw:unknown):FsrsMemory|null{
 if(!isRecord(raw)||raw.version!==FSRS_VERSION||typeof raw.stability!=='number'||!(raw.stability>=.001&&raw.stability<=36500)||typeof raw.difficulty!=='number'||!(raw.difficulty>=1&&raw.difficulty<=10)||!time(raw.lastReviewAt)||typeof raw.reviews!=='number'||!Number.isSafeInteger(raw.reviews)||raw.reviews<1||raw.reviews>100000||![1,2,3,4].includes(raw.lastRating as number))return null;
 return {version:FSRS_VERSION,stability:raw.stability,difficulty:raw.difficulty,lastReviewAt:raw.lastReviewAt,reviews:raw.reviews,lastRating:raw.lastRating as FsrsRating};
}
/** Forward-only format-specific pilots. List recall and cued timeline
 * ordering have separate opt-ins and epochs; neither implies transfer or
 * general mastery. Nothing migrates a saved due date before a response. */
export function recallPilotTransition(snapshot:LegacyStudySnapshot,question:Record<string,unknown>,attempt:{marking:MarkingOrigin;firstAttempt:boolean;score:number;now:number;answerKind:string;selfScored:boolean}):PilotState|null{
 const config=readRecallPilot(snapshot.settings);
 const format=question.type;
 const activeEpoch=format==='list'&&config?.enabled?config.epoch:format==='timeline'&&config?.timelineEnabled?config.timelineEpoch:null;
 if(!activeEpoch||attempt.marking!=='matching'||!attempt.firstAttempt||attempt.selfScored||question.dimension!=='recall'||question.stagedCardRecall!==true||!time(attempt.now)||!Number.isFinite(attempt.score)||attempt.score<0||attempt.score>1||!isRecord(question.taskData))return null;
 if(format==='list'&&attempt.answerKind!=='text'||format==='timeline'&&attempt.answerKind!=='timeline')return null;
 const items=format==='list'?question.taskData.items:question.taskData.timelineItems;
 if(!Array.isArray(items)||items.length<2||items.length>50||!items.every(x=>typeof x==='string'&&x.trim()))return null;
 if(format==='timeline'&&(new Set(items).size!==items.length||Math.abs(attempt.score*items.length-Math.round(attempt.score*items.length))>1e-8))return null;
 const qv=questionVersion(question),sv=sourceVersion(snapshot,question);
 if(!qv||!sv)return null;
 // A session change alone is not independent spaced retrieval.
 if(time(question.lastReviewed)&&attempt.now-question.lastReviewed<DAY)return null;
 const raw=question.learningRecallPilot;
 let previous:FsrsMemory|null=null;
 if(isRecord(raw)&&raw.version===1&&raw.epoch===activeEpoch&&raw.questionVersion===qv&&raw.sourceVersion===sv&&raw.dueAt===question.dueAt){
  const m=readMemory(raw.memory);
  if(m&&m.lastReviewAt===question.lastReviewed&&attempt.now-m.lastReviewAt>=DAY)previous=m;
 }
 try{
  const memory=fsrsReview(previous,scoreToFsrsRating(attempt.score),attempt.now),dueAt=fsrsProposedDue(memory);
  return {version:1,epoch:activeEpoch,questionVersion:qv,sourceVersion:sv,memory,previousDue:time(question.dueAt)?question.dueAt:null,dueAt};
 }catch{return null;}
}
