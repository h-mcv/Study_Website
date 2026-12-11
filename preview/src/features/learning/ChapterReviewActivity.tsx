import {useState} from 'react';
import {Button,Checkbox,RadioGroup,TextArea} from '../../ui/controls';
import type {ClassCoverage} from './class-coverage';

export function ChapterReviewActivity({coverage,subjectId,chapterId,sectionId}:{coverage:ClassCoverage|null|undefined;subjectId:string;chapterId:string|undefined;sectionId:string|undefined}){
 const chapter=coverage?.chapters.find(c=>c.id===chapterId&&c.subjectId===subjectId);
 const section=chapter?.sections.find(s=>s.id===sectionId&&s.status==='covered');
 const [method,setMethod]=useState('exercise'),[medium,setMedium]=useState('paper'),[response,setResponse]=useState(''),[paperReady,setPaperReady]=useState(false),[submitted,setSubmitted]=useState(false),[checked,setChecked]=useState(false);
 if(!chapter||!section)return <p role="status">This section is no longer confirmed covered. Skip this activity and update your class coverage.</p>;
 return <section className="sl-card sl-stack" aria-label="Covered section practice">
 <h4>{chapter.title} · {section.title}</h4>
 {!submitted?<><RadioGroup label="Study method" value={method} options={[{id:'exercise',label:'Apply knowledge in an exercise'},{id:'recall',label:'Recall from memory (blurting)'},{id:'explain',label:'Explain a concept without notes'}]} onChange={value=>{if(response.trim()||paperReady){if(!window.confirm('Change method and clear the current attempt?'))return;}setMethod(value);setResponse('');setPaperReady(false);}}/>
 <p>{method==='exercise'?'Choose an exercise from this confirmed section that does not require untaught material. Close the solution and work through the problem.':method==='recall'?'Close your notes. Write everything you can remember about this section: key ideas, definitions, relationships, and examples. Leave gaps rather than checking notes yet.':'Choose an idea in this section. Explain it in your own words, including why it works, an example and any limitations. Keep notes closed.'}</p>
 <RadioGroup label="How will you work?" value={medium} options={[{id:'paper',label:'On paper'},{id:'online',label:'Type my response'}]} onChange={value=>{if(response.trim()||paperReady){if(!window.confirm('Change answer method and clear the current attempt?'))return;}setMedium(value);setResponse('');setPaperReady(false);}}/>
 {medium==='paper'?<Checkbox label="I have finished my attempt without looking at the solution or notes" checked={paperReady} onChange={setPaperReady}/>:<TextArea label="My first attempt" rows={8} maxLength={10000} value={response} onChange={event=>setResponse(event.target.value)}/>}
 <Button disabled={medium==='paper'?!paperReady:!response.trim()} onClick={()=>setSubmitted(true)}>Finish attempt and self-check</Button></>:<>
 {medium==='online'&&<><h5>Your first attempt</h5><p style={{whiteSpace:'pre-wrap'}}>{response}</p></>}
 <h5>Compare and correct</h5><p>{method==='exercise'?'Open the worked solution or ask your teacher. Identify the first incorrect or missing step and redo it without looking.':'Open your notes. Identify missing or inaccurate ideas, then close the notes and retrieve those ideas again.'}</p>
 <Checkbox label="I have compared my attempt with my materials and corrected any gaps" checked={checked} onChange={setChecked}/>
 {checked&&<p role="status">Self-check complete. You can finish the activity or keep practising.</p>}</>}
 <p className="sl-help">Your response is a temporary scratchpad, not saved or automatically graded. This activity records study time only; self-checking does not establish mastery or change review dates.</p>
 </section>;
}
