import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type StudyMutation } from '../../data/account-study-writer.ts';
import { sameStudyData } from '../../data/study-recovery.ts';
import { readStudyDecks, type StudyCard, type MixedRecallRef } from './backup-decks.ts';
import { deckSyncStamp } from './flashcard-commands.ts';
import { isWritableQuestion } from './review-checkpoint.ts';
import { readLegacyReviewSessions } from './legacy-review-sessions.ts';
import { recordFlashcardReview } from './review-outcome.ts';
import { curriculumBinding } from '../learning/curriculum-binding.ts';
import {defaultPrepYear,recordPrepEvidence,prepSubjects} from '../exam-prep/exam-prep-history.ts';
import { passingReviewScore,guidedReviewSchedule,isSpacedFirstReview } from './review-scheduling.ts';
import {sourceContentIndex,questionSourceCurrent,questionSourceVersion} from '../learning/question-source-version.ts';
import {recallPilotTransition,retainRecallPilotOnRetry,type PilotAttempt} from '../learning/recall-pilot.ts';
import {DAY} from '../learning/engine.ts';
import { canStoreStudyCard, scoreStoredQuestion, studyQuestion, type StoredQuestion, type StudyAnswer } from './stored-study-question.ts';

import { bankMode,bankSelection,guidedBankSelection,guidedGenerationAllowed,replanAdaptiveTail,type BankMode } from './adaptive-bank.ts';

import { adaptiveGradingInput,decodeAdaptiveGrade,type AdaptiveGrade } from './adaptive-grading.ts';

import { validStudentBoard,readDiagramTask } from './stored-diagram-task.ts';

type Cursor = { sessionId: string; questionId: string; responseMs?:number };
export type StoredStudyCommand =
  | { kind: 'start'; sessionId: string; deckId: string; cardIds: string[] }
  | { kind: 'start-mixed'; sessionId:string; refs:MixedRecallRef[]; subjectId?:string }
  | (Cursor & { kind: 'checkpoint' | 'grade'; answer: StudyAnswer })
  | (Cursor & {kind:'reveal';answer:{kind:'text';value:string}})
  | (Cursor & {kind:'grade-ai';answer:{kind:'text';value:string};grade:AdaptiveGrade})
  | (Cursor & {kind:'grade-diagram-ai';answer:{kind:'diagram';board:unknown;description:string};grade:AdaptiveGrade})
  | { kind:'start-bank';sessionId:string;deckIds:string[];mode:BankMode;subjectId?:string;aiFeed?:boolean;guidedReview?:boolean }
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

  if(command.kind==='start-bank'){
    if(!/^[a-f0-9-]{36}$/.test(command.sessionId)||!bankMode(command.mode)||!Array.isArray(command.deckIds)||!command.deckIds.length||saved.length>=20||
      [learning.activeSession,...saved,...sessions].some(row=>isRecord(row)&&row.id===command.sessionId))return {error:'Cannot start this saved review.'};
    const library=readStudyDecks(snapshot);
    if(library.status!=='ready')return {error:'The deck library needs recovery.'};
    const selected=library.decks.filter(deck=>command.deckIds.includes(deck.id));
    if(selected.length!==command.deckIds.length||command.subjectId!==undefined&&selected.some(deck=>deck.subjectId!==command.subjectId))return {error:'Invalid review scope.'};
    const scope={deckIds:command.deckIds,mode:command.mode};
    const queue=command.guidedReview===true?guidedBankSelection(snapshot,scope,now):bankSelection(snapshot,scope,now);
    if(!queue.length)return {error:'No compatible due or unseen saved questions in this scope.'};
    const session={
      id:command.sessionId,reviewSessionId:command.sessionId,scopeDeckIds:command.deckIds.slice(),
      scopeKind:command.deckIds.length===1?'deck':command.subjectId!==undefined?'subject':'all',
      scopeLabel:command.deckIds.length===1?(selected[0]?.topic||'Deck')+' · adaptive review':command.subjectId!==undefined?(selected[0]?.subject||'Subject')+' · adaptive review':'All subjects · adaptive review',
      typeMode:command.mode,status:'paused',stage:'first-pass',round:1,nativeBankFeed:true,...(command.aiFeed===true?{nativeAiFeed:true}:{}),...(command.guidedReview===true?{nativeGuidedFeed:true}:{}),
      startedAt:now,updatedAt:now,lastActivityAt:now,totalAnswered:0,
      queueIds:queue.map(q=>q.id),retryQueueIds:[],index:0,pendingAnswer:'',currentResult:null
    };
    return {snapshot:{...snapshot,flashcardLearning:{...learning,savedSessions:[...saved,session],reviewHistory:history,sessions:[...sessions.slice(-99),session]}}};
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

  if (command.kind === 'advance'||command.kind==='finish-bank') {
    if (entry.raw.currentResult == null) return { error: 'Save a result before advancing.' };
    const end = entry.index + 1 >= entry.queue.length;
    const feed=entry.raw.nativeBankFeed===true;
    if(command.kind==='finish-bank'&&!feed)return {error:'This is not an adaptive review.'};
    const guided=entry.raw.nativeGuidedFeed===true;
    const scope=feed&&end&&!entry.retryQueue.length&&command.kind==='advance'&&bankMode(entry.raw.typeMode)&&Array.isArray(entry.raw.scopeDeckIds)?{deckIds:entry.raw.scopeDeckIds,mode:entry.raw.typeMode}:null;
    const excluded=entry.queue.map(q=>q.id);
    const nextBank=scope?(guided?guidedBankSelection(snapshot,scope,now,excluded):bankSelection(snapshot,scope,now,12,excluded)):[];
    if(command.kind==='advance'&&feed&&entry.raw.nativeAiFeed===true&&end&&!entry.retryQueue.length&&!nextBank.length&&(!guided||guidedGenerationAllowed(snapshot,now)))return {error:'Generate more questions before continuing, or finish this review.'};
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
          ...(!outcome.session.currentResult.correct && entry.raw.nativeAiFeed!==true ? [entry.current.id] : [])])]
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
        const evidence=recordPrepEvidence(snapshot,{subject:subject.key,topic:source.topic.trim().slice(0,150),year:defaultPrepYear(snapshot),score:outcome.question.lastScore,source:'flashcard',prompt:entry.current.question.trim().slice(0,3000),answer:answer.slice(0,3000),type:entry.current.type==='definition'?'recall':'other',mistake:outcome.question.lastScore<passingReviewScore},now);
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

  const active = learning.activeSession === entry.raw;
  const status = completed ? 'completed' : active ? 'active' : 'paused';
  const next = { ...changed, status, updatedAt: now, reviewSessionId };
  const summary = { ...next, ...(completed ? { completedAt: now } : {}), lastActivityAt: now };
  const found = sessions.some(row => isRecord(row) && row.id === entry.id);
  return { snapshot: { ...captured, flashcardDecks: nextDecks, flashcardLearning: {
    ...learning, reviewHistory: nextHistory,
    activeSession: active ? completed ? null : next : learning.activeSession ?? null,
    savedSessions: !active && completed ? saved.filter(row => row !== entry.raw)
      : saved.map(row => row === entry.raw ? next : row),
    sessions: found ? sessions.map(row => isRecord(row) && row.id === entry.id ? { ...row, ...summary } : row)
      : [...sessions.slice(-99), summary]
  } } };
}
