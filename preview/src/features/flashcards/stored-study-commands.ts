import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type StudyMutation } from '../../data/account-study-writer.ts';
import { sameStudyData } from '../../data/study-recovery.ts';
import { readStudyDecks, type StudyCard } from './backup-decks.ts';
import { deckSyncStamp } from './flashcard-commands.ts';
import { decodeGrade } from './short-answer-review.ts';
import { isWritableQuestion, type Grade } from './review-checkpoint.ts';
import { readLegacyReviewSessions } from './legacy-review-sessions.ts';
import { recordFlashcardReview } from './review-outcome.ts';
import { passingReviewScore } from './review-scheduling.ts';
import { canStoreStudyCard, scoreStoredQuestion, studyQuestion, type StoredQuestion, type StudyAnswer } from './stored-study-question.ts';

type Cursor = { sessionId: string; questionId: string };
export type StoredStudyCommand =
  | { kind: 'start'; sessionId: string; deckId: string; cardIds: string[] }
  | {kind:'start-mixed';sessionId:string;deckIds:string[];mode:'due'|'all'}
  | (Cursor & { kind: 'checkpoint' | 'grade'; answer: StudyAnswer })
  | (Cursor & {kind:'grade-ai';value:string;grade:Grade})
  | (Cursor & { kind: 'advance' });

const maxQuestions = 80;
const reviewSessionGap = 6 * 60 * 60 * 1000;

function recallQuestion(card: StudyCard, deckId: string): StoredQuestion {
  const { answer } = card;
  const details = answer.kind === 'timeline' ? {
    type: 'timeline', answer: JSON.stringify(answer.events.map(event => event.label)),
    taskData: { timelineItems: answer.events.map(event => event.label), ordered: true }
  } : answer.kind === 'list' ? {
    type: 'list', answer: answer.items.join('\n'), taskData: { items: answer.items, ordered: answer.ordered }
  } : { type: card.answer.kind === 'term' ? 'definition' : 'short', answer: card.back };
  return {
    ...details, id: crypto.randomUUID(), question: card.front, objective: card.front, dimension: 'recall',
    difficulty: 'recall', sourceRefs: [{ deckId, cardId: card.id }], stagedCardRecall: true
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

function savedAnswer(question: StoredQuestion, answer: StudyAnswer) {
  const model = studyQuestion(question);
  if (answer.kind === 'text' && (model?.kind === 'text' || model?.kind === 'list')
    && typeof answer.value === 'string' && answer.value.length <= 3000) return { pendingAnswer: answer.value };
  if (answer.kind === 'timeline' && model?.kind === 'timeline' && scoreStoredQuestion(question, answer)) {
    return { timelineQuestionId: question.id, timelineOrder: answer.order.slice() };
  }
  return null;
}

export function applyStoredStudyCommand(snapshot: LegacyStudySnapshot, command: StoredStudyCommand): ReturnType<StudyMutation> {
  const existing = readLearning(snapshot);
  const decks: unknown = snapshot.flashcardDecks;
  if (!existing || !Array.isArray(decks)) return { error: 'The study data needs recovery before editing.' };
  const { learning, saved, history, sessions } = existing;
  const now = Date.now();

  if(command.kind==='start-mixed'){
    if(!/^[a-f0-9-]{36}$/.test(command.sessionId)||!Array.isArray(command.deckIds)||!command.deckIds.length||command.deckIds.length>200||new Set(command.deckIds).size!==command.deckIds.length||!['due','all'].includes(command.mode)||saved.length>=20||[learning.activeSession,...saved,...sessions].some(row=>isRecord(row)&&row.id===command.sessionId))return {error:'Choose a valid study scope and fewer than 20 saved sessions.'};
    const library=readStudyDecks(snapshot);
    if(library.status!=='ready')return {error:'Your flashcard library needs review.'};
    const selected=library.decks.filter(d=>command.deckIds.includes(d.id));
    if(selected.length!==command.deckIds.length)return {error:'A selected deck is no longer available.'};
    // Count all stored question IDs, including those outside the selected scope.
    // Ambiguous IDs must never be reused in a resumable queue.
    const counts=new Map<string,number>();
    for(const raw of decks)if(isRecord(raw)&&isRecord(raw.aiQuiz)&&Array.isArray(raw.aiQuiz.questions))for(const q of raw.aiQuiz.questions)if(isRecord(q)&&typeof q.id==='string')counts.set(q.id,(counts.get(q.id)??0)+1);
    type Candidate={deckId:string;question:StoredQuestion;fresh:boolean;priority:number;due:number};
    const groups:Candidate[][]=[];
    for(const deck of selected){
      const raw=decks.find(row=>isRecord(row)&&row.id===deck.id);
      if(!isRecord(raw)||Object.hasOwn(raw,'aiQuiz')&&(!isRecord(raw.aiQuiz)||!Array.isArray(raw.aiQuiz.questions)))return {error:'A selected deck needs recovery before testing.'};
      const bank=isRecord(raw.aiQuiz)&&Array.isArray(raw.aiQuiz.questions)?raw.aiQuiz.questions:[];
      const byCard=new Map<string,StoredQuestion[]>();
      const validCards=new Set(deck.cards.map(c=>c.id));
      for(const row of bank){
        if(!isRecord(row)||typeof row.id!=='string'||counts.get(row.id)!==1||typeof row.question!=='string'||!row.question.trim()||!Array.isArray(row.sourceRefs)||row.sourceRefs.length!==1||!isRecord(row.sourceRefs[0])||row.sourceRefs[0].deckId!==deck.id||typeof row.sourceRefs[0].cardId!=='string'||!validCards.has(row.sourceRefs[0].cardId)||!isWritableQuestion(row))continue;
        const question=row as StoredQuestion;
        if(!studyQuestion(question))continue;
        const cardId=row.sourceRefs[0].cardId,card=deck.cards.find(c=>c.id===cardId)!;
        if(question.stagedCardRecall===true){
          if(!canStoreStudyCard(card))continue;
          const expected=recallQuestion(card,deck.id);
          if(question.question!==expected.question||question.type!==expected.type||question.answer!==expected.answer||!sameStudyData(question.taskData,expected.taskData))continue;
        }
        const list=byCard.get(cardId)??[];list.push(question);byCard.set(cardId,list);
      }
      const group:Candidate[]=[];
      for(const card of deck.cards){
        const known=byCard.get(card.id)??[];
        const rank=(q:StoredQuestion)=>typeof q.dueAt==='number'&&Number.isFinite(q.dueAt)?q.dueAt<=now?0:2:1;
        const sorted=known.slice().sort((a,b)=>rank(a)-rank(b)||Number(a.dueAt??0)-Number(b.dueAt??0)||a.id.localeCompare(b.id));
        const first=sorted[0];
        if(first){
          const priority=rank(first);
          if(command.mode==='due'&&priority===2)continue;
          group.push({deckId:deck.id,question:first,fresh:false,priority,due:typeof first.dueAt==='number'?first.dueAt:0});
        }else if(canStoreStudyCard(card)){
          group.push({deckId:deck.id,question:recallQuestion(card,deck.id),fresh:true,priority:1,due:0});
        }
      }
      group.sort((a,b)=>a.priority-b.priority||a.due-b.due);
      groups.push(group);
    }
    const queue:Candidate[]=[];
    for(const priority of [0,1,2]){
      let pending=groups.map(group=>group.filter(c=>c.priority===priority));
      while(queue.length<maxQuestions&&pending.some(g=>g.length)){
        for(const group of pending){const next=group.shift();if(next&&queue.length<maxQuestions)queue.push(next);}
      }
    }
    if(!queue.length)return {error:'No eligible due or new questions in this scope.'};
    const scopeDeckIds=[...new Set(queue.map(row=>row.deckId))],scopeKind=selected.length===library.decks.length?'all':'subject';
    const subject=selected[0]?.subject??'',scopeLabel=scopeKind==='all'?'All subjects':selected.every(d=>d.subject===subject)&&subject?subject:'Selected decks';
    const session={id:command.sessionId,reviewSessionId:command.sessionId,scopeDeckIds,scopeKind,scopeLabel:scopeLabel+(command.mode==='due'?' · Due and new':' · Mixed practice'),typeMode:'mixed',status:'paused',stage:'first-pass',round:1,startedAt:now,updatedAt:now,lastActivityAt:now,totalAnswered:0,queueIds:queue.map(c=>c.question.id),retryQueueIds:[],index:0,pendingAnswer:'',currentResult:null};
    const nextDecks=decks.map(raw=>{
      if(!isRecord(raw))return raw;
      const additions=queue.filter(row=>row.fresh&&row.deckId===raw.id).map(row=>row.question);
      if(!additions.length)return raw;
      const quiz=isRecord(raw.aiQuiz)?raw.aiQuiz:{},bank=Array.isArray(quiz.questions)?quiz.questions:[];
      return {...raw,_syncUpdatedAt:deckSyncStamp(raw,now),aiQuiz:{...quiz,questions:[...bank,...additions]}};
    });
    return {snapshot:{...snapshot,flashcardDecks:nextDecks,flashcardLearning:{...learning,savedSessions:[...saved,session],reviewHistory:history,sessions:[...sessions.slice(-99),session]}}};
  }

  if (command.kind === 'start') {
    if (!/^[a-f0-9-]{36}$/.test(command.sessionId) || !Array.isArray(command.cardIds)
      || !command.cardIds.length || command.cardIds.length > maxQuestions
      || new Set(command.cardIds).size !== command.cardIds.length || saved.length >= 20
      || [learning.activeSession, ...saved, ...sessions].some(row => isRecord(row) && row.id === command.sessionId)) {
      return { error: 'This session could not be started. Use up to 80 cards and fewer than 20 saved sessions.' };
    }
    const library = readStudyDecks(snapshot);
    const deck = library.status === 'ready' && library.decks.find(row => row.id === command.deckId);
    const raw = decks.find((row: unknown) => isRecord(row) && row.id === command.deckId);
    if (!deck || !isRecord(raw) || (Object.hasOwn(raw, 'aiQuiz')
      && (!isRecord(raw.aiQuiz) || !Array.isArray(raw.aiQuiz.questions)))) return { error: 'This deck needs recovery before testing.' };
    const quiz = isRecord(raw.aiQuiz) ? raw.aiQuiz : {};
    const bank: unknown[] = Array.isArray(quiz.questions) ? quiz.questions : [];
    const cards = new Map(deck.cards.filter(canStoreStudyCard).map(card => [card.id, card]));
    const additions: StoredQuestion[] = [];
    const ids: string[] = [];
    for (const id of command.cardIds) {
      const card = cards.get(id);
      if (!card) return { error: 'A card in this selection is unavailable for saved practice.' };
      const question = recallQuestion(card, deck.id);
      const prior = bank.find((row: unknown) => isRecord(row) && row.stagedCardRecall === true && typeof row.id === 'string'
        && row.question === question.question && row.type === question.type && row.answer === question.answer
        && sameStudyData(row.taskData, question.taskData) && sameStudyData(row.sourceRefs, question.sourceRefs));
      if (isRecord(prior) && typeof prior.id === 'string') ids.push(prior.id);
      else {
        additions.push(question);
        ids.push(question.id);
      }
    }
    const session = {
      id: command.sessionId, reviewSessionId: command.sessionId, scopeDeckIds: [deck.id], scopeKind: 'deck',
      scopeLabel: deck.topic, typeMode: 'mixed', status: 'paused', stage: 'first-pass', round: 1,
      startedAt: now, updatedAt: now, lastActivityAt: now, totalAnswered: 0,
      queueIds: ids, retryQueueIds: [], index: 0, pendingAnswer: '', currentResult: null
    };
    return { snapshot: {
      ...snapshot,
      flashcardDecks: additions.length ? decks.map((row: unknown) => row === raw
        ? { ...raw, _syncUpdatedAt: deckSyncStamp(raw, now), aiQuiz: { ...quiz, questions: [...bank, ...additions] } } : row) : decks,
      flashcardLearning: { ...learning, savedSessions: [...saved, session], reviewHistory: history,
        sessions: [...sessions.slice(-99), session] }
    } };
  }

  const read = readLegacyReviewSessions(snapshot);
  const entry = read.status === 'ready' && read.entries.find(row => row.status === 'ready' && row.id === command.sessionId);
  if (!entry || entry.status !== 'ready' || entry.current.id !== command.questionId || !studyQuestion(entry.current)) {
    return { error: 'This saved question could not be matched to the current session.' };
  }
  const lastActivity = entry.raw.updatedAt ?? entry.raw.startedAt;
  const reviewSessionId = typeof lastActivity === 'number' && now - lastActivity > reviewSessionGap
    ? 'rev_' + crypto.randomUUID() : entry.reviewSessionId;
  let changed: Readonly<Record<string, unknown>> = entry.raw;
  let nextDecks: unknown[] = decks;
  let nextHistory = history;
  let completed = false;

  if (command.kind === 'advance') {
    if (entry.raw.currentResult == null) return { error: 'Save a result before advancing.' };
    const end = entry.index + 1 >= entry.queue.length;
    completed = end && !entry.retryQueue.length;
    changed = { ...entry.raw, currentResult: null, pendingAnswer: '',
      timelineOrder: [], timelineQuestionId: null, diagramLabelAnswers: [], diagramDescription: '',
      diagramAnswerBoard: null, diagramAnswerBoardQuestionId: null,
      ...(end ? {
        queueIds: entry.retryQueue.map(question => question.id), index: 0, retryQueueIds: [],
        stage: 'retry', round: typeof entry.raw.round === 'number' ? entry.raw.round + 1 : 2
      } : { index: entry.index + 1 })
    };
  } else {
    if (entry.raw.currentResult != null) return { error: 'This question already has a saved result.' };
    const answer:StudyAnswer=command.kind==='grade-ai'?{kind:'text',value:command.value}:command.answer;
    const response = savedAnswer(entry.current,answer);
    if (command.kind === 'checkpoint') {
      if (!response) return { error: 'This response could not be saved.' };
      changed = { ...entry.raw, ...response };
    } else {
      const ai=command.kind==='grade-ai'?decodeGrade(command.grade):undefined;
      const model=studyQuestion(entry.current);
      const score=command.kind==='grade-ai'?(ai&&model?.kind==='text'&&(entry.current.type==null||entry.current.type==='short'||entry.current.type==='definition')&&command.value.trim()&&command.value.length<=3000?{score:ai.score,value:command.value,missing:ai.missing,feedback:ai.feedback,selected:undefined}:null):scoreStoredQuestion(entry.current,answer);
      if (!score || !isWritableQuestion(entry.current)) return { error: 'This response could not be scored.' };
      const outcome = recordFlashcardReview(entry.current, {
        ...entry.raw, id: entry.id, reviewSessionId, scopeLabel: entry.label,
        scopeKind: typeof entry.raw.scopeKind === 'string' ? entry.raw.scopeKind : 'all',
        totalAnswered: typeof entry.raw.totalAnswered === 'number' ? entry.raw.totalAnswered : 0
      }, history, { score: score.score, missing: score.missing, ...(ai?{feedback:ai.feedback}:{}), now, entryId: crypto.randomUUID() });
      changed = { ...outcome.session, ...response, pendingAnswer: score.value,
        currentResult: { ...outcome.session.currentResult, ...(score.selected ? { selected: score.selected } : {}) },
        retryQueueIds: [...new Set([...entry.retryQueue.map(question => question.id).filter(id => id !== entry.current.id),
          ...(score.score < passingReviewScore ? [entry.current.id] : [])])]
      };
      nextHistory = outcome.history;
      nextDecks = decks.map((deck: unknown) => {
        if (!isRecord(deck) || !isRecord(deck.aiQuiz) || !Array.isArray(deck.aiQuiz.questions)
          || !deck.aiQuiz.questions.includes(entry.current)) return deck;
        return { ...deck, _syncUpdatedAt: deckSyncStamp(deck, now), aiQuiz: { ...deck.aiQuiz, questions: deck.aiQuiz.questions.map((question: unknown) =>
          question === entry.current ? outcome.question : question) } };
      });
    }
  }

  const active = learning.activeSession === entry.raw;
  const status = completed ? 'completed' : active ? 'active' : 'paused';
  const next = { ...changed, status, updatedAt: now, reviewSessionId };
  const summary = { ...next, ...(completed ? { completedAt: now } : {}), lastActivityAt: now };
  const found = sessions.some(row => isRecord(row) && row.id === entry.id);
  return { snapshot: { ...snapshot, flashcardDecks: nextDecks, flashcardLearning: {
    ...learning, reviewHistory: nextHistory,
    activeSession: active ? completed ? null : next : learning.activeSession ?? null,
    savedSessions: !active && completed ? saved.filter(row => row !== entry.raw)
      : saved.map(row => row === entry.raw ? next : row),
    sessions: found ? sessions.map(row => isRecord(row) && row.id === entry.id ? { ...row, ...summary } : row)
      : [...sessions.slice(-99), summary]
  } } };
}
