import {useEffect,useState} from 'react';
import {usePracticeDraft,type PracticeDraftBinding} from './usePracticeDraft';
import {Button,Checkbox,RadioGroup,TextArea} from '../../ui/controls';
import type {ClassCoverage} from './class-coverage';
import type {SubjectProfile} from '../../data/subject-profile';
import {LocalPracticeAudio} from './LocalPracticeAudio';
import {audioPracticeMethod} from './local-practice-audio';
import {coveredSectionForActivity} from './study-activities';
import type {Material,SourceQuestion} from './study-materials';
import {recommendGuidedPracticeMethod,subjectPracticeMethods,type PracticeMethod} from './subject-practice-methods';

export function ChapterReviewActivity({coverage,subjectId,chapterId,sectionId,subjectName,profile,minutes,practiceMethods,onSelfCheck,draftBinding,workedModel,onWorkedExampleOpened}:{coverage:ClassCoverage|null|undefined;subjectId:string;chapterId:string|undefined;sectionId:string|undefined;subjectName:string;profile:SubjectProfile|undefined;minutes:number;practiceMethods:PracticeMethod[]|undefined;practiceReason?:string|undefined;onSelfCheck:(method:string|undefined)=>void;draftBinding?:PracticeDraftBinding|undefined;workedModel?:{question:SourceQuestion;material:Material}|undefined;onWorkedExampleOpened?:(questionId:string)=>void}){
 const scope=coveredSectionForActivity(coverage,subjectId,chapterId,sectionId);
 const allMethods=practiceMethods??subjectPracticeMethods(subjectName,profile);
 const recommended=recommendGuidedPracticeMethod(allMethods,minutes);
 const {draft,update,restored,failed,enabled}=usePracticeDraft(draftBinding,recommended.id);
 const {method,mode:medium,response,submitted}=draft;
 const [paperReady,setPaperReady]=useState(false),[checked,setChecked]=useState(false),[openedExample,setOpenedExample]=useState('');
 const methods=allMethods.filter(m=>m.minimum<=minutes||m.id===method);
 const chosen=methods.find(m=>m.id===method)??recommended;
 const invalid=restored&&!allMethods.some(m=>m.id===method);
 // A restored answer is not proof of self-checking; require a fresh explicit confirmation.
 useEffect(()=>{onSelfCheck(undefined);},[onSelfCheck]);
 useEffect(()=>{if(invalid)onSelfCheck(undefined);},[invalid,onSelfCheck]);
 if(!scope)return <p role="status">This section is no longer confirmed covered. Skip this activity and update your class coverage.</p>;
 const {chapter,section}=scope;
 const offline=chosen.medium==='offline',paper=offline||medium==='paper';
 const supported=chosen.supported===true;
 const exampleKey=workedModel?JSON.stringify([workedModel.question.id,workedModel.question.reviewedAt,workedModel.question.sectionIds]):'';
 const clearAttempt=(patch:{method?:string;mode?:'paper'|'online'}={})=>{update({...patch,response:'',submitted:false});setPaperReady(false);setChecked(false);onSelfCheck(undefined);};
 return <section className="sl-card sl-stack" aria-label="Covered section practice">
 <h4>{chapter.title} · {section.title}</h4>
 {enabled&&(failed||restored)&&<p role="status">{failed?'Draft storage unavailable. Keep a copy before leaving.':'Draft restored. Recordings are not retained.'}</p>}
 {invalid?<><p role="status">The previous practice method is no longer available for this section. Keep a copy of your response before restarting.</p><p style={{whiteSpace:'pre-wrap'}}>{response}</p><Button variant="outline" onClick={()=>{if(window.confirm('Clear this draft and restart with the suggested method?'))clearAttempt({method:recommended.id});}}>Restart practice</Button></>:<>
 {!submitted?<><p><strong>{chosen.label}</strong></p><details className="sl-disclosure"><summary>Change study method</summary>
 <RadioGroup label="Study method" value={chosen.id} options={methods.map(m=>({id:m.id,label:m.label}))} onChange={value=>{if(value===chosen.id)return;if(response.trim()||paperReady){if(!window.confirm('Change method and clear the current attempt?'))return;}clearAttempt({method:value});}}/></details>
 <p>{chosen.attempt}</p></>:null}
 {audioPracticeMethod(chosen.id)&&<LocalPracticeAudio key={chosen.id} locked={submitted||response.trim().length>0||paperReady} review={submitted} onChange={()=>{setPaperReady(false);onSelfCheck(undefined);}}/>}
 {!submitted?<>
 {!offline&&<RadioGroup label="How will you work?" value={medium} options={[{id:'paper',label:'On paper'},{id:'online',label:'Type my response'}]} onChange={value=>{if(value===medium)return;if(response.trim()||paperReady){if(!window.confirm('Change answer method and clear the current attempt?'))return;}if(value==='paper'||value==='online')clearAttempt({mode:value});}}/>}
 
 {supported&&workedModel&&onWorkedExampleOpened&&<section className="sl-card sl-stack" aria-label="Reviewed worked solution"><p><strong>{workedModel.material.title}</strong> · {workedModel.question.reference}</p><p style={{whiteSpace:'pre-wrap'}}>{workedModel.question.prompt}</p>
 {openedExample===exampleKey?<><h5>Reviewed solution or marking guidance</h5><p style={{whiteSpace:'pre-wrap'}}>{workedModel.question.solution}</p><Button variant="outline" onClick={()=>setOpenedExample('')}>Hide solution and reconstruct a step</Button></>:<Button variant="outline" onClick={()=>{onWorkedExampleOpened(workedModel.question.id);setOpenedExample(exampleKey);}}>Study the reviewed solution</Button>}</section>}
 {supported&&!workedModel&&<p className="sl-help">Use a textbook or teacher's worked example.</p>}
 {paper?<Checkbox label={supported?'I have studied the model and tried to reconstruct the missing step':offline?'I have finished my attempt using my own materials without viewing the answer':'I have finished my attempt without looking at the solution or notes'} checked={paperReady} onChange={setPaperReady}/>:<TextArea label={supported?"My reconstructed step or explanation":"My first attempt"} rows={8} maxLength={10000} value={response} onChange={event=>update({response:event.target.value})}/>}
 <Button disabled={paper?!paperReady:!response.trim()} onClick={()=>{onSelfCheck(undefined);update({submitted:true});}}>{supported?"Finish supported practice and self-check":"Finish attempt and self-check"}</Button></>:<>
 {!paper&&<><h5>{supported?"Your reconstructed step or explanation":"Your first attempt"}</h5><p style={{whiteSpace:'pre-wrap'}}>{response}</p></>}
 <h5>Compare and correct</h5><p>{chosen.check}</p>
 <Checkbox label={supported?"I have checked the step and explained the reasoning using a trusted model":"I have compared my attempt with my materials and corrected any gaps"} checked={checked} onChange={value=>{setChecked(value);onSelfCheck(value?chosen.id:undefined);}}/>
 {checked&&<p role="status">Self-check complete. You can finish the activity or keep practising.</p>}</>}
 <details className="sl-disclosure sl-study-utility"><summary>About your response</summary><p className="sl-help">Use your own materials. Typed work stays in this tab; self-checking records practice, not marks.</p></details>
 </>}
 </section>;
}
