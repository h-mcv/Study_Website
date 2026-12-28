import {PracticeCalculatorLayout} from './PracticeCalculator';
import { NativeButton, NativeTextArea } from '../../ui/native-controls';
import { useEffect,useLayoutEffect,useMemo,useRef,useState } from 'react';
import {assessWorking,readWorkingResponses,workingStepLabel} from './working-recall';
import {algebraResponseScore,algebraCriterionLabel,isAlgebraSolutionMode} from './algebra-recall';
import {numericCriterionLabel,numericResponseScore} from './numeric-recall';
import {guidedExactRefillScope,advanceGuidedExact} from '../learning/start-guided-review';
import {useResponseDuration} from '../learning/use-response-duration.ts';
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

import { adaptiveRefillScope,guidedGenerationAllowed,isAdaptiveReview } from './adaptive-bank.ts';
import { requestAdaptiveBatch,applyGeneratedQuestions,type GenerationPlan,type GeneratedQuestion } from './adaptive-generation.ts';

import { readDiagramTask } from './stored-diagram-task.ts';
import { GuidedDiagramReview as DiagramReview } from './GuidedDiagramReview';

import { MusicRecording,type ReadRecording } from './MusicRecording.tsx';
import { reviewRecording } from './music-review-source.ts';

type SaveRefill=(plan:GenerationPlan,questions:GeneratedQuestion[],signal:AbortSignal)=>Promise<boolean>;
import { type CourseSpecReader } from '../classes/course-spec-reader.ts';

type AiRequest=ReturnType<typeof createStudyAiJson>;
type SaveStudy = (command: StoredStudyCommand) => Promise<boolean>;

function SessionQuestion({ entry, save, close, snapshot, request, saveRefill, saveExactRefill, readRecording, courseReader, embedded=false,onExitWarning }: { onExitWarning?:((warning:string|undefined)=>void)|undefined;embedded?:boolean;entry: ReadySavedReview; save: SaveStudy; close: () => void; snapshot:LegacyStudySnapshot; request?:AiRequest|undefined;saveRefill:SaveRefill;saveExactRefill:()=>Promise<boolean>;readRecording?:ReadRecording|undefined;courseReader?:CourseSpecReader|undefined }) {
  const model = studyQuestion(entry.current,snapshot);
  const diagram=useMemo(()=>readDiagramTask(snapshot,entry.current),[snapshot,entry.current]);
  const recording=useMemo(()=>{const library=readStudyDecks(snapshot);return library.status==='ready'?reviewRecording(entry.current,library.decks):{kind:'unavailable' as const};},[snapshot,entry.current]);
  const items = model?.kind === 'timeline' ? model.items : [];
  const [answer, setAnswer] = useState(entry.pendingAnswer);
  const working=model?.kind==='text'?model.workingCriterion:undefined;
  const workingAnswers=working?(readWorkingResponses(answer,working.steps.length)??working.steps.map(()=>'')):[];
  const [revealedLocally, setRevealed] = useState(false);
  const revealed=revealedLocally||entry.raw.learningRevealedQuestionId===entry.current.id;
  const [marking,setMarking]=useState(false),[markMessage,setMarkMessage]=useState('');
  const pending=useRef<AbortController|null>(null);
  useEffect(()=>()=>pending.current?.abort(),[]);
  const [order, setOrder] = useState(() => {
    const saved = readLegacyReviewResponse(entry.current, entry.raw, entry.pendingAnswer);
    return saved.kind === 'timeline' && items.length ? saved.items.map(item => items.indexOf(item)) : startTimeline(items);
  });
  const result = isRecord(entry.raw.currentResult) ? entry.raw.currentResult : null;
  const savedWorkingResults=result&&Array.isArray(result.workingResults)?result.workingResults:null;
  const savedOrder=readLegacyReviewResponse(entry.current,entry.raw,entry.pendingAnswer);
  const dirty=!result&&!diagram&&(answer!==entry.pendingAnswer||model?.kind==='timeline'&&savedOrder.kind==='timeline'&&JSON.stringify(order.map(i=>items[i]))!==JSON.stringify(savedOrder.items));
  useLayoutEffect(()=>{if(diagram)return;onExitWarning?.(marking?'Answer preparation or marking is still in progress. Leaving may cancel it. Continue?':dirty?'Your current answer has not been saved. Complete it or use Other options to save and pause before leaving. Continue?':undefined);return()=>onExitWarning?.(undefined);},[dirty,marking,diagram,onExitWarning]);
  const cursor = { sessionId: entry.id, questionId: entry.current.id };
  const feed=isAdaptiveReview(entry.raw,entry.queue);
  const [selectedChoice,setSelectedChoice]=useState('');
  const deterministic=model?.kind==='list'||model?.kind==='text'&&!!(model.exactAnswers||model.numericCriterion||model.algebraCriterion||model.workingCriterion);
  const canAiMark=!!request&&!!adaptiveGradingInput(snapshot,entry.current,answer);
  const duration=useResponseDuration(feed&&!result&&!diagram&&recording.kind==='none'&&!entry.pendingAnswer&&!entry.raw.timelineQuestionId);

  async function pause(response: StudyAnswer) {
    if (await save({ kind: feed?'pause-bank':'checkpoint', ...cursor, answer: response })) close();
  }
  // Closing a Smart Test keeps a half-typed answer for next time.
  async function closeReview(){
    if(feed&&!embedded&&!result&&answer&&(model?.kind==='text'||model?.kind==='list'))await pause({kind:'text',value:answer});
    else close();
  }
  async function reveal(){
    if(marking||!answer.trim())return;
    setMarking(true);setMarkMessage('');
    try{if(await save({kind:'reveal',...cursor,answer:{kind:'text',value:answer}}))setRevealed(true);else setMarkMessage('The reveal could not be saved. No model answer has been shown.');}catch{setMarkMessage('The reveal could not be saved. No model answer has been shown.');}finally{setMarking(false);}
  }
  async function grade(response: StudyAnswer) {
    if(working&&response.kind==='text'&&response.selfScore===undefined&&!assessWorking(working,response.value)){setMarkMessage('Use one supported result per checkpoint, or leave a checkpoint blank. Unsupported expressions require self-check. No mark has been saved.');return;}
    if(model?.kind==='text'&&model.algebraCriterion&&response.kind==='text'&&response.selfScore===undefined&&algebraResponseScore(model.algebraCriterion,response.value)===null){setMarkMessage(model.algebraCriterion.mode==='equation'?'Enter one polynomial equation with an equals sign, or compare and self-grade. No mark has been saved.':model.algebraCriterion.mode==='real-solutions'?'Enter exact roots separated by commas, using sqrt(…) for a surd, or no real solutions. Unsupported syntax can be self-graded. No mark has been saved.':model.algebraCriterion.mode==='solutions'?'Enter all rational solutions separated by commas, or compare and self-grade. No mark has been saved.':'Enter one supported polynomial expression, or compare and self-grade. No mark has been saved.');return;}
    if(model?.kind==='text'&&model.numericCriterion&&response.kind==='text'&&response.selfScore===undefined&&numericResponseScore(model.numericCriterion,response.value)===null){setMarkMessage('Enter one supported numerical result with its unit, or compare and self-grade. No mark has been saved.');return;}
    setMarkMessage('');setMarking(true);
    try{if(!await save({ kind: 'grade', ...cursor, answer: response, ...(!revealed?duration():{}) }))setMarkMessage('The mark was not confirmed saved. Please try again.');}catch{setMarkMessage('The mark was not confirmed saved. Please try again.');}finally{setMarking(false);}
  }

  async function advance(){
    if(pending.current)return;
    const scope=adaptiveRefillScope(snapshot,entry,Date.now());
    if(!scope){setMarking(true);setMarkMessage('');try{if(!await save({kind:'advance',...cursor}))setMarkMessage('The next question could not be opened. Please try again.');}catch{setMarkMessage('The next question could not be opened. Please try again.');}finally{setMarking(false);}return;}
    if(guidedExactRefillScope(snapshot,entry,Date.now())){
      setMarking(true);setMarkMessage('');
      try{if(!await saveExactRefill())setMarkMessage('No approved question was confirmed saved. Review the current scope or finish.');}catch{setMarkMessage('Could not prepare an approved question. Saved answers are unchanged.');}finally{setMarking(false);}
      return;
    }
    if(!request){setMarkMessage('AI generation is unavailable. You can finish this review without losing saved answers.');return;}
    const control=new AbortController();pending.current=control;setMarking(true);setMarkMessage('');
    try{
      const batch=await requestAdaptiveBatch(snapshot,scope.deckIds,scope.mode,request,control.signal,courseReader,entry.raw.nativeGuidedFeed===true);
      if(control.signal.aborted)return;
      if(batch.status==='error'){setMarkMessage(batch.message);return;}
      if(!await saveRefill(batch.plan,batch.questions,control.signal))setMarkMessage('No new questions were confirmed saved. Review the account status, or finish the review.');
    }catch{if(!control.signal.aborted)setMarkMessage('Could not generate the next questions. Saved answers are unchanged.');}
    finally{if(pending.current===control){pending.current=null;setMarking(false);}}
  }

  async function markWithAi(){
    const input=adaptiveGradingInput(snapshot,entry.current,answer);
    if(!input||!request||pending.current)return;
    const measured=duration();
    const control=new AbortController();pending.current=control;setMarking(true);setMarkMessage('');
    try{
      const grade=await request(input,decodeAdaptiveGrade,control.signal);
      if(control.signal.aborted)return;
      if(grade.status!=='ready'){setMarkMessage(grade.status==='rate-limited'?'AI marking is rate limited. Your answer has not been graded.':'AI marking unavailable. You can compare and self-grade instead.');return;}
      if(!await save({kind:'grade-ai',...cursor,answer:{kind:'text',value:answer},grade:grade.value,...measured}))setMarkMessage('The mark was not confirmed saved. Review the account status.');
    }catch{if(!control.signal.aborted)setMarkMessage('AI marking failed. Your answer has not been graded.');}
    finally{if(pending.current===control){pending.current=null;setMarking(false);}}
  }
  if(recording.kind==='unavailable'||recording.kind==='ready'&&!readRecording)return <section><NativeButton type="button" onClick={close}>Back to saved sessions</NativeButton><h3>{entry.label}</h3><p role="status">The original source or music extract is unavailable. The saved question has not been overwritten.</p></section>;
  if(diagram)return <DiagramReview task={diagram} embedded={embedded} onExitWarning={onExitWarning} entry={entry} request={request} save={save} close={close} advance={advance} busy={marking} message={markMessage} cancel={()=>{pending.current?.abort();pending.current=null;setMarking(false);setMarkMessage('Generation cancelled. A save already submitted may still complete.');}}/>;
  return (
    <section className={embedded?'study-question-player':undefined}>
      {!embedded&&<><NativeButton type="button" onClick={()=>void closeReview()}>{feed?'✕ Close':'Back to saved sessions'}</NativeButton><h3>{entry.label}</h3></>}
      <p className={embedded?'study-question-progress':undefined}>{feed?String(entry.raw.totalAnswered??0)+' answered · Adaptive review': 'Question '+(entry.index+1)+' of '+entry.queue.length}{entry.raw.stage === 'retry' ? ' · Retry' : ''}</p>
      <h4 className={embedded?'study-question-prompt':undefined}>{entry.current.question}</h4>
      <PracticeCalculatorLayout question={entry.current} enabled={!result&&!revealed&&!!model}>
      {recording.kind==='ready'&&<div className="sl-card"><p>Listen to the saved extract before answering.</p><MusicRecording path={recording.path} start={recording.start} end={recording.end} {...(readRecording?{read:readRecording}:{})}/></div>}
      {!model ? <p>Use the original player for this question format.</p> : result ? (
        <div className="flashcard-face">
          <h4>Saved result{typeof result.score === 'number' && ' · ' + Math.round(result.score * 100) + '%'}</h4>
          {typeof result.feedback === 'string' && <p>{result.feedback}</p>}
          {entry.pendingAnswer && !working&&<p className="card-text">{entry.pendingAnswer}</p>}
          {working&&<><h5>Reviewed checkpoint results</h5><ol>{working.steps.map((step,i)=><li key={step.label}><strong>{step.label} ({step.points} points)</strong><p>Your result: {workingAnswers[i]||'Not entered'}</p>{savedWorkingResults&&<p>{savedWorkingResults[i]==='correct'?step.points+' / '+step.points+' points':savedWorkingResults[i]==='omitted'?'Omitted · 0 points':'Unmatched · 0 points'}</p>}<p>Reviewed result: {workingStepLabel(step)}</p></li>)}</ol><p>Checkpoint credit is independent of working and does not include error-carried-forward marks.</p></>}
          {model.kind === 'timeline' ? <ol>{model.items.map(item => <li key={item}>{item}</li>)}</ol>
            : <p className="card-text">{model.answer}</p>}
          {model.kind==='text'&&model.exactAnswers&&<p>Accepted exact answers: {model.exactAnswers.join(' · ')}</p>}
          {model.kind==='text'&&model.algebraCriterion&&<p>{isAlgebraSolutionMode(model.algebraCriterion.mode)?'Reviewed solution set:':model.algebraCriterion.mode==='equation'?'Reviewed equivalent equation:':'Reviewed equivalent expression:'} {algebraCriterionLabel(model.algebraCriterion)}. Final expression only; compare your working separately.</p>}
          {model.kind==='text'&&model.numericCriterion&&<p>Reviewed numerical result: {numericCriterionLabel(model.numericCriterion)}. Final answer only; compare your working with the model.</p>}
          <NativeButton unstyled={embedded} className={embedded?'button primary study-question-complete':undefined} type="button" disabled={marking} onClick={() => void advance()}>
            {marking?'Preparing more questions…':feed?'Next question':entry.index + 1 < entry.queue.length ? 'Next question' : entry.retryQueue.length ? 'Start retry round' : 'Finish saved test'}
          </NativeButton>
          {feed&&(!embedded||markMessage)&&<NativeButton type="button" disabled={marking} onClick={()=>{if(window.confirm('Finish this adaptive review? Your graded answers remain saved.'))void save({kind:'finish-bank',...cursor});}}>Finish review</NativeButton>}
          {marking&&<NativeButton type="button" onClick={()=>{pending.current?.abort();pending.current=null;setMarking(false);setMarkMessage('Generation cancelled. A save already submitted may still complete.');}}>Cancel generation</NativeButton>}
          {markMessage&&<p role="status">{markMessage}</p>}
        </div>
      ) : model.kind === 'choice' ? (
        <><div className={embedded?'study-question-choices':'study-actions'}>{model.choices.map(choice => <NativeButton key={choice} type="button" disabled={marking} aria-pressed={embedded?selectedChoice===choice:undefined}
          onClick={() => embedded?setSelectedChoice(choice):void grade({ kind: 'choice', selected: choice })}>{choice}</NativeButton>)}</div>{embedded&&<div className="study-actions"><NativeButton unstyled className="button primary study-question-complete" type="button" disabled={marking||!selectedChoice} onClick={()=>void grade({kind:'choice',selected:selectedChoice})}>{marking?'Marking…':'Complete'}</NativeButton></div>}{markMessage&&<p role="status">{markMessage}</p>}</>
      ) : model.kind === 'timeline' ? (
        <>
          <TimelineOrder items={items} order={order} change={setOrder} />
          <div className="study-actions">
            <NativeButton unstyled={embedded} className={embedded?'button primary study-question-complete':undefined} type="button" disabled={marking} onClick={() => void grade({ kind: 'timeline', order: order.map(index => items[index]!) })}>{marking?'Marking…':embedded?'Complete':'Check and save'}</NativeButton>
            {!embedded&&<NativeButton type="button" disabled={marking} onClick={() => void pause({ kind: 'timeline', order: order.map(index => items[index]!) })}>Save answer and pause</NativeButton>}
          </div>{markMessage&&<p role="status">{markMessage}</p>}
        </>
      ) : (
        <>
          {model.kind==='text'&&model.algebraCriterion&&<p className="sl-help">{model.algebraCriterion.mode==='equation'?'Enter an equation with one equals sign.':model.algebraCriterion.mode==='real-solutions'?'Enter exact roots separated by commas. Use sqrt(…), ±, or no real solutions.':model.algebraCriterion.mode==='solutions'?'Enter all roots, separated by commas, as fractions or exact decimals.':model.algebraCriterion.mode==='expanded'?'Enter an expanded polynomial with like terms collected.':model.algebraCriterion.mode==='factorised'?'Enter a fully factorised product of linear factors.':'Enter a polynomial in '+model.algebraCriterion.variable+'.'}</p>}
          {model.kind==='text'&&model.numericCriterion&&<p className="sl-help">Enter your numerical answer with units, if required.</p>}
          {working?<div className="sl-stack"><p>Enter each checkpoint result. Leave unknown results blank, or enter ? to omit all.</p>{working.steps.map((step,i)=><label key={step.label}>{step.label} ({step.points} practice points)<NativeTextArea rows={1} maxLength={300} disabled={marking||revealed} value={workingAnswers[i]??''} onChange={event=>{const values=[...workingAnswers];values[i]=event.currentTarget.value.replace(/[\r\n]/g,' ');setAnswer(values.join('\n'));}}/></label>)}</div>:<label>{model.kind === 'list' ? 'Your answer, one item per line' : 'Your answer'}
            <NativeTextArea aria-label={model.kind==='list'?'Your answer, one item per line':'Your answer'} value={answer} disabled={marking||revealed} onChange={event => setAnswer(event.currentTarget.value)} rows={4} maxLength={3000} />
          </label>}
          {revealed && model.kind === 'text' && <div className="flashcard-face">
            <h4>Model answer</h4>
            <p className="card-text">{model.answer}</p>
            {working&&<ol>{working.steps.map(step=><li key={step.label}>{step.label}: {workingStepLabel(step)}</li>)}</ol>}
            {model.exactAnswers&&<p>Accepted exact answers: {model.exactAnswers.join(' · ')}</p>}
            {model.algebraCriterion&&<p>{isAlgebraSolutionMode(model.algebraCriterion.mode)?'Reviewed solution set:':'Reviewed equivalent expression:'} {algebraCriterionLabel(model.algebraCriterion)}</p>}
            {model.numericCriterion&&<p>Reviewed numerical result: {numericCriterionLabel(model.numericCriterion)}</p>}
            <div className="study-actions">{([[1, 'Got it'], [0.5, 'Partly'], [0, 'Missed it']] as const).map(([score, label]) => (
              <NativeButton type="button" key={score} disabled={marking||!answer.trim()} onClick={() => void grade({ kind: 'text', value: answer, selfScore: score })}>
                {label}
              </NativeButton>
            ))}</div>
          </div>}
          {embedded?<><div className="study-actions">
            {!revealed&&<NativeButton unstyled className="button primary study-question-complete" type="button" disabled={marking||!answer.trim()} onClick={()=>void (deterministic?grade({kind:'text',value:answer}):canAiMark?markWithAi():reveal())}>{marking?'Marking…':'Complete'}</NativeButton>}
            {marking&&pending.current&&<NativeButton type="button" onClick={()=>{pending.current?.abort();pending.current=null;setMarking(false);setMarkMessage('Marking cancelled. A save already submitted may still complete.');}}>Cancel marking</NativeButton>}
          </div>{markMessage&&<p role="status">{markMessage}</p>}
          {!marking&&!revealed&&<details className="study-question-options"><summary>Other options</summary><div className="study-actions">{model.kind==='text'&&(deterministic||canAiMark)&&<NativeButton type="button" disabled={!answer.trim()} onClick={()=>void reveal()}>Compare and self-grade</NativeButton>}<NativeButton type="button" onClick={()=>void pause({kind:'text',value:answer})}>Save answer and pause</NativeButton></div></details>}</>:<div className="study-actions">
            {model.kind === 'list'||model.kind==='text'&&(model.exactAnswers||model.numericCriterion||model.algebraCriterion||model.workingCriterion)&&!revealed ? <NativeButton type="button" disabled={marking||!answer.trim()} onClick={() => void grade({ kind: 'text', value: answer })}>Check and save</NativeButton>
              : !revealed && <NativeButton type="button" disabled={marking||!answer.trim()} onClick={()=>void reveal()}>Compare with model answer</NativeButton>}
            {model.kind==='text'&&(model.exactAnswers||model.numericCriterion||model.algebraCriterion||model.workingCriterion)&&!revealed&&<NativeButton type="button" disabled={marking||!answer.trim()} onClick={()=>void reveal()}>Compare and self-grade instead</NativeButton>}
            {request&&model.kind==='text'&&!revealed&&!model.exactAnswers&&!model.numericCriterion&&!model.algebraCriterion&&!model.workingCriterion&&<NativeButton type="button" disabled={marking||!adaptiveGradingInput(snapshot,entry.current,answer)} onClick={()=>void markWithAi()}>{marking?'Marking answer…':'Mark and save with AI'}</NativeButton>}
            {marking&&<NativeButton type="button" onClick={()=>{pending.current?.abort();pending.current=null;setMarking(false);setMarkMessage('AI marking cancelled. A save already submitted may still complete.');}}>Cancel marking</NativeButton>}
            {markMessage&&<p role="status">{markMessage}</p>}
            <NativeButton type="button" disabled={marking} onClick={() => void pause({ kind: 'text', value: answer })}>Save answer and pause</NativeButton>
          </div>}
        </>
      )}
      </PracticeCalculatorLayout>
    </section>
  );
}

export function GuidedAccountStudySessions({ snapshot, revision, selected, select, save, request, readRecording, courseReader, embedded=false,onStudyActiveChange,onPause,onExitWarning }: {
  snapshot: LegacyStudySnapshot; revision: string; selected: string | null;
  select: (id: string | null) => void; save: SaveAccountChange;embedded?:boolean;request?:AiRequest|undefined;readRecording?:ReadRecording|undefined;courseReader?:CourseSpecReader|undefined;onStudyActiveChange?:((active:boolean)=>void)|undefined;onPause?:()=>void;onExitWarning?:((warning:string|undefined)=>void)|undefined;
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
  if (current) return (
    <SessionQuestion key={JSON.stringify([current.id, current.raw.round, current.index, current.current.id])}
      embedded={embedded} onExitWarning={onExitWarning} entry={current} snapshot={snapshot} request={request} readRecording={readRecording} courseReader={courseReader} save={command => save(revision, state => applyStoredStudyCommand(state, command))}
      saveExactRefill={()=>save(revision,state=>advanceGuidedExact(state,{sessionId:current.id,questionId:current.current.id}))}
      saveRefill={(plan,questions,signal)=>save(revision,state=>{
        if(signal.aborted)return {error:'Generation cancelled.'};
        if(current.raw.nativeGuidedFeed===true&&!guidedGenerationAllowed(state,Date.now()))return {error:'Guided review budget changed. Finish the current review or continue with available due questions.'};
        const updated=applyGeneratedQuestions(state,plan,questions);
        if('error' in updated)return updated;
        return applyStoredStudyCommand(updated.snapshot,{kind:'advance',sessionId:current.id,questionId:current.current.id});
      })} close={onPause&&!embedded&&isAdaptiveReview(current.raw,current.queue)?onPause:() => select(null)} />
  );

  if(embedded)return <p role="status">This review is completed or unavailable. Your saved answers remain in your account.</p>;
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
