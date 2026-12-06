import { useId, useSyncExternalStore } from 'react';
import { type createDraftRecovery } from './draft-recovery.ts';

type Props = {
  recovery: ReturnType<typeof createDraftRecovery>;
  subjectId: string;
  accountReviewAvailable: boolean;
};

export function DraftRecoveryEditor({ recovery, subjectId, accountReviewAvailable }: Props) {
  const state = useSyncExternalStore(recovery.subscribe, recovery.getSnapshot);
  const titleId = useId();
  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId}>Flashcard draft recovery</h2>
      {state.status === 'locked' ? <p role="status">Waiting for the study session.</p> : (
        <>
          {accountReviewAvailable && (
            <button type="button" onClick={() => void recovery.reviewAccount(subjectId)}>Find my drafts</button>
          )}
          <button type="button" onClick={() => void recovery.reviewUnowned(subjectId)}>Review unowned backups</button>
        </>
      )}
      {state.status === 'loading' && <p role="status">Reading backups…</p>}
      {state.status === 'unavailable' && <p role="alert">Backups could not be read.</p>}
      {state.status === 'review' && (
        <>
          {state.unowned && <p>These backups have no account tag. Restore only your own work.</p>}
          {state.partial && <p role="status">Some backups could not be read.</p>}
          {state.drafts.length ? (
            <ul>
              {state.drafts.map(backup => (
                <li key={backup.id}>
                  <button type="button" onClick={() => recovery.restore(backup.id)}>
                    Restore {typeof backup.snapshot.topic === 'string' && backup.snapshot.topic ? backup.snapshot.topic : 'untitled draft'}
                  </button>
                </li>
              ))}
            </ul>
          ) : !state.partial && <p>No backups found for this subject.</p>}
        </>
      )}
      {state.status === 'unsupported' && (
        <>
          <p role="alert">This draft needs the existing flashcard editor. Its backup is still available there.</p>
          <button type="button" onClick={recovery.back}>Back to backups</button>
        </>
      )}
      {state.status === 'editor' && (
        <fieldset key={state.draft._backupId}>
          <legend>Restored draft</legend>
          <p>Edits here stay in this preview.</p>
          <label>Topic <input defaultValue={state.draft.topic} /></label>
          {state.draft.cards.map((card, index) => (
            <fieldset key={index}>
              <legend>Card {index + 1}</legend>
              <label>Front <textarea defaultValue={card.front} /></label>
              <label>Back <textarea defaultValue={card.back} /></label>
            </fieldset>
          ))}
          <button type="button" onClick={recovery.back}>Back to backups</button>
        </fieldset>
      )}
    </section>
  );
}
