import { NativeButton, NativeInput, NativeTextArea } from '../../ui/native-controls';
import { useId, useMemo, useState, useSyncExternalStore } from 'react';
import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type createStudySession } from '../../data/study-session.ts';
import { readLegacyReviewSessions } from './legacy-review-sessions.ts';
import { ReviewCheckpointPanel, type ReviewActions } from './ReviewCheckpointPanel.tsx';
import { readLegacyReviewResponse, type SavedReviewResponse } from './legacy-review-response.ts';
import { LegacyBoardPreview } from './LegacyBoardPreview.tsx';
import { SavedReviewPractice } from './SavedReviewPractice.tsx';

type Props = {
  session: Pick<ReturnType<typeof createStudySession>, 'subscribe' | 'getSnapshot'>;
  reviewActions?: ReviewActions;
};

function ReadOnlyAnswer({ response }: { response: SavedReviewResponse }) {
  switch (response.kind) {
    case 'text': return <label>Saved answer <NativeTextArea value={response.answer} readOnly /></label>;
    case 'timeline': return (
      <ol aria-label="Saved timeline order">{response.items.map((item, index) => <li key={index}>{item}</li>)}</ol>
    );
    case 'labels': return (
      <ol aria-label="Saved diagram labels">{response.values.map((value, index) =>
        <li key={index}><label>Label {index + 1} <NativeInput value={value} readOnly /></label></li>)}</ol>
    );
    case 'drawing': return (
      <>
        <p>Saved drawing with {response.elements} {response.elements === 1 ? 'element' : 'elements'}.</p>
        {response.description && <label>Saved explanation <NativeTextArea value={response.description} readOnly /></label>}
        <LegacyBoardPreview board={response.board} />
      </>
    );
    case 'choice': return <p>Saved choice: {response.selected}</p>;
    case 'unavailable': return <p>Open the existing flashcard player to review this question format.</p>;
  }
}

export function SavedReviewCopy({ snapshot, reviewActions, practice = false }: {
  snapshot: LegacyStudySnapshot; reviewActions?: ReviewActions | undefined; practice?: boolean;
}) {
  const saved = useMemo(() => readLegacyReviewSessions(snapshot), [snapshot]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [continuePractice, setContinuePractice] = useState(false);
  if (saved.status === 'invalid') return <p role="status">Saved sessions need recovery.</p>;
  if (saved.status === 'missing' || saved.entries.length === 0) return <p>No saved study sessions.</p>;

  const selected = saved.entries.find(entry => entry.status === 'ready' && entry.id === selectedId);
  if (selected?.status === 'ready') {
    if (practice && continuePractice) return (
      <>
        <NativeButton type="button" onClick={() => setContinuePractice(false)}>Back to saved position</NativeButton>
        <h3>{selected.label}</h3>
        <SavedReviewPractice key={selected.id} session={selected} />
      </>
    );
    const type = selected.current.type;
    const markable = type == null || type === 'short' || type === 'definition';
    const feedback = selected.raw.currentResult;
    const response = readLegacyReviewResponse(selected.current, selected.raw, selected.pendingAnswer);
    return (
      <>
        <h3>{selected.label}</h3>
        <p>Question {selected.index + 1} of {selected.queue.length}</p>
        <p>{selected.current.question}</p>
        <ReadOnlyAnswer response={response} />
        {feedback != null && <p>This question already has a saved result.</p>}
        {markable && feedback == null && selected.pendingAnswer.trim() && reviewActions && (
          <ReviewCheckpointPanel key={selected.id} sessionId={selected.id} actions={reviewActions} />
        )}
        {practice && <NativeButton type="button" onClick={() => setContinuePractice(true)}>Practise saved questions</NativeButton>}
        <NativeButton type="button" onClick={() => setSelectedId(null)}>Back to saved sessions</NativeButton>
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
                  <label>Unlinked answer <NativeTextArea value={answer} readOnly /></label>
                </details>
              )}
            </li>
          );
        }
        return (
          <li key={entry.id}>
            {entry.status === 'ready' ? (
              <NativeButton type="button" onClick={() => setSelectedId(entry.id)}>Open {entry.label}</NativeButton>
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
          <NativeButton type="button" aria-pressed={source === 'device'} onClick={() => setChoice('device')}>Device copy</NativeButton>
          <NativeButton type="button" aria-pressed={source === 'account'} onClick={() => setChoice('account')}>Account copy</NativeButton>
        </fieldset>
      )}
      <SavedReviewCopy key={source} snapshot={snapshot} reviewActions={source === 'account' ? reviewActions : undefined} />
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
