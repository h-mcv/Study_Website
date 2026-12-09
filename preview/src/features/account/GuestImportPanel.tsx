import { NativeButton, NativeInput } from '../../ui/native-controls';
import { useId, useState, useSyncExternalStore } from 'react';
import { type createStudyGuestImport } from '../../data/study-guest-import.ts';
import { type createStudySession, type GuestStudyReview } from '../../data/study-session.ts';
import { readLegacyFlashcardLibrary } from '../flashcards/legacy-library.ts';
import { planIndependentDeckCopies } from '../flashcards/deck-copy-reconciliation.ts';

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
  const [choices, setChoices] = useState<{ review: GuestStudyReview; ids: string[] } | null>(null);
  if (state.status !== 'account' || state.local.status !== 'guest-import-required') return null;

  const review = state.guestReview;
  const currentAttempt = attempt?.review === review ? attempt : null;
  const saving = currentAttempt !== null && currentAttempt.result === null;
  const result = currentAttempt?.result ?? null;
  const canReviewAgain = result?.status === 'blocked' && result.reason === 'source';
  const library = review ? readLegacyFlashcardLibrary(review.snapshot) : null;
  const plan = review && state.cloud.status === 'ready' && state.cloud.ownerId === state.accountId
    ? planIndependentDeckCopies(review.snapshot, state.cloud.snapshot) : null;
  const selectedIds = choices?.review === review ? choices.ids : [];

  async function confirm(currentReview: GuestStudyReview, deckIds?: string[]) {
    setAttempt({ review: currentReview, result: null });
    const result = deckIds ? await importer.confirmSelectedDecks(currentReview, deckIds) : await importer.confirm(currentReview);
    setAttempt(previous => previous?.review === currentReview ? { review: currentReview, result } : previous);
  }

  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId}>Guest work on this browser</h2>
      {state.cloud.status === 'ready' && <p>This account already has saved work. Your browser copy is still available.</p>}
      {state.cloud.status !== 'ready' && state.cloud.status !== 'absent' && (
        <p>Refresh to check account data before importing.</p>
      )}
      {!review && <NativeButton type="button" onClick={session.reviewGuestWork}>Review guest work</NativeButton>}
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
            <>
              <p>Copied flashcard decks start private.</p>
              <NativeButton type="button" disabled={saving} onClick={() => void confirm(review)}>Copy guest work to this account</NativeButton>
            </>
          )}
          {plan?.status === 'ready' && !result && (
            <fieldset disabled={saving}>
              <legend>Copy guest flashcard decks</legend>
              <p>Choose decks to copy privately. Existing account work stays in place.</p>
              <ul>
                {plan.decks.map((entry, index) => entry.status === 'eligible' ? (
                  <li key={entry.id}>
                    <label>
                      <NativeInput type="checkbox" checked={selectedIds.includes(entry.id)} onChange={event => {
                        const ids = event.currentTarget.checked ? [...selectedIds, entry.id]
                          : selectedIds.filter(id => id !== entry.id);
                        setChoices({ review, ids });
                      }} />
                      {entry.topic}
                    </label>
                  </li>
                ) : <li key={index}>{entry.topic} stays on this browser.</li>)}
              </ul>
              <NativeButton type="button" disabled={selectedIds.length === 0} onClick={() => void confirm(review, selectedIds)}>
                Copy selected flashcard decks
              </NativeButton>
            </fieldset>
          )}
          {!result && <NativeButton type="button" disabled={saving} onClick={session.dismissGuestReview}>Cancel review</NativeButton>}
          {saving && <p role="status">Copying guest work…</p>}
          {result && <p role="status">{importMessage(result)}</p>}
          {canReviewAgain && <NativeButton type="button" onClick={session.dismissGuestReview}>Close review</NativeButton>}
        </>
      )}
      {(state.cloud.status === 'unavailable' || state.cloud.status === 'invalid' || (result && !canReviewAgain)) && (
        <NativeButton type="button" onClick={session.refreshAccount}>Refresh account</NativeButton>
      )}
    </section>
  );
}
