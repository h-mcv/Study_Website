import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { readLegacyFlashcardLibrary } from './legacy-library.ts';
import {sourceContentIndex,questionSourceCurrent} from '../learning/question-source-version.ts';

type Question = Readonly<Record<string, unknown>> & { id: string; question: string };
type SavedSession = {
  id: string;
  label: string;
  raw: Readonly<Record<string, unknown>>;
};
export type ReadySavedReview = SavedSession & {
  status: 'ready';
  reviewSessionId: string;
  queue: Question[];
  retryQueue: Question[];
  index: number;
  current: Question;
  pendingAnswer: string;
};
type RecoveryReason = 'invalid-session' | 'duplicate-session' | 'missing-deck'
  | 'unavailable-question' | 'invalid-position' | 'unlinked-answer';
type SessionEntry =
  | { status: 'recovery-needed'; reason: RecoveryReason; raw: unknown; label?: string }
  | (SavedSession & { status: 'awaiting-questions' })
  | ReadySavedReview;

type SessionRead =
  | { status: 'missing' }
  | { status: 'invalid'; raw: unknown }
  | { status: 'ready'; entries: SessionEntry[] };

function isId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function readIds(value: unknown): string[] | null {
  return Array.isArray(value) && value.every(isId) ? value : null;
}

function isQuestion(value: unknown): value is Question {
  return isRecord(value) && isId(value.id) && typeof value.question === 'string' && value.question.trim() !== '';
}

export function buildQuestionIndex(snapshot: LegacyStudySnapshot) {
  const library = readLegacyFlashcardLibrary(snapshot);
  const cardsByDeck = new Map<string, Set<string>>();
  const tombstones = snapshot.flashcardDeckTombstones;
  if (library.status === 'ready') {
    for (const deck of library.decks) {
      if (deck.status !== 'identified' || deck.raw._flashcardCardsMissing
        || (isRecord(tombstones) && Object.hasOwn(tombstones, deck.raw.id))) continue;
      const cardIds = deck.cards.flatMap(card => card.status === 'identified' ? [card.raw.id] : []);
      cardsByDeck.set(deck.raw.id, new Set(cardIds));
    }
  }

  const versions=sourceContentIndex(snapshot);
  const questions = new Map<string, Question | null>();
  const decks: unknown[] = Array.isArray(snapshot.flashcardDecks) ? snapshot.flashcardDecks : [];
  for (const deck of decks) {
    if (!isRecord(deck) || !isRecord(deck.aiQuiz) || !Array.isArray(deck.aiQuiz.questions)) continue;
    for (const row of deck.aiQuiz.questions as unknown[]) {
      if (!isRecord(row) || !isId(row.id)) continue;
      const linked = isId(deck.id) && cardsByDeck.has(deck.id)
        && Array.isArray(row.sourceRefs) && row.sourceRefs.length > 0
        && row.sourceRefs.every(ref => isRecord(ref) && isId(ref.deckId) && isId(ref.cardId)
          && cardsByDeck.get(ref.deckId)?.has(ref.cardId));
      questions.set(row.id, !questions.has(row.id) && linked && isQuestion(row)&&questionSourceCurrent(row,versions) ? row : null);
    }
  }
  return { cardsByDeck, questions };
}

function readQueue(ids: string[], questions: Map<string, Question | null>): Question[] | null {
  const queue: Question[] = [];
  for (const id of ids) {
    const question = questions.get(id);
    if (!question) return null;
    queue.push(question);
  }
  return queue;
}

function readSession(
  raw: unknown,
  duplicated: Set<string>,
  { cardsByDeck, questions }: ReturnType<typeof buildQuestionIndex>
): SessionEntry {
  if (!isRecord(raw) || !isId(raw.id)) return { status: 'recovery-needed', reason: 'invalid-session', raw };
  const label = typeof raw.scopeLabel === 'string' && raw.scopeLabel.trim() ? raw.scopeLabel : 'Flashcards';
  const recovery = (reason: RecoveryReason): SessionEntry => ({ status: 'recovery-needed', reason, raw, label });
  if (duplicated.has(raw.id)) return recovery('duplicate-session');
  if (raw.status != null && raw.status !== 'active' && raw.status !== 'paused') return recovery('invalid-session');
  const scope = readIds(raw.scopeDeckIds);
  const queueIds = readIds(raw.queueIds ?? []);
  const retryIds = readIds(raw.retryQueueIds ?? []);
  if (!scope?.length || !queueIds || !retryIds
    || (raw.pendingAnswer != null && typeof raw.pendingAnswer !== 'string')) return recovery('invalid-session');
  if (scope.some(id => !cardsByDeck.has(id))) return recovery('missing-deck');

  const queue = readQueue(queueIds, questions);
  const retryQueue = readQueue(retryIds, questions);
  if (!queue || !retryQueue) return recovery('unavailable-question');
  const index = raw.index ?? 0;
  if (typeof index !== 'number' || !Number.isSafeInteger(index) || index < 0
    || index >= Math.max(1, queue.length)) return recovery('invalid-position');

  const saved = { id: raw.id, label, raw };
  const pendingAnswer = typeof raw.pendingAnswer === 'string' ? raw.pendingAnswer : '';
  const current = queue[index];
  if (!current) {
    if (pendingAnswer || raw.currentResult != null || raw.diagramAnswerBoard != null
      || raw.diagramDescription || (Array.isArray(raw.diagramLabelAnswers) && raw.diagramLabelAnswers.length)) {
      return recovery('unlinked-answer');
    }
    return { status: 'awaiting-questions', ...saved };
  }

  if (raw.diagramAnswerBoard != null && raw.diagramAnswerBoardQuestionId !== current.id) {
    return recovery('unlinked-answer');
  }
  return {
    status: 'ready', ...saved, current, queue, retryQueue, index, pendingAnswer,
    reviewSessionId: isId(raw.reviewSessionId) ? raw.reviewSessionId : raw.id
  };
}

/** Rebuild the saved question sequence without editing, grading or advancing it. */
export function readLegacyReviewSessions(snapshot: LegacyStudySnapshot): SessionRead {
  const learning = snapshot.flashcardLearning;
  if (!Object.hasOwn(snapshot, 'flashcardLearning')) return { status: 'missing' };
  if (!isRecord(learning)) return { status: 'invalid', raw: learning };
  const active = learning.activeSession;
  const paused: unknown[] = Array.isArray(learning.savedSessions) ? learning.savedSessions : [];
  const activeId = isRecord(active) && isId(active.id) ? active.id : null;
  const records = active == null ? paused : [
    active, ...paused.filter(row => activeId === null || !isRecord(row) || row.id !== activeId)
  ];
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const row of records) {
    if (!isRecord(row) || !isId(row.id)) continue;
    if (seen.has(row.id)) duplicates.add(row.id);
    seen.add(row.id);
  }
  const entries: SessionEntry[] = [];
  if (records.length) {
    const index = buildQuestionIndex(snapshot);
    for (const row of records) entries.push(readSession(row, duplicates, index));
  }
  if (learning.savedSessions != null && !Array.isArray(learning.savedSessions)) {
    entries.push({ status: 'recovery-needed', reason: 'invalid-session', raw: learning.savedSessions });
  }
  return { status: 'ready', entries };
}
