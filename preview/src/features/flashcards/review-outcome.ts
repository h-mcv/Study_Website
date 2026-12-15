import type {WorkingResult} from './working-recall.ts';
import type {AlgebraResult} from './algebra-recall.ts';
import type {NumericResult} from './numeric-recall.ts';
import { createReviewEvidence, type MarkingOrigin } from '../learning/evidence-contract.ts';
import { type CurriculumBinding } from '../learning/curriculum-binding.ts';
import { passingReviewScore, scheduleFlashcardReview, type ReviewSchedule, type ReviewAttempt } from './review-scheduling.ts';

type QuestionSource = Readonly<{ deckId: string; cardId: string }>;
export type ReviewQuestion = ReviewSchedule & {
  id: string;
  type?: string;
  dimension?: string;
  difficulty?: string;
  sourceRefs?: readonly QuestionSource[];
  curriculumRefs?: readonly string[];
};
type ReviewSession = {
  id: string;
  reviewSessionId?: string;
  scopeKind?: string;
  scopeLabel?: string;
  totalAnswered?: number;
};

const historyLimit = 2500;

function questionDimension(question: ReviewQuestion) {
  const { dimension, difficulty } = question;
  if (dimension === 'recall' || dimension === 'understanding' || dimension === 'application') return dimension;
  if (difficulty === 'application') return 'application';
  return difficulty === 'analysis' ? 'understanding' : 'recall';
}

/** Apply an already graded answer to the legacy question, session and history shapes. */
export function recordFlashcardReview<Q extends ReviewQuestion, S extends ReviewSession>(
  question: Q,
  session: S,
  history: readonly unknown[],
  attempt: Omit<ReviewAttempt, 'reviewSessionId'> & { entryId: string; markingOrigin?: MarkingOrigin; curriculumBinding?: CurriculumBinding; responseMs?:number;numericResult?:Exclude<NumericResult,'unsupported'>;algebraResult?:Exclude<AlgebraResult,'unsupported'>;workingResult?:WorkingResult[] }
) {
  const reviewSessionId = session.reviewSessionId || session.id;
  const firstAttempt = question.lastSessionId !== reviewSessionId || (!question.failedThisSession && !question.correctThisSession);
  const evidence = attempt.markingOrigin ? createReviewEvidence(question, attempt.markingOrigin, firstAttempt, reviewSessionId, attempt.responseMs) : null;
  const updatedQuestion = scheduleFlashcardReview(question, {
    ...attempt, reviewSessionId
  });
  const score = updatedQuestion.lastScore;
  const correct = score >= (attempt.requireFullScore?1:passingReviewScore);
  const missing = updatedQuestion.lastMissing;
  const updatedSession = {
    ...session,
    totalAnswered: (session.totalAnswered || 0) + 1,
    currentResult: { correct, score, feedback: attempt.feedback || (correct ? 'Correct.' : 'Review this one again.'), missing, ...(evidence?.marking==='matching'&&attempt.workingResult?{workingResults:attempt.workingResult}:{}) }
  };
  const entry = {
    id: attempt.entryId,
    questionId: question.id,
    sessionId: session.id,
    at: attempt.now,
    score,
    correct,
    ...(attempt.markingOrigin?{learningNewQuestion:question.dueAt==null&&question.lastReviewed==null&&(question.attempts==null||question.attempts===0)}:{}),
    type: question.type || 'short',
    dimension: questionDimension(question),
    sourceRefs: (question.sourceRefs || []).map(({ deckId, cardId }) => ({ deckId, cardId })),
    ...(Array.isArray(question.curriculumRefs)&&question.curriculumRefs.every(id=>typeof id==='string'&&id.trim())?{curriculumRefs:[...new Set(question.curriculumRefs)]}:{}),
    ...(evidence?.marking==='matching'&&attempt.numericResult&&['correct','wrong-value','wrong-unit'].includes(attempt.numericResult)&&score===Number(attempt.numericResult==='correct')?{learningNumericResultV1:{version:1,result:attempt.numericResult}}:{}),
    ...(evidence?.marking==='matching'&&attempt.algebraResult&&['correct','non-equivalent','missing-solutions','extra-solutions','mixed-solutions','wrong-form'].includes(attempt.algebraResult)&&score===Number(attempt.algebraResult==='correct')?{learningAlgebraResultV1:{version:1,result:attempt.algebraResult}}:{}),
    ...(evidence?.marking==='matching'&&Array.isArray(attempt.workingResult)&&attempt.workingResult.length>=2&&attempt.workingResult.length<=6&&attempt.workingResult.every(r=>r==='correct'||r==='incorrect'||r==='omitted')?{learningWorkingResultV1:{version:1,results:attempt.workingResult}}:{}),
    ...(evidence ? { learningEvidence: evidence, ...(attempt.curriculumBinding ? { learningCurriculum: attempt.curriculumBinding } : {}) } : {}),
    scopeKind: session.scopeKind || 'all',
    scopeLabel: session.scopeLabel || 'Flashcards',
    missing
  };
  return { question: updatedQuestion, session: updatedSession, history: [...history.slice(1 - historyLimit), entry] };
}
