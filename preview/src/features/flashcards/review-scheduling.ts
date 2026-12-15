export type ReviewSchedule = {
  lastSessionId?: string | null;
  failedThisSession?: boolean;
  correctThisSession?: boolean;
  attempts?: number;
  lastReviewed?: number | null;
  lastScore?: number;
  lastFeedback?: string;
  lastMissing?: string[];
  weaknessTags?: string[];
  successfulSessionStreak?: number;
  correctSessionCount?: number;
  streak?: number;
  intervalDays?: number;
  ease?: number;
  dueAt?: number | null;
  lastSuccessfulSession?: number | null;
  reps?: number;
  lapses?: number;
  mastered?: boolean;
  struggling?: boolean;
};

export type ReviewAttempt = {
  reviewSessionId: string;
  now: number;
  score: unknown;
  feedback?: unknown;
  missing?: unknown;
  requireFullScore?:boolean;
};

const dayMs = 86_400_000;
const minuteMs = 60_000;
export const passingReviewScore = 0.85;

function nextInterval(intervalDays: number | undefined, ease: number | undefined, score: number) {
  const clampedEase = Math.max(1.3, Math.min(3.2, Number(ease) || 2.5));
  const quality = score >= 0.97 ? 1.1 : score >= 0.92 ? 1 : 0.9;
  const factor = Math.max(1.7, Math.min(2.6, clampedEase * 0.85)) * quality;
  return Math.min(180, Math.max(7, Math.round((intervalDays || 3) * factor)));
}

/** Reproduce the legacy per-question transition over an existing question. */
export function scheduleFlashcardReview<T extends ReviewSchedule>(
  question: T,
  attempt: ReviewAttempt
): Omit<T, keyof ReviewSchedule> & ReviewSchedule & { lastScore: number; lastMissing: string[] } {
  const { reviewSessionId, now, feedback, missing } = attempt;
  const score = Math.max(0, Math.min(1, Number(attempt.score) || 0));
  const correct = score >= (attempt.requireFullScore?1:passingReviewScore);
  const lastMissing = Array.isArray(missing) ? missing.map(item => String(item)).filter(Boolean).slice(0, 10) : [];
  const scheduled = { ...question, lastScore: score, lastMissing };
  if (scheduled.lastSessionId !== reviewSessionId) {
    scheduled.lastSessionId = reviewSessionId;
    scheduled.failedThisSession = false;
    scheduled.correctThisSession = false;
  }
  const firstAttempt = !scheduled.failedThisSession && !scheduled.correctThisSession;
  scheduled.attempts = (scheduled.attempts || 0) + 1;
  scheduled.lastReviewed = now;
  scheduled.lastFeedback = String(feedback || '').slice(0, 500);
  scheduled.weaknessTags = correct ? [] : scheduled.lastMissing.slice();

  if (correct) {
    scheduled.correctThisSession = true;
    if (firstAttempt) {
      const streak = (scheduled.successfulSessionStreak || 0) + 1;
      scheduled.successfulSessionStreak = streak;
      scheduled.correctSessionCount = (scheduled.correctSessionCount || 0) + 1;
      scheduled.streak = streak;
      if (streak === 1) scheduled.intervalDays = 1;
      else if (streak === 2) scheduled.intervalDays = 3;
      else scheduled.intervalDays = nextInterval(scheduled.intervalDays, scheduled.ease, score);

      if (score >= 0.97) scheduled.ease = Math.min(3.2, (scheduled.ease || 2.5) + 0.08);
      else if (score < 0.92) scheduled.ease = Math.max(1.3, (scheduled.ease || 2.5) - 0.03);
      scheduled.lastSuccessfulSession = now;
    } else {
      scheduled.intervalDays = Math.max(1, scheduled.intervalDays || 1);
    }
    scheduled.dueAt = now + scheduled.intervalDays * dayMs;
    scheduled.reps = scheduled.successfulSessionStreak || 0;
  } else {
    scheduled.failedThisSession = true;
    scheduled.successfulSessionStreak = 0;
    scheduled.streak = 0;
    scheduled.reps = 0;
    scheduled.ease = Math.max(1.3, (scheduled.ease || 2.5) - (score < 0.5 ? 0.2 : 0.12));
    scheduled.intervalDays = 0;
    scheduled.dueAt = now + (score < 0.5 ? 5 : 15) * minuteMs;
    scheduled.lapses = (scheduled.lapses || 0) + 1;
  }

  const streak = scheduled.successfulSessionStreak || 0;
  scheduled.mastered = Number(streak) >= 3 && Number(scheduled.intervalDays || 0) >= 7;
  scheduled.struggling = (scheduled.lapses || 0) >= 2 || (scheduled.attempts >= 2 && streak === 0);
  return scheduled;
}


/** One shared guard for guided scheduling and its optional legacy evidence export. */
export function isSpacedFirstReview(before:ReviewSchedule & {id?:string},attempt:Pick<ReviewAttempt,'reviewSessionId'|'now'>,marking:'matching'|'ai'|'self'){
 const first=before.lastSessionId!==attempt.reviewSessionId||(!before.failedThisSession&&!before.correctThisSession);
 const spaced=before.lastReviewed==null||Number.isSafeInteger(before.lastReviewed)&&attempt.now-before.lastReviewed>=dayMs;
 return first&&spaced&&marking!=='self';
}

/** Guided review uses the existing interval formula only on a spaced first
 * response. A successful correction, self-grade or early restart is practice,
 * not another independent success. Retain a previously earned longer due date; a due item corrected
 * successfully returns tomorrow. Failure requests relearning.
 * No existing question is migrated, and manual legacy review is unchanged. */
export function guidedReviewSchedule<U extends ReviewSchedule>(before:ReviewSchedule & {id?:string},scheduled:U,attempt:ReviewAttempt,marking:'matching'|'ai'|'self'){
 if(isSpacedFirstReview(before,attempt,marking))return scheduled;
 const correct=Number(attempt.score)>=(attempt.requireFullScore?1:passingReviewScore);
 // A failed attempt can trigger corrective practice but repeated failures
 // must not repeatedly count as independent lapses or reduce ease.
 const priorDue=typeof before.dueAt==='number'&&Number.isSafeInteger(before.dueAt)&&before.dueAt>=0?before.dueAt:null;
 const priorStreak=Math.max(0,before.successfulSessionStreak??0);
 // Corrective practice may move a due item to tomorrow, but must not
 // extend a previously earned longer due date. Retain the old interval
 // parameter if that longer schedule is still outstanding.
 const retainLonger=correct&&priorDue!==null&&priorDue>attempt.now+dayMs;
 const due=correct?(retainLonger?priorDue:attempt.now+dayMs):scheduled.dueAt;
 return {...scheduled,
  successfulSessionStreak:correct?priorStreak:0,
  correctSessionCount:before.correctSessionCount??0,
  streak:correct?priorStreak:0,reps:correct?priorStreak:0,
  intervalDays:correct?(retainLonger?before.intervalDays??1:1):0,
  ease:before.ease??2.5,lapses:before.lapses??0,
  lastSuccessfulSession:before.lastSuccessfulSession??null,
  dueAt:due,mastered:retainLonger&&before.mastered===true,
  struggling:before.struggling===true||(!correct&&priorStreak===0)
 };
}
