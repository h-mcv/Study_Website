import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type StudyMutation } from '../../data/account-study-writer.ts';
import { sameStudyData } from '../../data/study-recovery.ts';
import { readStudyDecks, type StudyCard } from './backup-decks.ts';
import { deckSyncStamp } from './flashcard-commands.ts';
import { isWritableQuestion } from './review-checkpoint.ts';
import { readLegacyReviewSessions } from './legacy-review-sessions.ts';
import { recordFlashcardReview } from './review-outcome.ts';
import { passingReviewScore } from './review-scheduling.ts';
import { canStoreStudyCard, scoreStoredQuestion, studyQuestion, type StoredQuestion, type StudyAnswer } from './stored-study-question.ts';

type Cursor = { sessionId: string; questionId: string };
export type StoredStudyCommand =
  | { kind: 'start'; sessionId: string; deckId: string; cardIds: string[] }
  | (Cursor & { kind: 'checkpoint' | 'grade'; answer: StudyAnswer })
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
    const response = savedAnswer(entry.current, command.answer);
    if (command.kind === 'checkpoint') {
      if (!response) return { error: 'This response could not be saved.' };
      changed = { ...entry.raw, ...response };
    } else {
      const score = scoreStoredQuestion(entry.current, command.answer);
      if (!score || !isWritableQuestion(entry.current)) return { error: 'This response could not be scored.' };
      const outcome = recordFlashcardReview(entry.current, {
        ...entry.raw, id: entry.id, reviewSessionId, scopeLabel: entry.label,
        scopeKind: typeof entry.raw.scopeKind === 'string' ? entry.raw.scopeKind : 'all',
        totalAnswered: typeof entry.raw.totalAnswered === 'number' ? entry.raw.totalAnswered : 0
      }, history, { score: score.score, missing: score.missing, now, entryId: crypto.randomUUID() });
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
