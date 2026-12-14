import { isRecord,type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { readStudyDecks,mixedRecallCards } from './backup-decks.ts';
import { buildQuestionIndex,type ReadySavedReview } from './legacy-review-sessions.ts';
import { isWritableQuestion } from './review-checkpoint.ts';
import { canStoreStudyCard,studyQuestion,type StoredQuestion } from './stored-study-question.ts';

import { reviewRecording } from './music-review-source.ts';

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
const validTime=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;
export function bankMode(value:unknown):value is BankMode{return typeof value==='string'&&bankModes.some(mode=>mode===value);}
export function bankSelection(snapshot:LegacyStudySnapshot,scope:BankScope,now:number,limit=12,excluded:readonly string[]=[]){
 if(!validTime(now)||!bankMode(scope.mode)||!Array.isArray(scope.deckIds)||!scope.deckIds.length||!Number.isSafeInteger(limit)||limit<1||limit>80)return [];
 const library=readStudyDecks(snapshot);
 if(library.status!=='ready')return [];
 const allowed=new Set(scope.deckIds),ignore=new Set(excluded),decks=new Map(library.decks.map(deck=>[deck.id,deck]));
 if(allowed.size!==scope.deckIds.length||[...allowed].some(id=>!decks.has(id)))return [];
 const {questions}=buildQuestionIndex(snapshot);
 const groups=new Map<string,Map<string,{question:StoredQuestion;priority:number;due:number}[]>>();
 for(const question of questions.values()){
  if(!question||ignore.has(question.id)||!isWritableQuestion(question))continue;
  const model=studyQuestion(question,snapshot);
  if(reviewRecording(question,library.decks).kind==='unavailable')continue;
  if(!model||!bankModeAllows(scope.mode,question.type))continue;
  if(!Array.isArray(question.sourceRefs)||!question.sourceRefs.length||question.sourceRefs.some(ref=>!isRecord(ref)||typeof ref.deckId!=='string'||!allowed.has(ref.deckId)))continue;
  if(question.dueAt!=null&&!validTime(question.dueAt)||validTime(question.dueAt)&&question.dueAt>now)continue;
  if(question.lastReviewed!=null&&!validTime(question.lastReviewed))continue;
  const source=question.sourceRefs[0];
  const deck=decks.get(source.deckId);
  if(!deck)continue;
  const subject=deck.subjectId??deck.id,group=groups.get(subject)??new Map();
  const list=group.get(deck.id)??[];
  const due=validTime(question.dueAt)?question.dueAt:now;
  const priority=(validTime(question.dueAt)?2:0)+(question.struggling===true?1:0);
  list.push({question,priority,due});group.set(deck.id,list);groups.set(subject,group);
 }
 const order=(a:{question:StoredQuestion;priority:number;due:number},b:typeof a)=>b.priority-a.priority||a.due-b.due||a.question.id.localeCompare(b.question.id);
 const subjects=[...groups.values()].map(group=>({decks:[...group.values()].map(rows=>rows.sort(order)).sort((a,b)=>order(a[0]!,b[0]!)),cursor:0}));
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
 return bankSelection(snapshot,scope,now,12,entry.queue.map(question=>question.id)).length?null:scope;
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
