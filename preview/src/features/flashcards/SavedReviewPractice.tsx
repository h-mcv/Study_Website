import { useState } from 'react';
import { isRecord } from '../../data/legacy-snapshot.ts';
import { startTimeline } from './backup-decks.ts';
import { scoreTimeline } from './card-test-scoring.ts';
import { readLegacyReviewResponse } from './legacy-review-response.ts';
import { type ReadySavedReview } from './legacy-review-sessions.ts';
import { passingReviewScore } from './review-scheduling.ts';
import { TimelineOrder } from './TimelineOrder.tsx';

type Question = ReadySavedReview['current'];

function studyQuestion(question: Question) {
  const { answer, choices, taskData } = question;
  if (question.type === 'timeline' && isRecord(taskData) && Array.isArray(taskData.timelineItems)) {
    const items: unknown[] = taskData.timelineItems;
    if (items.length >= 2 && items.length <= 50 && items.every(item => typeof item === 'string' && item.trim())
      && new Set(items).size === items.length) return { kind: 'timeline', items: items as string[] } as const;
  }
  if (typeof answer !== 'string' || !answer.trim()) return null;
  if (question.type === 'mcq' && Array.isArray(choices) && choices.length >= 2 && choices.length <= 12
    && choices.every((choice: unknown) => typeof choice === 'string') && choices.includes(answer)) {
    return { kind: 'choice', answer, choices: choices as string[] } as const;
  }
  if (question.type == null || question.type === 'short' || question.type === 'definition' || question.type === 'list') {
    return { kind: 'text', answer } as const;
  }
  return null;
}

function PracticeQuestion({ question, saved, next }: {
  question: Question; saved: ReadySavedReview | null; next: (score: number | null) => void;
}) {
  const model = studyQuestion(question);
  const items = model?.kind === 'timeline' ? model.items : [];
  const [response, setResponse] = useState(saved?.pendingAnswer ?? '');
  const [order, setOrder] = useState(() => {
    const restored = saved ? readLegacyReviewResponse(question, saved.raw, saved.pendingAnswer) : null;
    return restored?.kind === 'timeline' && items.length
      ? restored.items.map(item => items.indexOf(item)) : startTimeline(items);
  });
  const result = saved?.raw.currentResult;
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState<number | null>(null);

  function check(grade: number, answer: string) {
    setResponse(answer);
    setScore(grade);
    setRevealed(true);
  }

  return (
    <div className="card-test">
      <h4>{question.question}</h4>
      {result != null ? (
        <>
          <p>Your backup already has a result for this question.</p>
          {isRecord(result) && typeof result.feedback === 'string' && <p>{result.feedback}</p>}
          <button type="button" onClick={() => next(null)}>Continue to next question</button>
        </>
      ) : !model ? (
        <>
          <p>This question format is available in the original player.</p>
          <button type="button" onClick={() => next(null)}>Skip this question</button>
        </>
      ) : revealed ? (
        <>
          <div className="flashcard-face" aria-live="polite">
            <h4>Your answer</h4>
            <p className="card-text">{response}</p>
            <h4>Model answer</h4>
            {model.kind === 'timeline' ? <ol>{items.map(item => <li key={item}>{item}</li>)}</ol>
              : <p className="card-text">{model.answer}</p>}
            {typeof question.rationale === 'string' && <p>{question.rationale}</p>}
            {score !== null && <p>{Math.round(score * 100)}% correct</p>}
          </div>
          {score !== null ? <button type="button" onClick={() => next(score)}>Continue</button> : (
            <div className="study-actions">
              <button type="button" onClick={() => next(1)}>Got it</button>
              <button type="button" onClick={() => next(0.5)}>Partly</button>
              <button type="button" onClick={() => next(0)}>Missed it</button>
            </div>
          )}
        </>
      ) : model.kind === 'choice' ? (
        <div className="study-actions">{model.choices.map((choice, index) => (
          <button key={index} type="button" onClick={() => check(Number(choice === model.answer), choice)}>{choice}</button>
        ))}</div>
      ) : model.kind === 'timeline' ? (
        <>
          <TimelineOrder items={items} order={order} change={setOrder} />
          <button type="button" onClick={() => check(scoreTimeline(order) / items.length, order.map(index => items[index]).join('\n'))}>
            Check answer
          </button>
        </>
      ) : (
        <>
          <label>Your answer<textarea value={response} onChange={event => setResponse(event.currentTarget.value)} rows={4} maxLength={3000} /></label>
          <button type="button" onClick={() => setRevealed(true)}>Compare with model answer</button>
        </>
      )}
    </div>
  );
}

export function SavedReviewPractice({ session }: { session: ReadySavedReview }) {
  const [queue, setQueue] = useState(() => [...session.queue.slice(session.index), ...session.retryQueue]);
  const [position, setPosition] = useState(0);
  const [resume, setResume] = useState(true);
  const [missed, setMissed] = useState(new Map<string, Question>());
  const question = queue[position];

  return (
    <>
      <p>Practice uses the questions in this backup. Changes stay in this tab.</p>
      {question ? (
        <>
          <p>{resume && position < session.queue.length - session.index
            ? `Question ${session.index + position + 1} of ${session.queue.length}`
            : `Retry ${resume ? position - (session.queue.length - session.index) + 1 : position + 1}`}</p>
          <PracticeQuestion key={position} question={question} saved={resume && position === 0 ? session : null}
            next={score => {
              if (score !== null) setMissed(previous => {
                const updated = new Map(previous);
                if (score < passingReviewScore) updated.set(question.id, question);
                else updated.delete(question.id);
                return updated;
              });
              setPosition(position + 1);
            }} />
        </>
      ) : (
        <>
          <h4>End of saved questions</h4>
          {missed.size > 0 && <button type="button" onClick={() => {
            setQueue([...missed.values()]);
            setMissed(new Map());
            setPosition(0);
            setResume(false);
          }}>Retry missed questions</button>}
        </>
      )}
    </>
  );
}
