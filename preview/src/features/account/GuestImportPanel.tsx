import { useId, useState, useSyncExternalStore } from 'react';
import { type createStudyGuestImport } from '../../data/study-guest-import.ts';
import { type createStudySession, type GuestStudyReview } from '../../data/study-session.ts';
import { readLegacyFlashcardLibrary } from '../flashcards/legacy-library.ts';

type Props = {
  session: ReturnType<typeof createStudySession>;
  importer: ReturnType<typeof createStudyGuestImport>;
};

type Result = Awaited<ReturnType<Props['importer']['confirm']>>;

function importMessage(result: Result) {
  switch (result.status) {
    case 'saved': return 'Guest work copied. Your browser copy is still available.';
    case 'conflict': return 'This account received saved work during import. Refresh to see the current account data.';
    case 'unconfirmed': return 'The import could not be confirmed. Refresh to check the account copy.';
    case 'superseded': return 'The session changed during import. Refresh to check the account copy.';
    case 'blocked': return result.reason === 'source'
      ? 'The browser copy changed. Review it again before importing.'
      : 'Import is unavailable. Refresh to check the account data.';
  }
}

export function GuestImportPanel({ session, importer }: Props) {
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const titleId = useId();
  const [attempt, setAttempt] = useState<{ review: GuestStudyReview; result: Result | null } | null>(null);
  if (state.status !== 'account' || state.local.status !== 'guest-import-required') return null;

  const review = state.guestReview;
  const currentAttempt = attempt?.review === review ? attempt : null;
  const saving = currentAttempt !== null && currentAttempt.result === null;
  const result = currentAttempt?.result ?? null;
  const canReviewAgain = result?.status === 'blocked' && result.reason === 'source';
  const library = review ? readLegacyFlashcardLibrary(review.snapshot) : null;

  async function confirm(currentReview: GuestStudyReview) {
    setAttempt({ review: currentReview, result: null });
    const result = await importer.confirm(currentReview);
    setAttempt(previous => previous?.review === currentReview ? { review: currentReview, result } : previous);
  }

  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId}>Guest work on this browser</h2>
      {state.cloud.status === 'ready' && <p>This account already has saved work. Your browser copy is still available.</p>}
      {state.cloud.status !== 'ready' && state.cloud.status !== 'absent' && (
        <p>Refresh to check account data before importing.</p>
      )}
      {!review && <button type="button" onClick={session.reviewGuestWork}>Review guest work</button>}
      {review && (
        <>
          {library?.status === 'ready' && (
            <p>{library.decks.length} flashcard deck records in this copy.</p>
          )}
          <details>
            <summary>View the browser copy</summary>
            <pre>{JSON.stringify(review.snapshot, null, 2)}</pre>
          </details>
          {state.cloud.status === 'absent' && !result && (
            <button type="button" disabled={saving} onClick={() => void confirm(review)}>Copy guest work to this account</button>
          )}
          {!result && <button type="button" disabled={saving} onClick={session.dismissGuestReview}>Cancel review</button>}
          {saving && <p role="status">Copying guest work…</p>}
          {result && <p role="status">{importMessage(result)}</p>}
          {canReviewAgain && <button type="button" onClick={session.dismissGuestReview}>Close review</button>}
        </>
      )}
      {(state.cloud.status === 'unavailable' || state.cloud.status === 'invalid' || (result && !canReviewAgain)) && (
        <button type="button" onClick={session.refreshAccount}>Refresh account</button>
      )}
    </section>
  );
}
