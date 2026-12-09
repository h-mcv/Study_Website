import { useEffect, useState, type FormEvent } from 'react';
import { Button, Checkbox, RadioGroup, TextArea, TextInput } from '../../ui/controls';
import { buildPracticeSet, type PracticeQuestion } from '../../../design-system/subject-models/practice-set';
import { createExamSession, sessionSummary, transitionExam, type ExamAction, type ExamSession } from '../../../design-system/subject-models/exam-session';

type Sample=PracticeQuestion & {prompt:string;solution:string};
const sample=(id:string,topic:string,marks:number,minutes:number,prompt:string,solution:string):Sample=>({
  id,subject:'maths',level:'sample',topics:[topic],year:null,marks,minutes,origin:'generated',
  metadataStatus:'reviewed',usable:true,weak:false,previousMistake:false,prompt,solution
});
const samples:readonly Sample[]=[
 sample('algebra-1','Algebra',5,1,'Solve 3x + 7 = 22.','Subtract 7: 3x = 15. Divide by 3: x = 5.'),
 sample('algebra-2','Algebra',8,2,'Expand and simplify (x + 2)(x − 3).','x² − 3x + 2x − 6 = x² − x − 6.'),
 sample('number-1','Number',5,1,'Find 15% of 240.','0.15 × 240 = 36.'),
 sample('number-2','Number',5,1,'A price of €80 is reduced by 25%. Find the sale price.','80 × 0.75 = €60.'),
 sample('geometry-1','Geometry',8,2,'A right triangle has perpendicular sides 6 cm and 8 cm. Find the hypotenuse.','By Pythagoras: √(36 + 64) = 10 cm.'),
 sample('geometry-2','Geometry',6,2,'Find the area of a triangle with base 12 cm and perpendicular height 7 cm.','½ × 12 × 7 = 42 cm².')
];
const now=()=>Math.floor(performance.now()/1000);
const formatTime=(seconds:number)=>Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');

export function SampleExamPractice(){
 const [topics,setTopics]=useState<string[]>(['Algebra','Number','Geometry']);
 const [mode,setMode]=useState<ExamSession['mode']>('flexible');
 const [session,setSession]=useState<ExamSession|null>(null);
 const [confirmFinish,setConfirmFinish]=useState(false);
 const [error,setError]=useState('');
 const [seed,setSeed]=useState(1);
 const [selection,setSelection]=useState<ReturnType<typeof buildPracticeSet>|null>(null);
 const apply=(action:ExamAction)=>{
   const timestamp=now();
   setSession(previous=>previous?transitionExam(previous,action,Math.max(timestamp,previous.observedAt)):previous);
 };
 useEffect(()=>{
   if(session?.status!=='running')return;
   const tick=()=>{const timestamp=now();setSession(previous=>previous?transitionExam(previous,{type:'tick'},Math.max(timestamp,previous.observedAt)):previous);};
   const interval=window.setInterval(tick,250);
   document.addEventListener('visibilitychange',tick);
   return()=>{window.clearInterval(interval);document.removeEventListener('visibilitychange',tick);};
 },[session?.status]);
 const hasWork=Boolean(session&&session.status!=='submitted'&&session.questions.some(question=>question.answer.trim()));
 useEffect(()=>{
   if(!hasWork)return;
   const prevent=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
   window.addEventListener('beforeunload',prevent);return()=>window.removeEventListener('beforeunload',prevent);
 },[hasWork]);
 function start(event:FormEvent<HTMLFormElement>){
   event.preventDefault();
   const form=new FormData(event.currentTarget);
   try{
     if(!topics.length)throw Error('Choose at least one topic.');
     const maxMinutes=Number(form.get('minutes'));
     const result=buildPracticeSet({questions:samples,subject:'maths',level:'sample',topics,years:[],
       maxQuestions:Number(form.get('count')),maxMarks:Number(form.get('marks')),maxMinutes,preferWeak:false,preferMistakes:false,seed});
     if(!result.questionIds.length)throw Error(result.notice);
     const state=createExamSession(crypto.randomUUID(),result.questionIds,maxMinutes*60,mode,now());
     setSession(transitionExam(state,{type:'start'},state.observedAt));setSelection(result);setConfirmFinish(false);setError('');setSeed(s=>(s+1)>>>0);
   }catch(reason){setError(reason instanceof Error?reason.message:'Unable to start practice.');}
 }
 function exportAnswers(){
   if(!session)return;
   const content={kind:'studylc-sample-practice',version:1,session,questions:session.questions.map(q=>({id:q.id,prompt:samples.find(sample=>sample.id===q.id)?.prompt??''}))};
   const url=URL.createObjectURL(new Blob([JSON.stringify(content,null,2)],{type:'application/json'}));
   const a=document.createElement('a');a.href=url;a.download='sample-practice-answers.json';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 if(!session)return <form className="sl-ui sl-tool sl-stack" onSubmit={start}>
   <fieldset className="sl-fieldset"><legend>Topics</legend>{['Algebra','Number','Geometry'].map(topic=><Checkbox key={topic} label={topic} checked={topics.includes(topic)} onChange={value=>setTopics(current=>value?[...current,topic]:current.filter(item=>item!==topic))}/>)}</fieldset>
   <div className="planner-fields">
     <TextInput name="minutes" label="Practice time (minutes)" type="number" min={1} max={60} defaultValue={5} required/>
     <TextInput name="count" label="Maximum questions" type="number" min={1} max={6} defaultValue={3} required/>
     <TextInput name="marks" label="Maximum sample marks" type="number" min={1} max={40} defaultValue={25} required/>
   </div>
   <RadioGroup label="Timing mode" value={mode} options={[{id:'flexible',label:'Flexible (can pause)'},{id:'strict',label:'Strict (no pause)'}]} onChange={value=>setMode(value==='strict'?'strict':'flexible')}/>
   <Button type="submit">Start sample practice</Button>
   {error&&<p role="alert">{error}</p>}
 </form>;
 const active=session.questions.find(q=>q.id===session.activeQuestion);
 const question=samples.find(q=>q.id===session.activeQuestion);
 const summary=sessionSummary(session);
 if(!active||!question)return <p role="alert">Sample question unavailable. Export your answers before leaving.</p>;
 const finished=session.status==='submitted';
 return <section className="sl-ui sl-tool sl-stack" aria-label="Sample exam session">
   <div className="sl-card sl-stack">
     <div className="sl-row"><span className="sl-help">Sample practice · {selection?.marks??0} illustrative marks</span><span className="sl-grow"/><output role="timer" aria-label="Practice time remaining" className="sl-metric">{formatTime(session.remaining)}</output></div>
     <progress className="sl-progress" aria-label="Time used" value={session.duration-session.remaining} max={session.duration}/>
     <p role="status">{finished?'Practice submitted.':session.status==='expired'?'Time is up. Your work is still available; additional edits will be flagged.':session.status==='paused'?'Paused':'Practice running'}</p>
     {!finished&&<div className="sl-row">
       {session.mode==='flexible'&&session.status==='running'&&<Button variant="outline" onClick={()=>apply({type:'pause'})}>Pause practice</Button>}
       {session.status==='paused'&&<Button onClick={()=>apply({type:'resume'})}>Resume practice</Button>}
       <Button variant="outline" onClick={()=>setConfirmFinish(true)}>Finish practice</Button>
     </div>}
   </div>
   {selection?.uncoveredTopics.length?<p className="sl-help">Topics not covered: {selection.uncoveredTopics.join(', ')}</p>:null}
   <nav className="sl-row" aria-label="Sample questions">{session.questions.map((q,i)=><Button key={q.id} variant={q.id===session.activeQuestion?'secondary':'outline'} aria-current={q.id===session.activeQuestion?'step':undefined} onClick={()=>apply({type:'select',id:q.id})}>Q{i+1}{q.flagged?' ⚑':q.answer.trim()?' ✓':''}</Button>)}</nav>
   <h3>{question.topics.join(', ')} · {question.marks} sample marks</h3>
   <p>{question.prompt}</p>
   <TextArea label="Your working and answer" value={active.answer} maxLength={20000} readOnly={finished} onChange={event=>apply({type:'answer',id:active.id,value:event.target.value})}/>
   {!finished&&<Checkbox label="Flag for review" checked={active.flagged} onChange={value=>apply({type:'flag',id:active.id,value})}/>}
   {finished&&<div className="sl-card sl-stack"><h4>Worked answer</h4><p>{question.solution}</p><p className="sl-help">Compare your working yourself. This sample does not award an official grade.</p></div>}
   {confirmFinish&&!finished&&<div className="sl-card sl-stack"><strong>Submit this practice?</strong><p>{summary.unanswered} unanswered; answers become read-only after submission.</p><div className="sl-row"><Button variant="outline" onClick={()=>setConfirmFinish(false)}>Keep working</Button><Button onClick={()=>{apply({type:'finish'});setConfirmFinish(false);}}>Confirm submission</Button></div></div>}
   {finished&&<div className="sl-card sl-stack"><h3>Practice review</h3><p>{summary.answered} answered · {summary.unanswered} unanswered · {summary.flagged.length} flagged</p><p>Elapsed time: {formatTime(summary.elapsed)}</p>
     {summary.questionSeconds.map((item,i)=><p key={item.id}>Question {i+1}: {formatTime(item.seconds)}{summary.postExpiryEdits.includes(item.id)?' · edited after time expired':''}</p>)}
     <Button variant="outline" onClick={()=>{setSession(null);setSelection(null);}}>Create another sample</Button>
   </div>}
   <Button variant="outline" onClick={exportAnswers}>Download my answers</Button>
   <p className="sl-help">This preview keeps answers in memory only. Download them before leaving or starting another sample. No account data or mastery scores are changed.</p>
 </section>;
}
