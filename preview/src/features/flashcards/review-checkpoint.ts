import { isRecord } from '../../data/legacy-snapshot.ts';
import { type StudySessionState } from '../../data/study-session.ts';
import { writeStudySnapshot, type StudyStateWriteClient, type StudyStateWriteReceipt } from '../../data/study-state-write.ts';
import { hasCompatibleLocalBaseline } from '../../data/study-write-baseline.ts';
import { readLegacyReviewSessions } from './legacy-review-sessions.ts';
import { recordFlashcardReview, type ReviewQuestion } from './review-outcome.ts';

export type Checkpoint = Readonly<{
  entryId: string;
  question: Readonly<Record<string, unknown>>;
  pendingAnswer: string;
}>;
export type Grade = { score: number; feedback: string; missing: string[] };
type Blocked = { status: 'blocked'; reason: 'session' | 'cloud' | 'cursor' | 'local' | 'reload' | 'grade' };
type Account = Extract<StudySessionState, { status: 'account' }>;
type Cloud = Extract<Account['cloud'], { status: 'ready' }>;

const numericFields = ['attempts', 'successfulSessionStreak', 'correctSessionCount', 'intervalDays', 'ease', 'lapses'];
const textFields = ['lastSessionId', 'type', 'dimension', 'difficulty'];

function isWritableQuestion(record: Readonly<Record<string, unknown>>): record is ReviewQuestion {
  // The resume reader has already checked the complete source reference list.
  return typeof record.id === 'string'
    && numericFields.every(field => record[field] === undefined || Number.isFinite(record[field]))
    && textFields.every(field => record[field] == null || typeof record[field] === 'string')
    && ['failedThisSession', 'correctThisSession'].every(field =>
      record[field] === undefined || typeof record[field] === 'boolean');
}

function validGrade(grade: Grade) {
  return isRecord(grade) && Number.isFinite(grade.score) && grade.score >= 0 && grade.score <= 1
    && typeof grade.feedback === 'string' && Array.isArray(grade.missing)
    && grade.missing.every(item => typeof item === 'string');
}

/** Save one reviewed answer against its verified cloud revision and original cursor. */
export function createReviewCheckpoint(
  client: StudyStateWriteClient,
  session: { getSnapshot(): StudySessionState },
  storage: Pick<Storage, 'getItem'>
) {
  const prepared = new WeakMap<Checkpoint, {
    accountId: string; cloud: Cloud; sessionId: string; cursor: string; question: string;
  }>();
  const submitted = new WeakSet<Cloud>();
  const currentAccountMatches = ({ accountId, cloud }: { accountId: string; cloud: Cloud }) => {
    const state = session.getSnapshot();
    return state.status === 'account' && state.accountId === accountId && state.cloud === cloud;
  };
  return {
    canUseCheckpoint(checkpoint: Checkpoint) {
      const initial = prepared.get(checkpoint);
      return !!initial && !submitted.has(initial.cloud) && currentAccountMatches(initial);
    },

    prepare(sessionId: string): Blocked | { status: 'ready'; checkpoint: Checkpoint } {
      const state = session.getSnapshot();
      if (state.status !== 'account') return { status: 'blocked', reason: 'session' };
      const { cloud, accountId } = state;
      if (cloud.status !== 'ready' || cloud.ownerId !== accountId) return { status: 'blocked', reason: 'cloud' };
      if (submitted.has(cloud)) return { status: 'blocked', reason: 'reload' };
      const saved = readLegacyReviewSessions(cloud.snapshot);
      const entry = saved.status === 'ready' && saved.entries.find(row => row.status === 'ready' && row.id === sessionId);
      if (!entry || entry.status !== 'ready' || entry.raw.currentResult != null) {
        return { status: 'blocked', reason: 'cursor' };
      }
      const checkpoint = Object.freeze({
        entryId: crypto.randomUUID(), question: structuredClone(entry.current), pendingAnswer: entry.pendingAnswer
      });
      prepared.set(checkpoint, {
        accountId, cloud, sessionId, cursor: JSON.stringify(entry.raw), question: JSON.stringify(entry.current)
      });
      return { status: 'ready', checkpoint };
    },

    async save(checkpoint: Checkpoint, grade: Grade): Promise<Blocked | StudyStateWriteReceipt> {
      if (!validGrade(grade)) return { status: 'blocked', reason: 'grade' };
      const initial = prepared.get(checkpoint);
      if (!initial) return { status: 'blocked', reason: 'cursor' };
      const { accountId, cloud, sessionId } = initial;
      const isCurrent = () => currentAccountMatches(initial);
      if (!isCurrent()) return { status: 'superseded' };
      if (submitted.has(cloud)) return { status: 'blocked', reason: 'reload' };
      if (!hasCompatibleLocalBaseline(storage, accountId, cloud.revision)) {
        return { status: 'blocked', reason: 'local' };
      }

      const { snapshot } = cloud;
      const saved = readLegacyReviewSessions(snapshot);
      const entry = saved.status === 'ready' && saved.entries.find(row => row.status === 'ready' && row.id === sessionId);
      const learning = snapshot.flashcardLearning;
      const decks: unknown = snapshot.flashcardDecks;
      if (!entry || entry.status !== 'ready' || entry.raw.currentResult != null
        || JSON.stringify(entry.raw) !== initial.cursor || JSON.stringify(entry.current) !== initial.question
        || !isWritableQuestion(entry.current)
        || !isRecord(learning) || !Array.isArray(learning.reviewHistory) || !Array.isArray(decks)) {
        return { status: 'blocked', reason: 'cursor' };
      }

      const now = Date.now();
      const outcome = recordFlashcardReview(entry.current, {
        ...entry.raw,
        id: entry.id,
        reviewSessionId: entry.reviewSessionId,
        scopeLabel: entry.label,
        scopeKind: typeof entry.raw.scopeKind === 'string' ? entry.raw.scopeKind : 'all',
        totalAnswered: typeof entry.raw.totalAnswered === 'number' ? entry.raw.totalAnswered : 0
      }, learning.reviewHistory, { ...grade, now, entryId: checkpoint.entryId });

      const sessionUpdate = { ...outcome.session, updatedAt: now };
      const nextLearning: Record<string, unknown> = { ...learning, reviewHistory: outcome.history };
      if (learning.activeSession === entry.raw) nextLearning.activeSession = sessionUpdate;
      else if (Array.isArray(learning.savedSessions)) {
        nextLearning.savedSessions = learning.savedSessions.map(row => row === entry.raw ? sessionUpdate : row);
      }
      if (Array.isArray(learning.sessions)) {
        nextLearning.sessions = learning.sessions.map(row => isRecord(row) && row.id === sessionId
          ? { ...row, totalAnswered: outcome.session.totalAnswered, lastActivityAt: now }
          : row);
      }
      const nextDecks = decks.map((deck: unknown) => {
        if (!isRecord(deck) || !isRecord(deck.aiQuiz) || !Array.isArray(deck.aiQuiz.questions)
          || !deck.aiQuiz.questions.includes(entry.current)) return deck;
        const questions = deck.aiQuiz.questions.map(question => question === entry.current ? outcome.question : question);
        return { ...deck, aiQuiz: { ...deck.aiQuiz, questions } };
      });

      submitted.add(cloud);
      return writeStudySnapshot(client, accountId, { ...snapshot, flashcardDecks: nextDecks, flashcardLearning: nextLearning },
        cloud.revision, isCurrent);
    }
  };
}
