import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type StudyMutation } from '../../data/account-study-writer.ts';
import { sameStudyData } from '../../data/study-recovery.ts';
import { readStudyDecks, type StudyCard, type MixedRecallRef } from './backup-decks.ts';
import { deckSyncStamp } from './flashcard-commands.ts';
import { isWritableQuestion } from './review-checkpoint.ts';
import { buildQuestionIndex,readLegacyReviewSessions } from './legacy-review-sessions.ts';
import { recordFlashcardReview } from './review-outcome.ts';
import { curriculumBinding } from '../learning/curriculum-binding.ts';
import {defaultPrepYear,recordPrepEvidence,prepSubjects} from '../exam-prep/exam-prep-history.ts';
import { passingReviewScore,guidedReviewSchedule,isSpacedFirstReview } from './review-scheduling.ts';
import {sourceContentIndex,questionSourceCurrent,questionSourceVersion} from '../learning/question-source-version.ts';
import {recallPilotTransition,retainRecallPilotOnRetry,type PilotAttempt} from '../learning/recall-pilot.ts';
import {DAY} from '../learning/engine.ts';
import { canStoreStudyCard, scoreStoredQuestion, studyQuestion, type StoredQuestion, type StudyAnswer } from './stored-study-question.ts';

import { bankMode,bankSelection,guidedBankSelection,guidedGenerationAllowed,replanAdaptiveTail,isAdaptiveReview,isAiAdaptiveReview,unseenRecallCards,type AdaptiveScopeKind,type BankMode } from './adaptive-bank.ts';

import { adaptiveGradingInput,decodeAdaptiveGrade,type AdaptiveGrade } from './adaptive-grading.ts';

import { reviewScopeKind,sameReviewScope,type ReviewScope } from './background-review.ts';

import { validStudentBoard,readDiagramTask } from './stored-diagram-task.ts';

type Cursor = { sessionId: string; questionId: string; responseMs?:number };
export type StoredStudyCommand =
  | {kind:'start-saved-question';sessionId:string;deckId:string;subjectId:string;questionId:string}
  | { kind: 'start'; sessionId: string; deckId: string; cardIds: string[] }
  | { kind: 'start-mixed'; sessionId:string; refs:MixedRecallRef[]; subjectId?:string }
  | (Cursor & { kind: 'checkpoint' | 'grade'; answer: StudyAnswer })
  | (Cursor & {kind:'reveal';answer:{kind:'text';value:string}})
  | (Cursor & {kind:'grade-ai';answer:{kind:'text';value:string};grade:AdaptiveGrade})
  | (Cursor & {kind:'grade-diagram-ai';answer:{kind:'diagram';board:unknown;description:string};grade:AdaptiveGrade})
  | { kind:'start-bank';sessionId:string;deckIds:string[];mode:BankMode;subjectId?:string;scopeKind?:AdaptiveScopeKind;aiFeed?:boolean;guidedReview?:boolean;localRecall?:boolean }
  | (Cursor & {kind:'pause-bank';answer?:StudyAnswer})
  | {kind:'discard-bank';sessionId:string}
  | {kind:'reopen-bank';sessionId:string}
  | (Cursor & { kind: 'advance' })
  | (Cursor & { kind: 'finish-bank' });

const maxQuestions = 80;
const reviewSessionGap = 6 * 60 * 60 * 1000;

export function recallQuestion(card: StudyCard, deckId: string): StoredQuestion {
  const { answer } = card;
  const details = answer.kind === 'timeline' ? {
    type: 'timeline', answer: JSON.stringify(answer.events.map(event => event.label)),
    taskData: { timelineItems: answer.events.map(event => event.label), ordered: true }
  } : answer.kind === 'list' ? {
    type: 'list', answer: answer.items.join('\n'), taskData: { items: answer.items, ordered: answer.ordered }
  } : card.workingCriterion ? {type:'short',answer:card.back,taskData:{workingCriterion:card.workingCriterion}} : card.algebraCriterion ? {type:'short',answer:card.back,taskData:{algebraCriterion:card.algebraCriterion}} : card.numericCriterion ? {type:'short',answer:card.back,taskData:{numericCriterion:card.numericCriterion}} : { type: card.answer.kind === 'term' ? 'definition' : 'short', answer: card.back,...(card.answer.kind==='term'&&card.exactRecallAnswers?{taskData:{exactRecallAnswers:card.exactRecallAnswers}}:{}) };
  return {
    ...details, id: crypto.randomUUID(), question: card.front, objective: card.front, dimension: card.numericCriterion||card.algebraCriterion||card.workingCriterion?'application':'recall',
    difficulty: card.numericCriterion||card.algebraCriterion||card.workingCriterion?'application':'recall', ...(card.workingCriterion?{learningIntentV1:{version:1,reason:'working-check',type:'short',dimension:'application'}}:card.algebraCriterion?{learningIntentV1:{version:1,reason:(card.algebraCriterion.mode==='solutions'||card.algebraCriterion.mode==='real-solutions')?'algebra-solutions-check':card.algebraCriterion.mode==='expanded'||card.algebraCriterion.mode==='factorised'?'algebra-form-check':'algebra-result-check',type:'short',dimension:'application'}}:card.numericCriterion?{learningIntentV1:{version:1,reason:'numeric-result-check',type:'short',dimension:'application'}}:{}), sourceRefs: [{ deckId, cardId: card.id }], stagedCardRecall: true
  };
}

/** Seed only genuinely unseen card sources and only enough for the next batch.
 * The new questions and session cursor are committed by the same guarded writer. */
function seedLocalRecall(snapshot:LegacyStudySnapshot,deckIds:readonly string[],queue:StoredQuestion[],now:number){
 if(queue.length>=12||!Array.isArray(snapshot.flashcardDecks))return {snapshot,queue};
 const cards=unseenRecallCards(snapshot,deckIds,12-queue.length);
 if(!cards.length)return {snapshot,queue};
 const ids=new Set<string>();
 for(const row of snapshot.flashcardDecks)if(isRecord(row)&&isRecord(row.aiQuiz)&&Array.isArray(row.aiQuiz.questions))for(const question of row.aiQuiz.questions)if(isRecord(question)&&typeof question.id==='string')ids.add(question.id);
 const additions=new Map<string,StoredQuestion[]>(),next=queue.slice();
 for(const {deck,card} of cards){
  const question=recallQuestion(card,deck.id);
  if(ids.has(question.id))return {snapshot,queue};
  ids.add(question.id);next.push(question);
  const rows=additions.get(deck.id)??[];rows.push(question);additions.set(deck.id,rows);
 }
 return {snapshot:{...snapshot,flashcardDecks:snapshot.flashcardDecks.map(row=>{
  if(!isRecord(row)||typeof row.id!=='string'||!additions.has(row.id))return row;
  const quiz=isRecord(row.aiQuiz)?row.aiQuiz:{},prior=Array.isArray(quiz.questions)?quiz.questions:[];
  return {...row,_syncUpdatedAt:deckSyncStamp(row,now),aiQuiz:{...quiz,questions:[...prior,...additions.get(row.id)!]}};
 })},queue:next};
}

function readLearning(snapshot: LegacyStudySnapshot) {
  const prior = snapshot.flashcardLearning;
  if (Object.hasOwn(snapshot, 'flashcardLearning') && !isRecord(prior)) return null;
  const learning = isRecord(prior) ? prior : { version: 2, activeSession: null };
  function records(value: unknown): unknown[] | null {
    return value === undefined ? [] : Array.isArray(value) ? value : null;
  }
  const saved = records(learning.savedSessions);
  const history = records(learning.reviewHistory);
  const sessions = records(learning.sessions);
  return saved && history && sessions ? { learning, saved, history, sessions } : null;
}

const maxSaved=20;
const activity=(row:Readonly<Record<string,unknown>>)=>typeof row.updatedAt==='number'?row.updatedAt:typeof row.startedAt==='number'?row.startedAt:0;

/** Every adaptive review that can be reopened, newest first. */
function hiddenReviews(snapshot:LegacyStudySnapshot){
  const read=readLegacyReviewSessions(snapshot);
  if(read.status!=='ready')return [];
  return read.entries.flatMap(entry=>entry.status==='ready'&&isAdaptiveReview(entry.raw,entry.queue)?[entry]:[])
    .sort((a,b)=>activity(b.raw)-activity(a.raw));
}

/** Answered to the end with nothing further to ask. */
function spent(snapshot:LegacyStudySnapshot,entry:ReturnType<typeof hiddenReviews>[number]){
  if(entry.raw.currentResult==null)return false;
  const next=applyStoredStudyCommand(snapshot,{kind:'advance',sessionId:entry.id,questionId:entry.current.id});
  const read='snapshot' in next?readLegacyReviewSessions(next.snapshot):null;
  return read?.status==='ready'&&!read.entries.some(row=>'id' in row&&row.id===entry.id);
}

/** The saved review that pressing this test again should continue. */
export function backgroundReview(snapshot:LegacyStudySnapshot,scope:ReviewScope,aiFeed:boolean){
  return hiddenReviews(snapshot).find(entry=>sameReviewScope(entry.raw,scope)&&(!aiFeed||isAiAdaptiveReview(entry.raw,entry.queue))
    &&!spent(snapshot,entry))??null;
}

/** Remove hidden reviews nobody can reach any more. Only the saved position
 * goes; graded answers and review schedules live elsewhere. */
function retireReviews(snapshot:LegacyStudySnapshot,retired:ReadonlySet<unknown>,now:number):LegacyStudySnapshot{
  const existing=readLearning(snapshot);
  if(!existing||!retired.size)return snapshot;
  const {learning,saved,history,sessions}=existing;
  const active=learning.activeSession;
  return {...snapshot,flashcardLearning:{...learning,reviewHistory:history,
    activeSession:isRecord(active)&&retired.has(active.id)?null:active??null,
    savedSessions:saved.filter(row=>!isRecord(row)||!retired.has(row.id)),
    sessions:sessions.map(row=>isRecord(row)&&retired.has(row.id)&&row.status!=='completed'?{...row,status:'discarded',lastActivityAt:now}:row)}};
}

/** A new review replaces any older one for the same test. Because nothing is
 * listed for the student to discard, the oldest also make way at the limit. */
function makeRoom(snapshot:LegacyStudySnapshot,saved:readonly unknown[],scope:ReviewScope|null,now:number){
  const retired=new Set<unknown>();
  const reachable=new Set<unknown>(hiddenReviews(snapshot).map(entry=>entry.raw));
  const adaptive=(row:Readonly<Record<string,unknown>>)=>row.nativeBankFeed===true||reachable.has(row);
  if(scope)for(const row of saved)if(sameReviewScope(row,scope)&&adaptive(row))retired.add(row.id);
  let excess=saved.filter(row=>!isRecord(row)||!retired.has(row.id)).length-(maxSaved-1);
  if(excess>0){
    const oldest=saved.filter(isRecord).filter(row=>!retired.has(row.id)&&row.nativeGuidedFeed!==true&&adaptive(row))
      .sort((a,b)=>activity(a)-activity(b));
    for(const row of oldest.slice(0,excess))retired.add(row.id);
  }
  return retireReviews(snapshot,retired,now);
}

function savedAnswer(question: StoredQuestion, answer: StudyAnswer,snapshot:LegacyStudySnapshot) {
  const model = studyQuestion(question,snapshot);
  if (answer.kind === 'text' && (model?.kind === 'text' || model?.kind === 'list'||model?.kind==='identify'||model?.kind==='describe')
    && typeof answer.value === 'string' && answer.value.length <= 3000) return { pendingAnswer: answer.value };
  if (answer.kind === 'timeline' && model?.kind === 'timeline' && scoreStoredQuestion(question, answer)) {
    return { timelineQuestionId: question.id, timelineOrder: answer.order.slice() };
  }
  if(answer.kind==='labels'&&model?.kind==='labels'&&scoreStoredQuestion(question,answer,snapshot))return {diagramLabelAnswers:answer.values.slice()};
  if(answer.kind==='diagram'&&(model?.kind==='draw'||model?.kind==='complete')&&validStudentBoard(model,answer.board)&&typeof answer.description==='string'&&answer.description.length<=3000)return {diagramAnswerBoard:answer.board,diagramAnswerBoardQuestionId:question.id,diagramDescription:answer.description};
  return null;
}

export function applyStoredStudyCommand(snapshot: LegacyStudySnapshot, command: StoredStudyCommand): ReturnType<StudyMutation> {
  const existing = readLearning(snapshot);
  const decks: unknown = snapshot.flashcardDecks;
  if (!existing || !Array.isArray(decks)) return { error: 'The study data needs recovery before editing.' };
  const { learning, saved, history, sessions } = existing;
  const now = Date.now();

  if(command.kind==='start-saved-question'){
    if(!/^[a-f0-9-]{36}$/.test(command.sessionId)||saved.length>=20||[learning.activeSession,...saved,...sessions].some(row=>isRecord(row)&&row.id===command.sessionId))return {error:'Cannot start this saved question.'};
    const library=readStudyDecks(snapshot),deck=library.status==='ready'?library.decks.find(d=>d.id===command.deckId&&d.subjectId===command.subjectId):undefined;
    const raw=decks.find(d=>isRecord(d)&&d.id===command.deckId);
    const q=buildQuestionIndex(snapshot).questions.get(command.questionId);
    if(!deck||!q||!isRecord(raw)||!isRecord(raw.aiQuiz)||!Array.isArray(raw.aiQuiz.questions)||!raw.aiQuiz.questions.includes(q)||!studyQuestion(q,snapshot)||!isWritableQuestion(q))return {error:'The original Smart Test question is unavailable or has changed.'};
    const session={id:command.sessionId,reviewSessionId:command.sessionId,scopeDeckIds:[command.deckId],scopeKind:'deck',scopeLabel:deck.topic||'Saved question',typeMode:'mixed',status:'paused',stage:'first-pass',round:1,nativeSingleReattempt:true,nativeBankFeed:false,startedAt:now,updatedAt:now,lastActivityAt:now,totalAnswered:0,queueIds:[q.id],retryQueueIds:[],index:0,pendingAnswer:'',currentResult:null};
    return {snapshot:{...snapshot,flashcardLearning:{...learning,savedSessions:[...saved,session],reviewHistory:history,sessions:[...sessions.slice(-99),session]}}};
  }
  if(command.kind==='reopen-bank'){
    const review=hiddenReviews(snapshot).find(entry=>entry.id===command.sessionId);
    if(!review||review.raw.nativeGuidedFeed===true)return {error:'This Smart Test is unavailable.'};
    const scope={deckIds:review.raw.scopeDeckIds as string[],mode:review.raw.typeMode as BankMode,
      scopeKind:(review.raw.scopeKind??'deck') as AdaptiveScopeKind};
    const older=new Set<unknown>(saved.filter(row=>sameReviewScope(row,scope)&&row.id!==review.id
      &&row.nativeBankFeed===true).map(row=>(row as Record<string,unknown>).id));
    const tidied=retireReviews(snapshot,older,now);
    // Closed on a marked answer: carry on from the next question. At the end of
    // a batch the screen itself asks for more, so leave it where it is.
    if(review.raw.currentResult!=null){
      const advanced=applyStoredStudyCommand(tidied,{kind:'advance',sessionId:review.id,questionId:review.current.id});
      if('snapshot' in advanced)return advanced;
    }
    return {snapshot:tidied};
  }
  if(command.kind==='start-bank'){
    if(command.localRecall===true&&(command.mode!=='mixed'||command.aiFeed===true||command.guidedReview===true)||!/^[a-f0-9-]{36}$/.test(command.sessionId)||!bankMode(command.mode)||!Array.isArray(command.deckIds)||!command.deckIds.length||
      [learning.activeSession,...saved,...sessions].some(row=>isRecord(row)&&row.id===command.sessionId))return {error:'Cannot start this saved review.'};
    const library=readStudyDecks(snapshot);
    if(library.status!=='ready')return {error:'The deck library needs recovery.'};
    const selected=library.decks.filter(deck=>command.deckIds.includes(deck.id));
    if(selected.length!==command.deckIds.length||command.subjectId!==undefined&&selected.some(deck=>deck.subjectId!==command.subjectId))return {error:'Invalid review scope.'};
    const scope={deckIds:command.deckIds,mode:command.mode};
    const scopeKind=reviewScopeKind(command.deckIds,command.subjectId,command.scopeKind);
    if(scopeKind==='deck'&&selected.length!==1||scopeKind==='subject'&&command.subjectId===undefined)
      return {error:'Invalid review scope.'};
    const scopeLabel=scopeKind==='deck'?selected[0]?.topic||'Deck':scopeKind==='subject'?selected[0]?.subject||'Subject':'All subjects';
    const savedQueue=command.guidedReview===true?guidedBankSelection(snapshot,scope,now):bankSelection(snapshot,scope,now);
    const {snapshot:seeded,queue}=command.localRecall===true?seedLocalRecall(snapshot,command.deckIds,savedQueue,now):{snapshot,queue:savedQueue};
    if(!queue.length)return {error:'No compatible due or unseen saved questions in this scope.'};
    const session={
      id:command.sessionId,reviewSessionId:command.sessionId,scopeDeckIds:command.deckIds.slice(),
      scopeKind,scopeLabel:command.scopeKind?scopeLabel:scopeLabel+' · adaptive review',
      typeMode:command.mode,status:'paused',stage:'first-pass',round:1,nativeBankFeed:true,...(command.aiFeed===true?{nativeAiFeed:true}:{}),...(command.guidedReview===true?{nativeGuidedFeed:true}:{}),...(command.localRecall===true?{nativeLocalRecallFeed:true}:{}),
      startedAt:now,updatedAt:now,lastActivityAt:now,totalAnswered:0,
      queueIds:queue.map(q=>q.id),retryQueueIds:[],index:0,pendingAnswer:'',currentResult:null
    };
    const roomy=makeRoom(seeded,saved,command.guidedReview===true?null:{deckIds:command.deckIds,mode:command.mode,scopeKind},now);
    const room=readLearning(roomy)!;
    if(room.saved.length>=maxSaved)return {error:'Cannot start this saved review.'};
    return {snapshot:{...roomy,flashcardLearning:{...room.learning,savedSessions:[...room.saved,session],reviewHistory:history,sessions:[...room.sessions.slice(-99),session]}}};
  }

  if (command.kind === 'start'||command.kind==='start-mixed') {
    const refs=command.kind==='start'&&Array.isArray(command.cardIds)?command.cardIds.map(cardId=>({deckId:command.deckId,cardId})):command.kind==='start-mixed'?command.refs:[];
    const subjectId=command.kind==='start-mixed'?command.subjectId:undefined;
    if (!/^[a-f0-9-]{36}$/.test(command.sessionId) || !Array.isArray(refs)
      || !refs.length || refs.length > maxQuestions
      || refs.some(ref=>!isRecord(ref)||typeof ref.deckId!=='string'||typeof ref.cardId!=='string'||!ref.deckId||!ref.cardId)
      || new Set(refs.map(ref=>JSON.stringify([ref.deckId,ref.cardId]))).size!==refs.length||saved.length>=20
      || [learning.activeSession,...saved,...sessions].some(row=>isRecord(row)&&row.id===command.sessionId)) {
      return {error:'This session could not be started. Use up to 80 cards and fewer than 20 saved sessions.'};
    }
    const library=readStudyDecks(snapshot);
    if(library.status!=='ready')return {error:'This deck needs recovery before testing.'};
    const byId=new Map(library.decks.map(deck=>[deck.id,deck]));
    const owners=new Set(refs.map(ref=>ref.deckId));
    const selected=library.decks.filter(deck=>owners.has(deck.id));
    if(selected.length!==owners.size||subjectId!==undefined&&(!subjectId||selected.some(deck=>deck.subjectId!==subjectId)))
      return {error:'A deck in this selection is unavailable for saved practice.'};
    const globalCounts=new Map<string,number>();
    for(const raw of decks)if(isRecord(raw)&&isRecord(raw.aiQuiz)&&Array.isArray(raw.aiQuiz.questions)){
      for(const row of raw.aiQuiz.questions)if(isRecord(row)&&typeof row.id==='string')globalCounts.set(row.id,(globalCounts.get(row.id)??0)+1);
    }
    const banks=new Map<string,{raw:Readonly<Record<string,unknown>>;quiz:Readonly<Record<string,unknown>>;bank:unknown[];additions:StoredQuestion[]}>();
    for(const deck of selected){
      const raw=decks.find((row:unknown)=>isRecord(row)&&row.id===deck.id);
      if(!isRecord(raw)||(Object.hasOwn(raw,'aiQuiz')&&(!isRecord(raw.aiQuiz)||!Array.isArray(raw.aiQuiz.questions))))return {error:'This deck needs recovery before testing.'};
      const quiz=isRecord(raw.aiQuiz)?raw.aiQuiz:{};
      banks.set(deck.id,{raw,quiz,bank:Array.isArray(quiz.questions)?quiz.questions:[],additions:[]});
    }
    const versions=sourceContentIndex(snapshot);
    const ids:string[]=[];
    for(const ref of refs){
      const deck=byId.get(ref.deckId),entry=banks.get(ref.deckId),card=deck?.cards.find(card=>card.id===ref.cardId);
      if(!deck||!entry||!card||!canStoreStudyCard(card))return {error:'A card in this selection is unavailable for saved practice.'};
      const question=recallQuestion(card,deck.id);
      const version=questionSourceVersion(question,versions);
      if(!version)return {error:'Current source content could not be verified.'};
      const prior=entry.bank.filter((row:unknown)=>isRecord(row)&&row.stagedCardRecall===true&&questionSourceCurrent(row,versions)&&typeof row.id==='string'
        &&row.question===question.question&&row.type===question.type&&row.answer===question.answer
        &&sameStudyData(row.taskData,question.taskData)&&sameStudyData(row.sourceRefs,question.sourceRefs));
      if(prior.length>1)return {error:'This deck needs recovery before testing.'};
      const existingQuestion=prior[0];
      if(isRecord(existingQuestion)&&typeof existingQuestion.id==='string'){
        if(globalCounts.get(existingQuestion.id)!==1||!isWritableQuestion(existingQuestion))return {error:'This deck needs recovery before testing.'};
        ids.push(existingQuestion.id);
      }else{
        if(globalCounts.has(question.id))return {error:'Could not create a unique question.'};
        globalCounts.set(question.id,1);
        entry.additions.push({...question,learningSourceVersion:version});
        ids.push(question.id);
      }
    }
    if(new Set(ids).size!==ids.length)return {error:'This deck needs recovery before testing.'};
    const session={
      id:command.sessionId,reviewSessionId:command.sessionId,scopeDeckIds:[...owners],
      scopeKind:command.kind==='start'?'deck':subjectId!==undefined?'subject':'all',
      scopeLabel:command.kind==='start'?selected[0]!.topic:subjectId!==undefined?(selected[0]!.subject||'Subject practice'):'All-subject practice',
      typeMode:'mixed',status:'paused',stage:'first-pass',round:1,
      startedAt:now,updatedAt:now,lastActivityAt:now,totalAnswered:0,
      queueIds:ids,retryQueueIds:[],index:0,pendingAnswer:'',currentResult:null
    };
    return {snapshot:{
      ...snapshot,
      flashcardDecks:decks.map((row:unknown)=>{
        if(!isRecord(row)||typeof row.id!=='string')return row;
        const entry=banks.get(row.id);
        return entry&&entry.raw===row&&entry.additions.length?{...row,_syncUpdatedAt:deckSyncStamp(row,now),aiQuiz:{...entry.quiz,questions:[...entry.bank,...entry.additions]}}:row;
      }),
      flashcardLearning:{...learning,savedSessions:[...saved,session],reviewHistory:history,sessions:[...sessions.slice(-99),session]}
    }};
  }

  const read = readLegacyReviewSessions(snapshot);
  if(command.kind==='discard-bank'){
    const review=read.status==='ready'?read.entries.find(row=>row.status==='ready'&&row.id===command.sessionId):undefined;
    if(!review||review.status!=='ready'||!isAdaptiveReview(review.raw,review.queue))return {error:'This adaptive session is unavailable.'};
    const summary={...review.raw,status:'discarded',lastActivityAt:now};
    return {snapshot:{...snapshot,flashcardLearning:{...learning,reviewHistory:history,
      activeSession:learning.activeSession===review.raw?null:learning.activeSession??null,savedSessions:saved.filter(row=>!isRecord(row)||row.id!==review.id),
      sessions:sessions.some(row=>isRecord(row)&&row.id===review.id)
        ?sessions.map(row=>isRecord(row)&&row.id===review.id?{...row,...summary}:row):[...sessions.slice(-99),summary]}}};
  }
  const entry = read.status === 'ready' && read.entries.find(row => row.status === 'ready' && row.id === command.sessionId);
  if (!entry || entry.status !== 'ready' || entry.current.id !== command.questionId || !studyQuestion(entry.current,snapshot)) {
    return { error: 'This saved question could not be matched to the current session.' };
  }
  const lastActivity = entry.raw.updatedAt ?? entry.raw.startedAt;
  const reviewSessionId = typeof lastActivity === 'number' && now - lastActivity > reviewSessionGap
    ? 'rev_' + crypto.randomUUID() : entry.reviewSessionId;
  let changed: Readonly<Record<string, unknown>> = entry.raw;
  let nextDecks: unknown[] = decks;
  let nextHistory = history;
  let completed = false;
  let captured=snapshot;

  const pausing=command.kind==='pause-bank';
  const active=learning.activeSession===entry.raw;
  const otherPaused=active&&pausing?saved.filter(row=>!isRecord(row)||row.id!==entry.id):saved;
  if(pausing){
    if(!isAdaptiveReview(entry.raw,entry.queue)||active&&otherPaused.length>=20)
      return {error:'The session cannot be paused until there is room in saved sessions.'};
    if(command.answer!==undefined){
      if(entry.raw.currentResult!=null)return {error:'This question already has a saved result.'};
      const response=savedAnswer(entry.current,command.answer,snapshot);
      if(!response)return {error:'This response could not be saved.'};
      changed={...entry.raw,...response};
    }
  }else if (command.kind === 'advance'||command.kind==='finish-bank') {
    if (entry.raw.currentResult == null) return { error: 'Save a result before advancing.' };
    const end = entry.index + 1 >= entry.queue.length;
    const feed=isAdaptiveReview(entry.raw,entry.queue);
    if(command.kind==='finish-bank'&&!feed)return {error:'This is not an adaptive review.'};
    const guided=entry.raw.nativeGuidedFeed===true;
    const scope=feed&&end&&!entry.retryQueue.length&&command.kind==='advance'&&bankMode(entry.raw.typeMode)&&Array.isArray(entry.raw.scopeDeckIds)?{deckIds:entry.raw.scopeDeckIds,mode:entry.raw.typeMode}:null;
    const excluded=entry.queue.map(q=>q.id);
    let nextBank=scope?(guided?guidedBankSelection(snapshot,scope,now,excluded):bankSelection(snapshot,scope,now,12,excluded)):[];
    if(command.kind==='advance'&&feed&&end&&!entry.retryQueue.length&&entry.raw.nativeLocalRecallFeed===true&&entry.raw.typeMode==='mixed'&&Array.isArray(entry.raw.scopeDeckIds)){
      const seeded=seedLocalRecall(snapshot,entry.raw.scopeDeckIds,nextBank,now);
      captured=seeded.snapshot;nextBank=seeded.queue;
      if(Array.isArray(captured.flashcardDecks))nextDecks=captured.flashcardDecks;
    }
    if(command.kind==='advance'&&isAiAdaptiveReview(entry.raw,entry.queue)&&end&&!entry.retryQueue.length&&!nextBank.length&&(!guided||guidedGenerationAllowed(snapshot,now)))return {error:'Generate more questions before continuing, or finish this review.'};
    completed = command.kind==='finish-bank'||end&&!entry.retryQueue.length&&!nextBank.length;
    const replanned=command.kind==='advance'&&!end?replanAdaptiveTail(snapshot,entry,now):null;
    changed = { ...entry.raw, currentResult: null, pendingAnswer: '', learningRevealedQuestionId:null,
      timelineOrder: [], timelineQuestionId: null, diagramLabelAnswers: [], diagramDescription: '',
      diagramAnswerBoard: null, diagramAnswerBoardQuestionId: null,
      ...(end||completed ? {
        queueIds: completed?[]:nextBank.length?nextBank.map(question=>question.id):entry.retryQueue.map(question => question.id), index: 0, retryQueueIds: [],
        stage: nextBank.length?'first-pass':'retry', round: typeof entry.raw.round === 'number' ? entry.raw.round + 1 : 2
      } : { index: entry.index + 1,...(replanned?{queueIds:replanned}:{}) })
    };
  } else {
    if (entry.raw.currentResult != null) return { error: 'This question already has a saved result.' };
    const response = savedAnswer(entry.current, command.answer,snapshot);
    if(command.kind==='reveal'){
      if(!response||studyQuestion(entry.current,snapshot)?.kind!=='text'||!command.answer.value.trim())return {error:'Save an attempt before revealing its reviewed answer.'};
      changed={...entry.raw,...response,learningRevealedQuestionId:entry.current.id};
    }else if (command.kind === 'checkpoint') {
      if (!response) return { error: 'This response could not be saved.' };
      changed = { ...entry.raw, ...response };
    } else {
      if(entry.raw.learningRevealedQuestionId===entry.current.id&&(command.kind!=='grade'||command.answer.kind!=='text'||command.answer.selfScore===undefined))return {error:'The model answer was revealed. Compare and self-grade this response instead.'};
      const aiGrade=command.kind==='grade-ai'||command.kind==='grade-diagram-ai'?decodeAdaptiveGrade(command.grade):undefined;
      const task=command.kind==='grade-diagram-ai'?readDiagramTask(snapshot,entry.current):null;
      const score=command.kind==='grade-ai'
        ?aiGrade&&adaptiveGradingInput(snapshot,entry.current,command.answer.value)?{score:aiGrade.score,value:command.answer.value,missing:aiGrade.missing,feedback:aiGrade.feedback,selected:undefined}:null
        :command.kind==='grade-diagram-ai'
        ?aiGrade&&task&&(task.kind==='draw'||task.kind==='complete')&&validStudentBoard(task,command.answer.board)&&command.answer.board.shapes.length>task.preview.shapes.length&&typeof command.answer.description==='string'&&command.answer.description.length<=3000&&(!task.requireDescription||!!command.answer.description.trim())?{score:aiGrade.score,value:command.answer.description,missing:aiGrade.missing,feedback:aiGrade.feedback,selected:undefined}:null
        :scoreStoredQuestion(entry.current,command.answer,snapshot);
      const priorQuestion=entry.current;
      if (!score || !isWritableQuestion(priorQuestion)) return { error: 'This response could not be scored.' };
      const markingOrigin = aiGrade ? 'ai' : command.answer.kind === 'diagram' || (command.answer.kind === 'text' && 'selfScore' in command.answer && command.answer.selfScore !== undefined) ? 'self' : 'matching';
      const binding=curriculumBinding(snapshot,entry.current);
      const outcome = recordFlashcardReview(priorQuestion, {
        ...entry.raw, id: entry.id, reviewSessionId, scopeLabel: entry.label,
        scopeKind: typeof entry.raw.scopeKind === 'string' ? entry.raw.scopeKind : 'all',
        totalAnswered: typeof entry.raw.totalAnswered === 'number' ? entry.raw.totalAnswered : 0
      }, history, { ...(isRecord(entry.current.taskData)&&(Object.hasOwn(entry.current.taskData,'workingCriterion')||Object.hasOwn(entry.current.taskData,'mathVariantV1'))?{requireFullScore:true}:{}),score: score.score, missing: score.missing, ...(aiGrade?{feedback:aiGrade.feedback}:'feedback' in score&&typeof score.feedback==='string'?{feedback:score.feedback}:{}), now, entryId: crypto.randomUUID(), markingOrigin,...('numericResult' in score&&(score.numericResult==='correct'||score.numericResult==='wrong-value'||score.numericResult==='wrong-unit')?{numericResult:score.numericResult}:{}), ...('algebraResult' in score&&(score.algebraResult==='correct'||score.algebraResult==='non-equivalent'||score.algebraResult==='missing-solutions'||score.algebraResult==='extra-solutions'||score.algebraResult==='mixed-solutions'||score.algebraResult==='wrong-form')?{algebraResult:score.algebraResult}:{}), ...('workingResult' in score&&Array.isArray(score.workingResult)?{workingResult:score.workingResult}:{}), ...(command.responseMs!==undefined?{responseMs:command.responseMs}:{}), ...(binding?{curriculumBinding:binding}:{}) });
      const pilotAttempt:PilotAttempt={marking:markingOrigin,firstAttempt:entry.current.lastSessionId!==reviewSessionId||(!entry.current.failedThisSession&&!entry.current.correctThisSession),score:score.score,now,answerKind:command.answer.kind,selfScored:'selfScore' in command.answer&&command.answer.selfScore!==undefined,...(command.answer.kind==='text'?{answerText:command.answer.value}:command.answer.kind==='timeline'?{answerOrder:command.answer.order}:{})};
      const guidedSchedule=entry.raw.nativeGuidedFeed===true?guidedReviewSchedule(priorQuestion,outcome.question,{reviewSessionId,now,score:score.score,...(isRecord(entry.current.taskData)&&(Object.hasOwn(entry.current.taskData,'workingCriterion')||Object.hasOwn(entry.current.taskData,'mathVariantV1'))?{requireFullScore:true}:{})},markingOrigin):outcome.question;
      const pilot=recallPilotTransition(snapshot,entry.current,pilotAttempt);
      const retained=pilot?null:retainRecallPilotOnRetry(snapshot,entry.current,pilotAttempt,guidedSchedule.dueAt);
      const interval=pilot?Math.floor((pilot.dueAt-now)/DAY):0;
      const scheduled=pilot?{...guidedSchedule,dueAt:pilot.dueAt,intervalDays:interval,mastered:guidedSchedule.mastered&&interval>=7,learningRecallPilot:pilot}:retained?{...guidedSchedule,learningRecallPilot:retained}:guidedSchedule;
      changed = { ...outcome.session, ...response, pendingAnswer: score.value,
        currentResult: { ...outcome.session.currentResult, ...(score.selected ? { selected: score.selected } : {}) },
        retryQueueIds: [...new Set([...entry.retryQueue.map(question => question.id).filter(id => id !== entry.current.id),
          ...(entry.raw.nativeSingleReattempt!==true && !outcome.session.currentResult.correct && !isAiAdaptiveReview(entry.raw,entry.queue) ? [entry.current.id] : [])])]
      };
      nextHistory = outcome.history;
      // The legacy adaptive test records the first resolved source deck as exam-preparation evidence.
      const first=Array.isArray(entry.current.sourceRefs)?entry.current.sourceRefs[0]:undefined;
      const library=readStudyDecks(snapshot);
      const source=isRecord(first)&&library.status==='ready'?library.decks.find(deck=>deck.id===first.deckId&&deck.cards.some(card=>card.id===first.cardId)):undefined;
      const subject=source?prepSubjects(snapshot).find(row=>row.id===source.subjectId):undefined;
      if(source&&subject&&(entry.raw.nativeGuidedFeed!==true||isSpacedFirstReview(priorQuestion,{reviewSessionId,now},markingOrigin))&&!(isRecord(entry.current.taskData)&&(Object.hasOwn(entry.current.taskData,'numericCriterion')||Object.hasOwn(entry.current.taskData,'algebraCriterion')||Object.hasOwn(entry.current.taskData,'workingCriterion')||Object.hasOwn(entry.current.taskData,'mathVariantV1')))){
        let answer=typeof entry.current.answer==='string'?entry.current.answer:'';
        if(entry.current.type==='timeline'){try{const items:unknown=JSON.parse(answer);if(Array.isArray(items)&&items.every(item=>typeof item==='string'))answer=items.join(' → ');}catch{/* retain the original answer */}}
        if(entry.current.type==='diagram_label'&&isRecord(entry.current.taskData)&&Array.isArray(entry.current.taskData.labelTargets))answer=entry.current.taskData.labelTargets.flatMap((item,index)=>isRecord(item)&&typeof item.label==='string'?[`${index+1}. ${item.label}`]:[]).join('\n');
        const evidence=recordPrepEvidence(snapshot,{subject:subject.key,topic:source.topic.trim().slice(0,150),year:defaultPrepYear(snapshot),score:outcome.question.lastScore,source:'flashcard',smartQuestionId:entry.current.id,prompt:entry.current.question.trim().slice(0,3000),answer:answer.slice(0,3000),type:entry.current.type==='definition'?'recall':'other',mistake:outcome.question.lastScore<passingReviewScore},now);
        // A damaged optional history must not destroy an otherwise valid flashcard grade.
        if('snapshot' in evidence)captured=evidence.snapshot;
      }
      nextDecks = decks.map((deck: unknown) => {
        if (!isRecord(deck) || !isRecord(deck.aiQuiz) || !Array.isArray(deck.aiQuiz.questions)
          || !deck.aiQuiz.questions.includes(entry.current)) return deck;
        return { ...deck, _syncUpdatedAt: deckSyncStamp(deck, now), aiQuiz: { ...deck.aiQuiz, questions: deck.aiQuiz.questions.map((question: unknown) =>
          question === entry.current ? scheduled : question) } };
      });
    }
  }

  const status = completed ? 'completed' : active&&!pausing ? 'active' : 'paused';
  const next = { ...changed, status, updatedAt: now, reviewSessionId };
  const summary = { ...next, ...(completed ? { completedAt: now } : {}), lastActivityAt: now };
  const found = sessions.some(row => isRecord(row) && row.id === entry.id);
  return { snapshot: { ...captured, flashcardDecks: nextDecks, flashcardLearning: {
    ...learning, reviewHistory: nextHistory,
    activeSession: active ? completed||pausing ? null : next : learning.activeSession ?? null,
    savedSessions: !active && completed ? saved.filter(row => row !== entry.raw)
      : active&&pausing ? [...otherPaused,next] : saved.map(row => row === entry.raw ? next : row),
    sessions: found ? sessions.map(row => isRecord(row) && row.id === entry.id ? { ...row, ...summary } : row)
      : [...sessions.slice(-99), summary]
  } } };
}
