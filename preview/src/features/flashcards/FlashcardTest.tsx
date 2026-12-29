import { NativeButton, NativeInput, NativeTextArea } from '../../ui/native-controls';
import {ScoreRing} from '../../motion/react';
import { useState } from 'react';
import { startTimeline, type StudyCard } from './backup-decks.ts';
import { scoreList, scoreTimeline } from './card-test-scoring.ts';
import { StudyCardAnswer } from './StudyCardAnswer.tsx';
import { TimelineOrder } from './TimelineOrder.tsx';
import { CardBoardEditor } from './CardBoardEditor.tsx';
import { LegacyBoardPreview } from './LegacyBoardPreview.tsx';
import { type BoardAddition } from './legacy-board.ts';
import { MusicRecording,type ReadRecording } from './MusicRecording.tsx';

const passing = 0.9;

function CardQuestion({ card, onNext, last, readRecording }: { card: StudyCard&{sourceLabel?:string}; onNext: (score: number) => void; last: boolean; readRecording?:ReadRecording|undefined }) {
  const answer = card.answer;
  const events = answer.kind === 'timeline' ? answer.events.map(event => event.label) : [];
  const [order, setOrder] = useState(() => startTimeline(events));
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState<number | null>(null);
  const [response, setResponse] = useState('');
  const [drawing,setDrawing]=useState<BoardAddition[]>([]);
  const deterministic = answer.kind === 'list' || answer.kind === 'timeline';

  return (
    <div className="card-test fc-panel">
      {card.sourceLabel&&<p>{card.sourceLabel}</p>}
      <h2>{card.front}</h2>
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
              {answer.items.map((_, index) => <label key={index} className="fc-box-row"><span className="fc-box-n">{index + 1}</span>
                <NativeInput name="item" type="text" aria-label={'Item '+(index+1)} maxLength={500} autoComplete="off" onKeyDown={event=>{
                 if(event.key!=='Enter')return;
                 const next=event.currentTarget.form?.querySelectorAll<HTMLInputElement>('input[name="item"]')[index+1];
                 if(next){event.preventDefault();next.focus();}
                }}/>
              </label>)}
            </fieldset>
          ) : answer.kind === 'timeline' ? (
            <>
              <p>Put the events in order.</p>
              <TimelineOrder items={events} order={order} change={setOrder} />
            </>
          ) : answer.kind === 'graph' ? (
            <><p>Draw your answer below and explain the key features before revealing the model.</p><CardBoardEditor board={{shapes:[]}} additions={drawing} change={setDrawing} legend="Your answer drawing" allowImages={false}/><label>Explain your diagram<NativeTextArea name="response" rows={3} maxLength={3000}/></label></>
          ) : answer.kind === 'music' ? (
            <>{answer.extract?<p>Listen to the saved extract and describe its musical features, such as rhythm, melody, harmony, texture and instrumentation.</p>:<p>Recall the relevant musical features and analysis for this set work.</p>}
            {answer.audioPath&&<MusicRecording path={answer.audioPath} start={answer.start} end={answer.end} {...(readRecording?{read:readRecording}:{})}/>}
            <label>Your musical analysis<NativeTextArea name="response" rows={5} maxLength={3000}/></label></>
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
          <NativeButton type="submit" className="button primary">{deterministic ? 'Check answer' : 'Reveal model answer'}</NativeButton>
        </form>
      ) : (
        <>
          <div className="fc-answerkey" aria-live="polite">
            {response && <><h4>Your answer</h4><p className="card-text">{response}</p></>}
            {answer.kind==='graph'?<div className="app-tool-grid"><section className="sl-stack"><h4>Your diagram</h4><LegacyBoardPreview board={{shapes:drawing}}/></section><section className="sl-stack"><h4>Model answer</h4><StudyCardAnswer card={card}/></section></div>:<><h4>Model answer</h4><StudyCardAnswer card={card}/></>}
            {score !== null && <p>{Math.round(score * 100)}% correct</p>}
          </div>
          {score !== null ? (
            <NativeButton type="button" className="button primary" onClick={() => onNext(score)}>{last ? 'See results' : 'Next question'}</NativeButton>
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

export function canTestCard(card: StudyCard, recordingAvailable=false) {
  const { answer } = card;
  return answer.kind !== 'fallback' && (answer.kind!=='music'||!answer.extract||recordingAvailable&&!!answer.audioPath)
    && (answer.kind !== 'timeline' || (answer.events.length > 1 && answer.events.length <= 50
      && new Set(answer.events.map(event => event.label)).size === answer.events.length))
    && (answer.kind !== 'list' || answer.items.length <= 50);
}

export function FlashcardTest({ cards, readRecording }: { cards: (StudyCard&{sourceLabel?:string})[]; readRecording?:ReadRecording|undefined }) {
  const [queue, setQueue] = useState(cards);
  const [scores, setScores] = useState<number[]>([]);
  const card = queue[scores.length];

  if (card) return (
    <div className="fc-wrap narrow fc-structured-test">
      <div className="fc-topbar"><div className="fc-title"><strong>Test yourself</strong><span>Question {scores.length + 1} of {queue.length}</span></div></div>
      <div className="fc-progressbar" role="progressbar" aria-label="Test progress" aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={scores.length+1}><i style={{width:100*(scores.length+1)/queue.length+'%'}}/></div>
      <CardQuestion key={card.id} card={card} last={scores.length + 1 === queue.length} readRecording={readRecording}
        onNext={score => setScores(previous => [...previous, score])} />
    </div>
  );

  const missed = queue.filter((_, index) => (scores[index] ?? 0) < passing);
  const average = scores.length?Math.round(scores.reduce((sum, score) => sum + score, 0) * 100 / scores.length):0;
  return (
    <div className="fc-wrap narrow fc-done" aria-live="polite">
      <div className="fc-done-emoji" aria-hidden="true">🎉</div><h2>Test results</h2>
      <ScoreRing percent={average}/>
      <p>{average}% overall · {queue.length - missed.length} of {queue.length} cards learned this round</p>
      <ul>{queue.map((item, index) => <li key={item.id}>{item.front} · {Math.round((scores[index] ?? 0) * 100)}%</li>)}</ul>
      {missed.length > 0 && (
        <NativeButton type="button" onClick={() => { setQueue(missed); setScores([]); }}>Retry missed cards</NativeButton>
      )}
    </div>
  );
}
