import {PracticeCalculatorLayout} from './PracticeCalculator';
import { NativeButton, NativeTextArea } from '../../ui/native-controls';
import { useContext,useEffect,useLayoutEffect,useMemo,useRef,useState } from 'react';
import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { startTimeline,readStudyDecks } from './backup-decks.ts';
import { readLegacyReviewResponse } from './legacy-review-response.ts';
import { readLegacyReviewSessions, type ReadySavedReview } from './legacy-review-sessions.ts';
import { studyQuestion, type StudyAnswer } from './stored-study-question.ts';
import { applyStoredStudyCommand, type StoredStudyCommand } from './stored-study-commands.ts';
import { TimelineOrder } from './TimelineOrder.tsx';
import { SavedReviewCopy } from './SavedReviewSessions.tsx';
import { type SaveAccountChange } from './AccountFlashcardEditor.tsx';

import { adaptiveGradingInput,decodeAdaptiveGrade } from './adaptive-grading.ts';
import { type createStudyAiJson } from '../../data/study-ai-json.ts';

import { adaptiveRefillScope,isAdaptiveReview } from './adaptive-bank.ts';
import {GuidedAccountStudySessions} from './GuidedAccountStudySessions';
import {ParityContext} from '../../parity/presentation';
import {AdaptiveSessionLayout} from './AdaptiveSessionLayout';
import { requestAdaptiveBatch,applyGeneratedQuestions,type GenerationPlan,type GeneratedQuestion } from './adaptive-generation.ts';

import { readDiagramTask } from './stored-diagram-task.ts';
import { DiagramReview } from './DiagramReview';

import { MusicRecording,type ReadRecording } from './MusicRecording.tsx';
import { reviewRecording } from './music-review-source.ts';

type SaveRefill=(plan:GenerationPlan,questions:GeneratedQuestion[],signal:AbortSignal)=>Promise<boolean>;
import { type CourseSpecReader } from '../classes/course-spec-reader.ts';

type AiRequest=ReturnType<typeof createStudyAiJson>;
type SaveStudy = (command: StoredStudyCommand) => Promise<boolean>;

function SessionQuestion({ entry, save, close, snapshot, request, saveRefill, readRecording, courseReader }: { entry: ReadySavedReview; save: SaveStudy; close: () => void; snapshot:LegacyStudySnapshot; request?:AiRequest|undefined;saveRefill:SaveRefill;readRecording?:ReadRecording|undefined;courseReader?:CourseSpecReader|undefined }) {
  const model = studyQuestion(entry.current);
  const diagram=useMemo(()=>readDiagramTask(snapshot,entry.current),[snapshot,entry.current]);
  const recording=useMemo(()=>{const library=readStudyDecks(snapshot);return library.status==='ready'?reviewRecording(entry.current,library.decks):{kind:'unavailable' as const};},[snapshot,entry.current]);
  const items = model?.kind === 'timeline' ? model.items : [];
  const [answer, setAnswer] = useState(entry.pendingAnswer);
  const [revealed, setRevealed] = useState(false);
  const [marking,setMarking]=useState(false),[markMessage,setMarkMessage]=useState('');
  const [saving,setSaving]=useState(false);
  const writing=useRef(false);
  const pending=useRef<AbortController|null>(null);
  useEffect(()=>()=>pending.current?.abort(),[]);
  const [order, setOrder] = useState(() => {
    const saved = readLegacyReviewResponse(entry.current, entry.raw, entry.pendingAnswer);
    return saved.kind === 'timeline' && items.length ? saved.items.map(item => items.indexOf(item)) : startTimeline(items);
  });
  const result = isRecord(entry.raw.currentResult) ? entry.raw.currentResult : null;
  const cursor = { sessionId: entry.id, questionId: entry.current.id };
  const feed=entry.raw.nativeBankFeed===true;
  const parity=!!useContext(ParityContext);
  const adaptive=parity&&isAdaptiveReview(entry.raw,entry.queue);
  async function write(command:StoredStudyCommand){
    if(writing.current)return false;
    writing.current=true;setSaving(true);setMarkMessage('');
    try{
      const saved=await save(command);
      if(!saved)setMarkMessage('The change was not confirmed saved. Review your account status.');
      return saved;
    }finally{writing.current=false;setSaving(false);}
  }
  async function pauseAdaptive(){
    if(marking||writing.current)return;
    const response:StudyAnswer|undefined=result||model?.kind==='choice'?undefined
     :model?.kind==='timeline'?{kind:'timeline',order:order.map(index=>items[index]!)}
     :model?.kind==='text'||model?.kind==='list'?{kind:'text',value:answer}:undefined;
    if(await write({kind:'pause-bank',...cursor,...(response?{answer:response}:{})}))close();
  }


  async function pause(response: StudyAnswer) {
    if (await save({ kind: 'checkpoint', ...cursor, answer: response })) close();
  }
  async function grade(response: StudyAnswer) {
    await write({ kind: 'grade', ...cursor, answer: response });
  }

  async function advance(){
    if(pending.current||writing.current)return;
    const scope=adaptiveRefillScope(snapshot,entry,Date.now());
    if(!scope){await write({kind:'advance',...cursor});return;}
    if(!request){setMarkMessage('AI generation is unavailable. You can finish this review without losing saved answers.');return;}
    const control=new AbortController();pending.current=control;setMarking(true);setMarkMessage('');
    try{
      const batch=await requestAdaptiveBatch(snapshot,scope.deckIds,scope.mode,request,control.signal,courseReader);
      if(control.signal.aborted)return;
      if(batch.status==='error'){setMarkMessage(batch.message);return;}
      if(!await saveRefill(batch.plan,batch.questions,control.signal))setMarkMessage('No new questions were confirmed saved. Review the account status, or finish the review.');
    }catch{if(!control.signal.aborted)setMarkMessage('Could not generate the next questions. Saved answers are unchanged.');}
    finally{if(pending.current===control){pending.current=null;setMarking(false);}}
  }

  async function markWithAi(){
    const input=adaptiveGradingInput(snapshot,entry.current,answer);
    if(!input||!request||pending.current)return;
    const control=new AbortController();pending.current=control;setMarking(true);setMarkMessage('');
    try{
      const grade=await request(input,decodeAdaptiveGrade,control.signal);
      if(control.signal.aborted)return;
      if(grade.status!=='ready'){setMarkMessage(grade.status==='rate-limited'?'AI marking is rate limited. Your answer has not been graded.':'AI marking unavailable. You can compare and self-grade instead.');return;}
      if(!await save({kind:'grade-ai',...cursor,answer:{kind:'text',value:answer},grade:grade.value}))setMarkMessage('The mark was not confirmed saved. Review the account status.');
    }catch{if(!control.signal.aborted)setMarkMessage('AI marking failed. Your answer has not been graded.');}
    finally{if(pending.current===control){pending.current=null;setMarking(false);}}
  }
  if(recording.kind==='unavailable'||recording.kind==='ready'&&!readRecording)return <section><NativeButton type="button" onClick={close}>Back to saved sessions</NativeButton><h3>{entry.label}</h3><p role="status">The original source or music extract is unavailable. The saved question has not been overwritten.</p></section>;
  if(diagram)return <DiagramReview task={diagram} entry={entry} {...(adaptive?{snapshot}:{})} request={request} save={save} close={close} advance={advance} busy={marking} message={markMessage} cancel={()=>{pending.current?.abort();pending.current=null;setMarking(false);setMarkMessage('Generation cancelled. A save already submitted may still complete.');}}/>;
  if(adaptive){
    const working=marking;
    const ready=!!answer.trim();
    const choiceUi=model?.kind==='choice'?<div className="fc-adaptive-choices">
      {model.choices.map((choice,index)=><NativeButton unstyled key={choice} type="button" disabled={!!result||saving}
       className={'fc-adaptive-choice'+(result?(choice===model.answer?' correct':result.selected===choice?' wrong':''):'')}
       onClick={()=>void grade({kind:'choice',selected:choice})}><span className="fc-adaptive-letter" aria-hidden="true">{String.fromCharCode(65+index)}</span>{choice}</NativeButton>)}
     </div>:null;
    const label=entry.current.type==='definition'?'Your definition':entry.current.type==='list'?'Your list':'Your answer';
    const placeholder=entry.current.type==='definition'?'Write a precise definition using the essential key terms…'
     :entry.current.type==='list'?'Write one required item per line…':'Write what you remember, in your own words…';
    return <AdaptiveSessionLayout entry={entry} snapshot={snapshot} onPause={()=>void pauseAdaptive()} busy={working||saving} working={working}>
      <PracticeCalculatorLayout question={entry.current} enabled={!result&&!working&&!revealed&&!!model}>
      {working?<NativeButton unstyled type="button" className="button ghost" onClick={()=>{pending.current?.abort();pending.current=null;setMarking(false);setMarkMessage('Cancelled. A save already submitted may still complete.');}}>Cancel {result?'generation':'marking'}</NativeButton>:<>
       {recording.kind==='ready'&&<MusicRecording path={recording.path} start={recording.start} end={recording.end} {...(readRecording?{read:readRecording}:{})}/>}
       {choiceUi}
       {!result&&model?.kind==='timeline'&&<>
        <TimelineOrder adaptive items={items} order={order} change={setOrder}/>
        <NativeButton unstyled type="button" className="button primary fc-adaptive-submit" disabled={saving} onClick={()=>void grade({kind:'timeline',order:order.map(index=>items[index]!)})}>Check order</NativeButton>
       </>}
       {!result&&(model?.kind==='text'||model?.kind==='list')&&<form className="fc-adaptive-answer-wrap" onSubmit={event=>{
        event.preventDefault();
        if(!ready||saving)return;
        if(model.kind==='list')void grade({kind:'text',value:answer});
        else if(request&&adaptiveGradingInput(snapshot,entry.current,answer))void markWithAi();
        else setRevealed(true);
       }}>
        <label>{label}<NativeTextArea value={answer} disabled={saving} rows={5} maxLength={3000} autoComplete="off" placeholder={placeholder} onChange={event=>setAnswer(event.currentTarget.value)}/></label>
        {!revealed&&<NativeButton unstyled type="submit" className="button primary fc-adaptive-submit" disabled={saving||!ready}>Check answer</NativeButton>}
        {!revealed&&model.kind==='text'&&markMessage&&<NativeButton unstyled type="button" className="button ghost" disabled={saving||!ready} onClick={()=>setRevealed(true)}>Compare with model answer</NativeButton>}
        {revealed&&model.kind==='text'&&<div className="fc-adaptive-model-answer"><strong>Model answer</strong><p>{model.answer}</p>
         <div className="row">{([[1,'Got it'],[0.5,'Partly'],[0,'Missed it']] as const).map(([score,text])=><NativeButton unstyled key={score} type="button" className="button ghost" onClick={()=>void grade({kind:'text',value:answer,selfScore:score})} disabled={saving||!ready}>{text}</NativeButton>)}</div>
        </div>}
       </form>}
       {!model&&<p role="status">This saved question format is unavailable.</p>}
       {result&&model&&<section className={'fc-adaptive-feedback '+(result.correct===true?'is-correct':'is-review')} aria-live="polite">
        <div className="fc-adaptive-feedback-title">{result.correct===true?'✓ Correct':'↻ Review this objective'}{typeof result.score==='number'&&<strong>{Math.round(result.score*100)}%</strong>}</div>
        {typeof result.feedback==='string'&&<p>{model.kind==='choice'&&result.feedback==='Correct.'
          ?'Correct — you identified the right concept.':model.kind==='choice'&&result.feedback==='Review this one again.'
          ?'Not quite. Review the distinction in the explanation.':result.feedback}</p>}
        {(result.correct!==true||model.kind!=='choice')&&<div className="fc-adaptive-model-answer"><strong>Model answer / marking points</strong>{model.kind==='timeline'?<ol>{model.items.map(item=><li key={item}>{item}</li>)}</ol>:<p>{model.answer}</p>}</div>}
        {Array.isArray(result.missing)&&result.missing.length>0&&<div className="fc-adaptive-model-answer"><strong>Important points to improve</strong><p>{result.missing.filter(value=>typeof value==='string').join(' · ')}</p></div>}
        {typeof entry.current.rationale==='string'&&entry.current.rationale&&<div className="fc-adaptive-model-answer"><strong>Why this is right</strong><p>{entry.current.rationale}</p></div>}
        <NativeButton unstyled type="button" className="button primary fc-adaptive-submit" disabled={saving} onClick={()=>void advance()}>Next question <span aria-hidden="true">→</span></NativeButton>
        {markMessage&&<NativeButton unstyled type="button" className="button ghost" disabled={saving} onClick={()=>{if(window.confirm('Finish this adaptive review? Your graded answers remain saved.'))void write({kind:'finish-bank',...cursor});}}>Finish review</NativeButton>}
       </section>}
       {markMessage&&<p role="status">{markMessage}</p>}
      </>}
      </PracticeCalculatorLayout>
     </AdaptiveSessionLayout>;
  }
  return (
    <section>
      <NativeButton type="button" onClick={close}>Back to saved sessions</NativeButton>
      <h3>{entry.label}</h3>
      <p>{feed?String(entry.raw.totalAnswered??0)+' answered · Adaptive review': 'Question '+(entry.index+1)+' of '+entry.queue.length}{entry.raw.stage === 'retry' ? ' · Retry' : ''}</p>
      <h4>{entry.current.question}</h4>
      <PracticeCalculatorLayout question={entry.current} enabled={!result&&!revealed&&!!model}>
      {recording.kind==='ready'&&<div className="sl-card"><p>Listen to the saved extract before answering.</p><MusicRecording path={recording.path} start={recording.start} end={recording.end} {...(readRecording?{read:readRecording}:{})}/></div>}
      {!model ? <p>Use the original player for this question format.</p> : result ? (
        <div className="flashcard-face">
          <h4>Saved result{typeof result.score === 'number' && ' · ' + Math.round(result.score * 100) + '%'}</h4>
          {typeof result.feedback === 'string' && <p>{result.feedback}</p>}
          {entry.pendingAnswer && <p className="card-text">{entry.pendingAnswer}</p>}
          {model.kind === 'timeline' ? <ol>{model.items.map(item => <li key={item}>{item}</li>)}</ol>
            : <p className="card-text">{model.answer}</p>}
          <NativeButton type="button" disabled={marking} onClick={() => void advance()}>
            {marking?'Preparing more questions…':feed?'Continue review':entry.index + 1 < entry.queue.length ? 'Next saved question' : entry.retryQueue.length ? 'Start retry round' : 'Finish saved test'}
          </NativeButton>
          {feed&&<NativeButton type="button" disabled={marking} onClick={()=>{if(window.confirm('Finish this adaptive review? Your graded answers remain saved.'))void save({kind:'finish-bank',...cursor});}}>Finish review</NativeButton>}
          {marking&&<NativeButton type="button" onClick={()=>{pending.current?.abort();pending.current=null;setMarking(false);setMarkMessage('Generation cancelled. A save already submitted may still complete.');}}>Cancel generation</NativeButton>}
          {markMessage&&<p role="status">{markMessage}</p>}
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
            <NativeTextArea value={answer} disabled={marking} onChange={event => setAnswer(event.currentTarget.value)} rows={4} maxLength={3000} />
          </label>
          {revealed && model.kind === 'text' && <div className="flashcard-face">
            <h4>Model answer</h4>
            <p className="card-text">{model.answer}</p>
            <div className="study-actions">{([[1, 'Got it'], [0.5, 'Partly'], [0, 'Missed it']] as const).map(([score, label]) => (
              <NativeButton type="button" key={score} disabled={marking||!answer.trim()} onClick={() => void grade({ kind: 'text', value: answer, selfScore: score })}>
                {label}
              </NativeButton>
            ))}</div>
          </div>}
          <div className="study-actions">
            {model.kind === 'list' ? <NativeButton type="button" disabled={!answer.trim()} onClick={() => void grade({ kind: 'text', value: answer })}>Check and save</NativeButton>
              : !revealed && <NativeButton type="button" disabled={marking||!answer.trim()} onClick={() => setRevealed(true)}>Compare with model answer</NativeButton>}
            {request&&model.kind==='text'&&!revealed&&<NativeButton type="button" disabled={marking||!adaptiveGradingInput(snapshot,entry.current,answer)} onClick={()=>void markWithAi()}>{marking?'Marking answer…':'Mark and save with AI'}</NativeButton>}
            {marking&&<NativeButton type="button" onClick={()=>{pending.current?.abort();pending.current=null;setMarking(false);setMarkMessage('AI marking cancelled. A save already submitted may still complete.');}}>Cancel marking</NativeButton>}
            {markMessage&&<p role="status">{markMessage}</p>}
            <NativeButton type="button" disabled={marking} onClick={() => void pause({ kind: 'text', value: answer })}>Save answer and pause</NativeButton>
          </div>
        </>
      )}
      </PracticeCalculatorLayout>
    </section>
  );
}

export function AccountStudySessions({ snapshot, revision, selected, select, save, request, readRecording, courseReader,onStudyActiveChange,onPause }: {
  snapshot: LegacyStudySnapshot; revision: string; selected: string | null;
  select: (id: string | null) => void; save: SaveAccountChange;request?:AiRequest|undefined;readRecording?:ReadRecording|undefined;courseReader?:CourseSpecReader|undefined;onStudyActiveChange?:((active:boolean)=>void)|undefined;onPause?:()=>void;
}) {
  const read = useMemo(() => readLegacyReviewSessions(snapshot), [snapshot]);
  const entries = read.status === 'ready' ? read.entries.filter(entry => entry.status === 'ready') : [];
  const current = entries.find(entry => entry.id === selected);
  const studying=!!current;
  // Closed Smart Tests stay hidden; the Smart Test button reopens them.
  const listed = entries.filter(entry => !isAdaptiveReview(entry.raw, entry.queue));
  useLayoutEffect(()=>{onStudyActiveChange?.(studying);return ()=>onStudyActiveChange?.(false);},[studying,onStudyActiveChange]);
  const learning = isRecord(snapshot.flashcardLearning) ? snapshot.flashcardLearning : {};
  const history: unknown[] = Array.isArray(learning.reviewHistory) ? learning.reviewHistory : [];
  const sessions: unknown[] = Array.isArray(learning.sessions) ? learning.sessions : [];
  const completed = sessions.filter(row => isRecord(row) && row.status === 'completed').slice(-10).reverse();
  if(current&&(current.raw.nativeGuidedFeed===true||current.queue.some(q=>isRecord(q.taskData)&&['exactRecallAnswers','numericCriterion','algebraCriterion','workingCriterion','mathVariantV1'].some(key=>Object.hasOwn(q.taskData as object,key)))))return <GuidedAccountStudySessions snapshot={snapshot} revision={revision} selected={selected} select={select} save={save} request={request} readRecording={readRecording} courseReader={courseReader} {...(onPause?{onPause}:{})}/>;
  if (current) return (
    <SessionQuestion key={JSON.stringify([current.id, current.raw.round, current.index, current.current.id])}
      entry={current} snapshot={snapshot} request={request} readRecording={readRecording} courseReader={courseReader} save={command => save(revision, state => applyStoredStudyCommand(state, command))}
      saveRefill={(plan,questions,signal)=>save(revision,state=>{
        if(signal.aborted)return {error:'Generation cancelled.'};
        const updated=applyGeneratedQuestions(state,plan,questions);
        if('error' in updated)return updated;
        return applyStoredStudyCommand(updated.snapshot,{kind:'advance',sessionId:current.id,questionId:current.current.id});
      })} close={onPause&&isAdaptiveReview(current.raw,current.queue)?onPause:() => select(null)} />
  );

  return (
    <section>
      {selected && completed.some(row => isRecord(row) && row.id === selected) && <p role="status">Saved test complete.</p>}
      <h3>Saved study sessions</h3>
      {listed.length ? <ul>{listed.map(entry => <li key={entry.id}>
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
