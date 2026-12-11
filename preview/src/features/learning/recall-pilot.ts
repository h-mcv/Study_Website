import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {DAY} from './engine.ts';
import {FSRS_VERSION,fsrsReview,fsrsProposedDue,scoreToFsrsRating,type FsrsMemory,type FsrsRating} from './fsrs-memory.ts';
import {questionVersion,sourceRefsKey,type MarkingOrigin} from './evidence-contract.ts';
import {curriculumCardSignature} from '../classes/course-progress.ts';
import {readStudyDecks} from '../flashcards/backup-decks.ts';

export type RecallPilot={version:1;enabled:boolean;epoch:string};
export type PilotState={version:1;epoch:string;questionVersion:string;sourceVersion:string;memory:FsrsMemory;previousDue:number|null;dueAt:number};
const time=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const epoch=(x:unknown):x is string=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x);
export function readRecallPilot(settings:unknown):RecallPilot|null{
 if(!isRecord(settings))return null;
 const raw=settings.recallPilotV1;
 if(raw===undefined)return null;
 if(!isRecord(raw)||raw.version!==1||typeof raw.enabled!=='boolean'||!epoch(raw.epoch))return null;
 return {version:1,enabled:raw.enabled,epoch:raw.epoch};
}
export function changeRecallPilot(snapshot:LegacyStudySnapshot,enabled:boolean):{snapshot:LegacyStudySnapshot}|{error:string}{
 if(typeof enabled!=='boolean')return {error:'Choose a valid scheduling preference.'};
 const prior=readRecallPilot(snapshot.settings);
 if(prior?.enabled===enabled)return {snapshot};
 return {snapshot:{...snapshot,settings:{...snapshot.settings,recallPilotV1:{version:1,enabled,epoch:crypto.randomUUID()}}}};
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
 if(!source||source.answer.kind!=='list'||source.front!==q.question||!isRecord(q.taskData)||JSON.stringify(q.taskData.items)!==JSON.stringify(source.answer.items)||q.taskData.ordered!==source.answer.ordered||q.answer!==source.answer.items.join('\n'))return null;
 return JSON.stringify([ref.deckId,ref.cardId,curriculumCardSignature(deck,card)]);
}
function readMemory(raw:unknown):FsrsMemory|null{
 if(!isRecord(raw)||raw.version!==FSRS_VERSION||typeof raw.stability!=='number'||!(raw.stability>=.001&&raw.stability<=36500)||typeof raw.difficulty!=='number'||!(raw.difficulty>=1&&raw.difficulty<=10)||!time(raw.lastReviewAt)||typeof raw.reviews!=='number'||!Number.isSafeInteger(raw.reviews)||raw.reviews<1||raw.reviews>100000||![1,2,3,4].includes(raw.lastRating as number))return null;
 return {version:FSRS_VERSION,stability:raw.stability,difficulty:raw.difficulty,lastReviewAt:raw.lastReviewAt,reviews:raw.reviews,lastRating:raw.lastRating as FsrsRating};
}
/** Narrow forward-only pilot. Only deterministically scored native list recall
 * with a single current source and no self-score is eligible. Nothing here
 * migrates a saved due date before a new response. Old clients and all other
 * formats retain their ordinary review transitions. */
export function recallPilotTransition(snapshot:LegacyStudySnapshot,question:Record<string,unknown>,attempt:{marking:MarkingOrigin;firstAttempt:boolean;score:number;now:number;answerKind:string;selfScored:boolean}):PilotState|null{
 const config=readRecallPilot(snapshot.settings);
 if(!config?.enabled||attempt.marking!=='matching'||!attempt.firstAttempt||attempt.answerKind!=='text'||attempt.selfScored||question.type!=='list'||question.dimension!=='recall'||question.stagedCardRecall!==true||!time(attempt.now)||!Number.isFinite(attempt.score)||attempt.score<0||attempt.score>1)return null;
 if(!isRecord(question.taskData)||!Array.isArray(question.taskData.items)||question.taskData.items.length<2||question.taskData.items.length>50||!question.taskData.items.every(x=>typeof x==='string'&&x.trim()))return null;
 const qv=questionVersion(question),sv=sourceVersion(snapshot,question);
 if(!qv||!sv)return null;
 // A session change alone is not independent spaced retrieval.
 if(time(question.lastReviewed)&&attempt.now-question.lastReviewed<DAY)return null;
 const raw=question.learningRecallPilot;
 let previous:FsrsMemory|null=null;
 if(isRecord(raw)&&raw.version===1&&raw.epoch===config.epoch&&raw.questionVersion===qv&&raw.sourceVersion===sv&&raw.dueAt===question.dueAt){
  const m=readMemory(raw.memory);
  if(m&&m.lastReviewAt===question.lastReviewed&&attempt.now-m.lastReviewAt>=DAY)previous=m;
 }
 try{
  const memory=fsrsReview(previous,scoreToFsrsRating(attempt.score),attempt.now),dueAt=fsrsProposedDue(memory);
  return {version:1,epoch:config.epoch,questionVersion:qv,sourceVersion:sv,memory,previousDue:time(question.dueAt)?question.dueAt:null,dueAt};
 }catch{return null;}
}
