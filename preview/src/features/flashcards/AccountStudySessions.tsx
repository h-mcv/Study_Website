import { NativeButton, NativeTextArea } from '../../ui/native-controls';
import { useEffect, useMemo, useRef, useState } from 'react';
import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { startTimeline } from './backup-decks.ts';
import { readLegacyReviewResponse } from './legacy-review-response.ts';
import { readLegacyReviewSessions, type ReadySavedReview } from './legacy-review-sessions.ts';
import { studyQuestion, type StudyAnswer } from './stored-study-question.ts';
import { applyStoredStudyCommand, type StoredStudyCommand } from './stored-study-commands.ts';
import { TimelineOrder } from './TimelineOrder.tsx';
import { SavedReviewCopy } from './SavedReviewSessions.tsx';
import {requestTextGrade} from './short-answer-review';
import {type createStudyAiJson} from '../../data/study-ai-json';
import {type Grade} from './review-checkpoint';
import { type SaveAccountChange } from './AccountFlashcardEditor.tsx';

type SaveStudy = (command: StoredStudyCommand) => Promise<boolean>;

function SessionQuestion({ entry, save, close, request }: { entry: ReadySavedReview; save: SaveStudy; close: () => void;request?:ReturnType<typeof createStudyAiJson> }) {
  const model = studyQuestion(entry.current);
  const items = model?.kind === 'timeline' ? model.items : [];
  const [answer, setAnswer] = useState(entry.pendingAnswer);
  const [marking,setMarking]=useState(false),[mark,setMark]=useState<{value:string;grade:Grade}|null>(null),[markMessage,setMarkMessage]=useState('');
  const pending=useRef<AbortController|null>(null);
  useEffect(()=>()=>{pending.current?.abort();},[]);
  const [revealed, setRevealed] = useState(false);
  const [order, setOrder] = useState(() => {
    const saved = readLegacyReviewResponse(entry.current, entry.raw, entry.pendingAnswer);
    return saved.kind === 'timeline' && items.length ? saved.items.map(item => items.indexOf(item)) : startTimeline(items);
  });
  const result = isRecord(entry.raw.currentResult) ? entry.raw.currentResult : null;
  const cursor = { sessionId: entry.id, questionId: entry.current.id };

  async function markAnswer(){
    if(!request||pending.current||!answer.trim()||revealed||result)return;
    const control=new AbortController();pending.current=control;setMarking(true);setMark(null);setMarkMessage('');
    const submitted=answer;
    try{const response=await requestTextGrade(request,entry.current,submitted,control.signal);
     if(control.signal.aborted)return;
     if(response.status==='ready')setMark({value:submitted,grade:response.value});
     else setMarkMessage(response.status==='rate-limited'?'The AI marking limit has been reached. You can compare the model answer instead.':'AI marking is unavailable. Your answer is unchanged.');
    }catch{if(!control.signal.aborted)setMarkMessage('AI marking is unavailable.');}
    finally{if(pending.current===control){pending.current=null;setMarking(false);}}
  }
  async function pause(response: StudyAnswer) {
    if (await save({ kind: 'checkpoint', ...cursor, answer: response })) close();
  }
  async function grade(response: StudyAnswer) {
    await save({ kind: 'grade', ...cursor, answer: response });
  }

  return (
    <section>
      <NativeButton type="button" disabled={marking} onClick={close}>Back to saved sessions</NativeButton>
      <h3>{entry.label}</h3>
      <p>Question {entry.index + 1} of {entry.queue.length}{entry.raw.stage === 'retry' ? ' · Retry' : ''}</p>
      <h4>{entry.current.question}</h4>
      {!model ? <p>Use the original player for this question format.</p> : result ? (
        <div className="flashcard-face">
          <h4>Saved result{typeof result.score === 'number' && ' · ' + Math.round(result.score * 100) + '%'}</h4>
          {typeof result.feedback === 'string' && <p>{result.feedback}</p>}
          {entry.pendingAnswer && <p className="card-text">{entry.pendingAnswer}</p>}
          {model.kind === 'timeline' ? <ol>{model.items.map(item => <li key={item}>{item}</li>)}</ol>
            : <p className="card-text">{model.answer}</p>}
          <NativeButton type="button" onClick={() => void save({ kind: 'advance', ...cursor })}>
            {entry.index + 1 < entry.queue.length ? 'Next saved question' : entry.retryQueue.length ? 'Start retry round' : 'Finish saved test'}
          </NativeButton>
        </div>
      ) : model.kind === 'choice' ? (
        <div className="study-actions">{model.choices.map(choice => <NativeButton key={choice} type="button"
          onClick={() => void grade({ kind: 'choice', selected: choice })}>{choice}</NativeButton>)}</div>
      ) : model.kind === 'timeline' ? (
        <>
          <TimelineOrder items={items} order={order} change={setOrder} />
          <div className="study-actions">
            <NativeButton type="button" onClick={() => void grade({ kind: 'timeline', order: order.map(index => items[index]!) })}>Check and save</NativeButton>
            <NativeButton type="button" onClick={() => void pause({ kind: 'timeline', order: order.map(index => items[index]!) })}>Save answer and pause</NativeButton>
          </div>
        </>
      ) : (
        <>
          <label>{model.kind === 'list' ? 'Your answer, one item per line' : 'Your answer'}
            <NativeTextArea value={answer} disabled={marking||!!mark} onChange={event => {setAnswer(event.currentTarget.value);setMarkMessage('');}} rows={4} maxLength={3000} />
          </label>
          {marking&&<p role="status">Marking your answer…</p>}
          {markMessage&&<p role="status">{markMessage}</p>}
          {mark&&<div className="flashcard-face"><h4>AI practice mark · {Math.round(mark.grade.score*100)}%</h4><p>{mark.grade.feedback}</p>{mark.grade.missing.length>0&&<ul>{mark.grade.missing.map((point,index)=><li key={index}>{point}</li>)}</ul>}<div className="study-actions"><NativeButton type="button" onClick={async()=>{if(!await save({kind:'grade-ai',...cursor,value:mark.value,grade:mark.grade}))setMarkMessage('Save could not be confirmed. Refresh the account copy before retrying.');}}>Save AI review result</NativeButton><NativeButton type="button" onClick={()=>setMark(null)}>Edit answer instead</NativeButton></div></div>}
          {revealed && model.kind === 'text' && <div className="flashcard-face">
            <h4>Model answer</h4>
            <p className="card-text">{model.answer}</p>
            <div className="study-actions">{([[1, 'Got it'], [0.5, 'Partly'], [0, 'Missed it']] as const).map(([score, label]) => (
              <NativeButton type="button" key={score} disabled={!answer.trim()} onClick={() => void grade({ kind: 'text', value: answer, selfScore: score })}>
                {label}
              </NativeButton>
            ))}</div>
          </div>}
          {!mark&&<div className="study-actions">
            {request&&model.kind==='text'&&!revealed&&(entry.current.type==null||entry.current.type==='short'||entry.current.type==='definition')&&<NativeButton type="button" disabled={marking||!answer.trim()} onClick={()=>void markAnswer()}>Mark with AI</NativeButton>}
            {marking&&<NativeButton type="button" onClick={()=>{pending.current?.abort();pending.current=null;setMarking(false);}}>Cancel marking</NativeButton>}
            {model.kind === 'list' ? <NativeButton type="button" disabled={!answer.trim()} onClick={() => void grade({ kind: 'text', value: answer })}>Check and save</NativeButton>
              : !revealed && <NativeButton type="button" disabled={marking||!answer.trim()} onClick={() => setRevealed(true)}>Compare with model answer</NativeButton>}
            <NativeButton type="button" disabled={marking} onClick={() => void pause({ kind: 'text', value: answer })}>Save answer and pause</NativeButton>
          </div>}
        </>
      )}
    </section>
  );
}

export function AccountStudySessions({ snapshot, revision, selected, select, save, request }: {
  snapshot: LegacyStudySnapshot; revision: string; selected: string | null;
  select: (id: string | null) => void; save: SaveAccountChange;request?:ReturnType<typeof createStudyAiJson>;
}) {
  const read = useMemo(() => readLegacyReviewSessions(snapshot), [snapshot]);
  const entries = read.status === 'ready' ? read.entries.filter(entry => entry.status === 'ready') : [];
  const current = entries.find(entry => entry.id === selected);
  const learning = isRecord(snapshot.flashcardLearning) ? snapshot.flashcardLearning : {};
  const history: unknown[] = Array.isArray(learning.reviewHistory) ? learning.reviewHistory : [];
  const sessions: unknown[] = Array.isArray(learning.sessions) ? learning.sessions : [];
  const completed = sessions.filter(row => isRecord(row) && row.status === 'completed').slice(-10).reverse();
  if (current) return (
    <SessionQuestion key={JSON.stringify([current.id, current.raw.round, current.index, current.current.id])}
      entry={current} {...(request?{request}:{})} save={command => save(revision, state => applyStoredStudyCommand(state, command))} close={() => select(null)} />
  );

  return (
    <section>
      {selected && completed.some(row => isRecord(row) && row.id === selected) && <p role="status">Saved test complete.</p>}
      <h3>Saved study sessions</h3>
      {entries.length ? <ul>{entries.map(entry => <li key={entry.id}>
        <NativeButton type="button" onClick={() => select(entry.id)}>Resume {entry.label}</NativeButton>
      </li>)}</ul> : <p>No tests waiting to resume.</p>}
      {completed.length > 0 && <>
        <h4>Completed tests</h4>
        <ul>{completed.map((row, index) => {
          if (!isRecord(row)) return null;
          const scores = history.flatMap(record => isRecord(record) && record.sessionId === row.id
            && typeof record.score === 'number' && Number.isFinite(record.score) ? [record.score] : []);
          const average = scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) * 100 / scores.length) : null;
          return <li key={index}>{String(row.scopeLabel ?? 'Saved test')}{average !== null && ' · ' + average + '% average'}
            {typeof row.totalAnswered === 'number' && ' · ' + row.totalAnswered + ' answers'}</li>;
        })}</ul>
      </>}
      <details>
        <summary>Inspect original session data</summary>
        <SavedReviewCopy snapshot={snapshot} />
      </details>
    </section>
  );
}
