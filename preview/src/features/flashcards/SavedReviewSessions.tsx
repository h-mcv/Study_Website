import { useId, useMemo, useState, useSyncExternalStore } from 'react';
import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type createStudySession } from '../../data/study-session.ts';
import { readLegacyReviewSessions } from './legacy-review-sessions.ts';
import { ReviewCheckpointPanel, type ReviewActions } from './ReviewCheckpointPanel.tsx';

type Props = {
  session: Pick<ReturnType<typeof createStudySession>, 'subscribe' | 'getSnapshot'>;
  reviewActions?: ReviewActions;
};

function ReviewCopy({ snapshot, reviewActions }: { snapshot: LegacyStudySnapshot; reviewActions: ReviewActions | undefined }) {
  const saved = useMemo(() => readLegacyReviewSessions(snapshot), [snapshot]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  if (saved.status === 'invalid') return <p role="status">Saved sessions need recovery.</p>;
  if (saved.status === 'missing' || saved.entries.length === 0) return <p>No saved study sessions.</p>;

  const selected = saved.entries.find(entry => entry.status === 'ready' && entry.id === selectedId);
  if (selected?.status === 'ready') {
    const type = selected.current.type;
    const showTextAnswer = type == null || type === 'short' || type === 'definition';
    const feedback = selected.raw.currentResult;
    return (
      <>
        <h3>{selected.label}</h3>
        <p>Question {selected.index + 1} of {selected.queue.length}</p>
        <p>{selected.current.question}</p>
        {showTextAnswer ? (
          <label>Saved answer <textarea value={selected.pendingAnswer} readOnly /></label>
        ) : <p>Open the existing flashcard player to review this question format.</p>}
        {feedback != null && <p>This question already has a saved result.</p>}
        {showTextAnswer && feedback == null && selected.pendingAnswer.trim() && reviewActions && (
          <ReviewCheckpointPanel key={selected.id} sessionId={selected.id} actions={reviewActions} />
        )}
        <button type="button" onClick={() => setSelectedId(null)}>Back to saved sessions</button>
      </>
    );
  }

  return (
    <ul>
      {saved.entries.map((entry, index) => {
        if (entry.status === 'recovery-needed') {
          const answer = isRecord(entry.raw) ? entry.raw.pendingAnswer : null;
          return (
            <li key={index}>
              {entry.label ?? 'Saved session'} needs recovery.
              {typeof answer === 'string' && answer && (
                <details>
                  <summary>View unlinked answer</summary>
                  <label>Unlinked answer <textarea value={answer} readOnly /></label>
                </details>
              )}
            </li>
          );
        }
        return (
          <li key={entry.id}>
            {entry.status === 'ready' ? (
              <button type="button" onClick={() => setSelectedId(entry.id)}>Open {entry.label}</button>
            ) : <>{entry.label} is waiting for its first question.</>}
          </li>
        );
      })}
    </ul>
  );
}

function ReviewSources({ local, cloud, reviewActions }: {
  local: LegacyStudySnapshot | null;
  cloud: LegacyStudySnapshot | null;
  reviewActions: ReviewActions | undefined;
}) {
  const [choice, setChoice] = useState<'device' | 'account'>('device');
  const source = choice === 'account' && cloud ? 'account' : local ? 'device' : 'account';
  const snapshot = source === 'device' ? local : cloud;
  if (!snapshot) return <p>No readable study copy is available.</p>;
  return (
    <>
      {local && cloud && (
        <fieldset>
          <legend>Study copy</legend>
          <button type="button" aria-pressed={source === 'device'} onClick={() => setChoice('device')}>Device copy</button>
          <button type="button" aria-pressed={source === 'account'} onClick={() => setChoice('account')}>Account copy</button>
        </fieldset>
      )}
      <ReviewCopy key={source} snapshot={snapshot} reviewActions={source === 'account' ? reviewActions : undefined} />
    </>
  );
}

export function SavedReviewSessions({ session, reviewActions }: Props) {
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const titleId = useId();
  const available = state.status === 'guest' || state.status === 'account-offline' || state.status === 'account';
  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId}>Saved study sessions</h2>
      {available ? (
        <ReviewSources
          key={state.status === 'guest' ? 'guest' : state.accountId}
          local={state.local.status === 'ready' ? state.local.snapshot : null}
          cloud={state.status === 'account' && state.cloud.status === 'ready' ? state.cloud.snapshot : null}
          reviewActions={reviewActions}
        />
      ) : <p role="status">Waiting for the study session.</p>}
    </section>
  );
}
