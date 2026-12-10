import {useState} from 'react';
import {Button,Checkbox,RadioGroup,TextArea} from '../../ui/controls';
import {type SourceQuestion} from './study-materials';
import {escalateAssistance,type Assistance} from './saved-practice';
export function MaterialQuestionActivity({question}:{question:SourceQuestion|undefined}){
 const [mode,setMode]=useState('paper'),[response,setResponse]=useState(''),[paperReady,setPaperReady]=useState(false),[submitted,setSubmitted]=useState(false),[assistance,setAssistance]=useState<Assistance>('none');
 if(!question)return <p role="status">This question is no longer available. Skip this activity.</p>;
 function reveal(){setAssistance(old=>escalateAssistance(old,'revealed'));setSubmitted(true);}
 return <section className="sl-card sl-stack" aria-label="Reviewed material question">
  <h4>Question</h4><p style={{whiteSpace:'pre-wrap'}}>{question.prompt}</p>
  {question.maxMarks!==null&&<p>{question.maxMarks} marks</p>}
  {!submitted?<><RadioGroup label="Answer method" options={[{id:'paper',label:'On paper'},{id:'online',label:'Type your answer'}]} value={mode} onChange={setMode}/>
   {mode==='paper'?<Checkbox label="I finished my attempt on paper" checked={paperReady} onChange={setPaperReady}/>:<TextArea label="Answer and workings" rows={6} maxLength={10000} value={response} onChange={e=>setResponse(e.target.value)}/>}
   <Button disabled={mode==='paper'?!paperReady:!response.trim()} onClick={()=>setSubmitted(true)}>Submit attempt and review</Button>
   {question.solution&&<Button variant="outline" onClick={()=>{if(window.confirm('Reveal the solution for guided learning instead of an independent attempt?'))reveal();}}>Show solution for help</Button>}
  </>:<>
   {assistance==='revealed'?<p>Guided learning — solution revealed before submission.</p>:<p>Attempt submitted for self-check.</p>}
   {mode==='online'&&response&&<><h5>Your response</h5><p style={{whiteSpace:'pre-wrap'}}>{response}</p></>}
   <h5>Reviewed solution</h5><p style={{whiteSpace:'pre-wrap'}}>{question.solution||'No solution saved. Check your original resource or ask your teacher.'}</p>
   <p>Source reference: {question.reference}</p>
   {question.teacherMarks!==null&&<p>Original teacher-awarded marks: {question.teacherMarks}/{question.maxMarks}</p>}
   {question.losses.length>0&&<><h5>Previous lost marking points</h5><ul>{question.losses.map((l,i)=><li key={i}>{l.marks} marks · {l.category} · {l.description}</li>)}</ul></>}
   <p className="sl-help">Compare your response with the source. This activity does not claim an independently marked result or automatically change mastery.</p>
  </>}
  <p className="sl-help">Handwritten image upload and automatic marking are not connected in this player yet.</p>
 </section>;
}
