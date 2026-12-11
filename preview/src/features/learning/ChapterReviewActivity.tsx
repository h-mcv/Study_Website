import {useState} from 'react';
import {Button,Checkbox,RadioGroup,TextArea} from '../../ui/controls';
import type {ClassCoverage} from './class-coverage';
import type {SubjectProfile} from '../../data/subject-profile';
import {LocalPracticeAudio} from './LocalPracticeAudio';
import {audioPracticeMethod} from './local-practice-audio';
import {coveredSectionForActivity} from './study-activities';
import {recommendPracticeMethod,subjectPracticeMethods,type PracticeMethod} from './subject-practice-methods';

export function ChapterReviewActivity({coverage,subjectId,chapterId,sectionId,subjectName,profile,minutes,practiceMethods,onSelfCheck}:{coverage:ClassCoverage|null|undefined;subjectId:string;chapterId:string|undefined;sectionId:string|undefined;subjectName:string;profile:SubjectProfile|undefined;minutes:number;practiceMethods:PracticeMethod[]|undefined;onSelfCheck:(method:string|undefined)=>void}){
 const scope=coveredSectionForActivity(coverage,subjectId,chapterId,sectionId);
 const methods=(practiceMethods??subjectPracticeMethods(subjectName,profile)).filter(m=>m.minimum<=minutes);
 const recommended=recommendPracticeMethod(methods,minutes);
 const [method,setMethod]=useState(recommended.id),[medium,setMedium]=useState('paper'),[response,setResponse]=useState(''),[paperReady,setPaperReady]=useState(false),[submitted,setSubmitted]=useState(false),[checked,setChecked]=useState(false);
 const chosen=methods.find(m=>m.id===method)??recommended;
 if(!scope)return <p role="status">This section is no longer confirmed covered. Skip this activity and update your class coverage.</p>;
 const {chapter,section}=scope;
 const offline=chosen.medium==='offline',paper=offline||medium==='paper';
 const clearAttempt=()=>{setResponse('');setPaperReady(false);onSelfCheck(undefined);};
 return <section className="sl-card sl-stack" aria-label="Covered section practice">
 <h4>{chapter.title} · {section.title}</h4>
 {!submitted?<><p>Suggested method: {recommended.label}. Choose another method if it better suits this section or the materials available.</p>
 <RadioGroup label="Study method" value={chosen.id} options={methods.map(m=>({id:m.id,label:m.label}))} onChange={value=>{if(value===chosen.id)return;if(response.trim()||paperReady){if(!window.confirm('Change method and clear the current attempt?'))return;}setMethod(value);clearAttempt();}}/>
 <p>{chosen.attempt}</p></>:null}
 {audioPracticeMethod(chosen.id)&&<LocalPracticeAudio key={chosen.id} locked={submitted||response.trim().length>0||paperReady} review={submitted} onChange={()=>{setPaperReady(false);onSelfCheck(undefined);}}/>}
 {!submitted?<>
 {!offline&&<RadioGroup label="How will you work?" value={medium} options={[{id:'paper',label:'On paper'},{id:'online',label:'Type my response'}]} onChange={value=>{if(value===medium)return;if(response.trim()||paperReady){if(!window.confirm('Change answer method and clear the current attempt?'))return;}setMedium(value);clearAttempt();}}/>}
 {paper?<Checkbox label={offline?'I have finished my attempt using my own materials without viewing the answer':'I have finished my attempt without looking at the solution or notes'} checked={paperReady} onChange={setPaperReady}/>:<TextArea label="My first attempt" rows={8} maxLength={10000} value={response} onChange={event=>setResponse(event.target.value)}/>}
 <Button disabled={paper?!paperReady:!response.trim()} onClick={()=>{onSelfCheck(undefined);setSubmitted(true);}}>Finish attempt and self-check</Button></>:<>
 {!paper&&<><h5>Your first attempt</h5><p style={{whiteSpace:'pre-wrap'}}>{response}</p></>}
 <h5>Compare and correct</h5><p>{chosen.check}</p>
 <Checkbox label="I have compared my attempt with my materials and corrected any gaps" checked={checked} onChange={value=>{setChecked(value);onSelfCheck(value?chosen.id:undefined);}}/>
 {checked&&<p role="status">Self-check complete. You can finish the activity or keep practising.</p>}</>}
 <p className="sl-help">Use your own suitable material; you may select a local recording for listening activities, but the activity does not supply recordings, questions or model answers. Your response is a temporary scratchpad, not saved or automatically graded. Saving the study session records your study time and explicitly self-checked method, not the response itself. Self-checking does not establish mastery or change review dates.</p>
 </section>;
}
