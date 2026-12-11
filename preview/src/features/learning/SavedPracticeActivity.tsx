import {useState} from 'react';
import {Button,RadioGroup,TextArea,Checkbox} from '../../ui/controls';
import {practicePresentation,type SavedPracticeItem} from './saved-practice';

export function SavedPracticeActivity({item}:{item:SavedPracticeItem|undefined}){
 const [mode,setMode]=useState('paper'),[response,setResponse]=useState(''),[paperReady,setPaperReady]=useState(false),[submitted,setSubmitted]=useState(false);
 if(!item)return <p role="status">This saved question is no longer available. Skip it to continue.</p>;
 const presentation=practicePresentation(item,submitted);
 return <section className="sl-card sl-stack" aria-label="Saved question practice">
  <h4>Question</h4><p style={{whiteSpace:'pre-wrap'}}>{presentation.prompt}</p>
  {!submitted?<><RadioGroup label="How will you answer?" value={mode} options={[{id:'paper',label:'On paper'},{id:'online',label:'Type my workings'}]} onChange={setMode}/>
   {mode==='paper'?<Checkbox label="I have completed my independent attempt on paper" checked={paperReady} onChange={setPaperReady}/>:<TextArea label="Your answer and workings" rows={6} maxLength={10000} value={response} onChange={event=>setResponse(event.target.value)}/>}
   <Button disabled={mode==='paper'?!paperReady:!response.trim()} onClick={()=>setSubmitted(true)}>Finish attempt and reveal saved correction</Button></>:<>
   {mode==='online'&&<><h5>Your attempt</h5><p style={{whiteSpace:'pre-wrap'}}>{response}</p></>}
   <h5>Previous saved correction</h5><p style={{whiteSpace:'pre-wrap'}}>{item.correction}</p>
   <p className="sl-help">Compare your workings. The saved correction may itself need checking. This self-check is not an independently marked result and does not resolve the saved mistake or update mastery. Finish the activity after reviewing it.</p>
  </>}
  <p className="sl-help">No past marks or correction are shown before your attempt. Image upload and automatic marking of handwritten work are not yet available in this activity.</p>
 </section>;
}
