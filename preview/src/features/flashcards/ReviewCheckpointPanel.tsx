import { NativeButton } from '../../ui/native-controls';
import { useEffect, useRef, useState } from 'react';
import { type Checkpoint, type Grade, type createReviewCheckpoint } from './review-checkpoint.ts';
import { type createShortAnswerReview } from './short-answer-review.ts';

export type ReviewActions = {
  checkpoint: ReturnType<typeof createReviewCheckpoint>;
  grade: ReturnType<typeof createShortAnswerReview>;
  refresh: () => boolean;
};

type Props = { actions: ReviewActions; sessionId: string };
type PanelState =
  | { status: 'idle' | 'grading' | 'saving' | 'saved' }
  | { status: 'graded'; checkpoint: Checkpoint; grade: Grade }
  | { status: 'failed'; message: string; refresh: boolean };

export function ReviewCheckpointPanel({ actions, sessionId }: Props) {
  const [state, setState] = useState<PanelState>({ status: 'idle' });
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  async function grade() {
    const prepared = actions.checkpoint.prepare(sessionId);
    if (prepared.status !== 'ready') {
      setState({ status: 'failed', message: 'Refresh to check the saved question.', refresh: true });
      return;
    }
    const request = new AbortController();
    controller.current = request;
    setState({ status: 'grading' });
    const result = await actions.grade(prepared.checkpoint, request.signal);
    if (request.signal.aborted) return;
    controller.current = null;
    if (result.status === 'ready') {
      setState({ status: 'graded', checkpoint: prepared.checkpoint, grade: result.value });
    } else {
      const message = result.status === 'rate-limited'
        ? 'The marking limit has been reached. Try again later.'
        : 'A usable mark is unavailable. Your saved answer is still available.';
      setState({ status: 'failed', message, refresh: false });
    }
  }

  async function save(checkpoint: Checkpoint, grade: Grade) {
    setState({ status: 'saving' });
    const result = await actions.checkpoint.save(checkpoint, grade);
    if (result.status === 'saved') setState({ status: 'saved' });
    else setState({
      status: 'failed', message: 'The result could not be confirmed here. Refresh to check the account copy.', refresh: true
    });
  }

  return (
    <div>
      {(state.status === 'idle' || (state.status === 'failed' && !state.refresh))
        && <NativeButton type="button" onClick={() => void grade()}>Mark saved answer</NativeButton>}
      {state.status === 'grading' && <p role="status">Marking the saved answer…</p>}
      {state.status === 'graded' && (
        <>
          <p>Practice score {Math.round(state.grade.score * 100)}%</p>
          <p>{state.grade.feedback}</p>
          {state.grade.missing.length > 0 && (
            <ul>{state.grade.missing.map((item, index) => <li key={index}>{item}</li>)}</ul>
          )}
          <NativeButton type="button" onClick={() => void save(state.checkpoint, state.grade)}>Save review result</NativeButton>
        </>
      )}
      {state.status === 'saving' && <p role="status">Saving the review…</p>}
      {state.status === 'saved' && <p role="status">Review saved.</p>}
      {state.status === 'failed' && <p role="status">{state.message}</p>}
      {(state.status === 'saved' || (state.status === 'failed' && state.refresh))
        && <NativeButton type="button" onClick={actions.refresh}>Refresh account copy</NativeButton>}
    </div>
  );
}
