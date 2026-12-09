import { NativeButton, NativeInput, NativeTextArea } from '../../ui/native-controls';
import { useState } from 'react';
import { startTimeline, type StudyCard } from './backup-decks.ts';
import { scoreList, scoreTimeline } from './card-test-scoring.ts';
import { StudyCardAnswer } from './StudyCardAnswer.tsx';
import { TimelineOrder } from './TimelineOrder.tsx';

const passing = 0.9;

function CardQuestion({ card, onNext, last }: { card: StudyCard; onNext: (score: number) => void; last: boolean }) {
  const answer = card.answer;
  const events = answer.kind === 'timeline' ? answer.events.map(event => event.label) : [];
  const [order, setOrder] = useState(() => startTimeline(events));
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState<number | null>(null);
  const [response, setResponse] = useState('');
  const deterministic = answer.kind === 'list' || answer.kind === 'timeline';

  return (
    <div className="card-test">
      <h4>{card.front}</h4>
      {!revealed ? (
        <form onSubmit={event => {
          event.preventDefault();
          const submitted = new FormData(event.currentTarget);
          if (answer.kind === 'list') {
            const values = submitted.getAll('item').map(String);
            setScore(scoreList(answer.items, values, answer.ordered) / answer.items.length);
            setResponse(values.filter(value => value.trim()).join('\n'));
          } else if (answer.kind === 'timeline') {
            setScore(scoreTimeline(order) / events.length);
            setResponse(order.map(index => events[index]).join('\n'));
          } else {
            setResponse(submitted.getAll('response').map(String).filter(value => value.trim()).join('\n\n'));
          }
          setRevealed(true);
        }}>
          {answer.kind === 'list' ? (
            <fieldset>
              <legend>{answer.ordered ? 'Enter the items in order' : 'Enter the items in any order'}</legend>
              {answer.items.map((_, index) => <label key={index}>Item {index + 1}
                <NativeInput name="item" type="text" maxLength={500} autoComplete="off" />
              </label>)}
            </fieldset>
          ) : answer.kind === 'timeline' ? (
            <>
              <p>Put the events in order.</p>
              <TimelineOrder items={events} order={order} change={setOrder} />
            </>
          ) : answer.kind === 'graph' ? (
            <p>Draw your answer on paper, then compare it with the saved model.</p>
          ) : answer.kind === 'info' ? (
            <fieldset>
              <legend>Write what you remember</legend>
              {answer.sections.map((section, index) => (
                <label key={index}>{section.heading || 'Other points'}<NativeTextArea name="response" rows={3} maxLength={3000} /></label>
              ))}
            </fieldset>
          ) : (
            <label>Your answer<NativeTextArea name="response" rows={3} maxLength={3000} /></label>
          )}
          <NativeButton type="submit">{deterministic ? 'Check answer' : 'Reveal model answer'}</NativeButton>
        </form>
      ) : (
        <>
          <div className="flashcard-face" aria-live="polite">
            {response && <><h4>Your answer</h4><p className="card-text">{response}</p></>}
            <h4>Model answer</h4>
            <StudyCardAnswer card={card} />
            {score !== null && <p>{Math.round(score * 100)}% correct</p>}
          </div>
          {score !== null ? (
            <NativeButton type="button" onClick={() => onNext(score)}>{last ? 'See results' : 'Next question'}</NativeButton>
          ) : (
            <div className="study-actions" aria-label="Grade your answer">
              <NativeButton type="button" onClick={() => onNext(1)}>Got it</NativeButton>
              <NativeButton type="button" onClick={() => onNext(0.5)}>Partly</NativeButton>
              <NativeButton type="button" onClick={() => onNext(0)}>Missed it</NativeButton>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function canTestCard(card: StudyCard) {
  const { answer } = card;
  return answer.kind !== 'fallback' && answer.kind !== 'music'
    && (answer.kind !== 'timeline' || (answer.events.length > 1 && answer.events.length <= 50
      && new Set(answer.events.map(event => event.label)).size === answer.events.length))
    && (answer.kind !== 'list' || answer.items.length <= 50);
}

export function FlashcardTest({ cards }: { cards: StudyCard[] }) {
  const [queue, setQueue] = useState(cards);
  const [scores, setScores] = useState<number[]>([]);
  const card = queue[scores.length];

  if (card) return (
    <>
      <p>Question {scores.length + 1} of {queue.length}</p>
      <CardQuestion key={card.id} card={card} last={scores.length + 1 === queue.length}
        onNext={score => setScores(previous => [...previous, score])} />
    </>
  );

  const missed = queue.filter((_, index) => (scores[index] ?? 0) < passing);
  const average = Math.round(scores.reduce((sum, score) => sum + score, 0) * 100 / scores.length);
  return (
    <div aria-live="polite">
      <h4>Test results</h4>
      <p>{average}% overall · {queue.length - missed.length} of {queue.length} cards learned this round</p>
      <ul>{queue.map((item, index) => <li key={item.id}>{item.front} · {Math.round((scores[index] ?? 0) * 100)}%</li>)}</ul>
      {missed.length > 0 && (
        <NativeButton type="button" onClick={() => { setQueue(missed); setScores([]); }}>Retry missed cards</NativeButton>
      )}
    </div>
  );
}
