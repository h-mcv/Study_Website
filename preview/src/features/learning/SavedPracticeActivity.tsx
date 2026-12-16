import {useEffect,useState} from 'react';
import {Button,RadioGroup,TextArea,Checkbox} from '../../ui/controls';
import {practicePresentation,type SavedPracticeItem} from './saved-practice';

export function SavedPracticeActivity({item,onExitWarning}:{item:SavedPracticeItem|undefined;onExitWarning?:((warning:string|undefined)=>void)|undefined}){
 const [mode,setMode]=useState('paper'),[response,setResponse]=useState(''),[paperReady,setPaperReady]=useState(false),[submitted,setSubmitted]=useState(false);
 const dirty=!!response.trim()&&!submitted;
 useEffect(()=>{onExitWarning?.(dirty?'Your unsaved practice answer will be lost if you leave. Continue?':undefined);return()=>onExitWarning?.(undefined);},[dirty,onExitWarning]);
 if(!item)return <p role="status">This saved question is no longer available. Skip it to continue.</p>;
 const presentation=practicePresentation(item,submitted);
 return <section className="sl-card sl-stack" aria-label="Saved question practice">
  <h4>Question</h4><p style={{whiteSpace:'pre-wrap'}}>{presentation.prompt}</p>
  {!submitted?<><RadioGroup label="How will you answer?" value={mode} options={[{id:'paper',label:'On paper'},{id:'online',label:'Type my workings'}]} onChange={setMode}/>
   {mode==='paper'?<Checkbox label="I have completed my independent attempt on paper" checked={paperReady} onChange={setPaperReady}/>:<TextArea label="Your answer and workings" rows={6} maxLength={10000} value={response} onChange={event=>setResponse(event.target.value)}/>}
   <Button disabled={mode==='paper'?!paperReady:!response.trim()} onClick={()=>setSubmitted(true)}>Finish attempt and reveal saved correction</Button></>:<>
   {mode==='online'&&<><h5>Your attempt</h5><p style={{whiteSpace:'pre-wrap'}}>{response}</p></>}
   <h5>Previous saved correction</h5><p style={{whiteSpace:'pre-wrap'}}>{item.correction}</p>
   <p>Compare your work with the correction. Check any differences against your notes.</p>
  </>}
  {submitted&&<p className="sl-help">Self-check only; no new mark is saved.</p>}
 </section>;
}
