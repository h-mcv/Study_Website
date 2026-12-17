import {useCallback,useEffect,useRef,useState,type ReactNode} from 'react';
import {Button} from '../../ui/controls';
import {preferredAnswerMode,type SavedPracticeItem} from './saved-practice';
import {WrittenMaterialQuestionActivity} from './MaterialQuestionActivity';
import type {SourceQuestion} from './study-materials';
import type {createStudyAiJson} from '../../data/study-ai-json';
export function SavedPracticeActivity({item,onExitWarning,request,sessionId,subjectName='',renderSmart}:{item:SavedPracticeItem|undefined;onExitWarning?:((warning:string|undefined)=>void)|undefined;request?:ReturnType<typeof createStudyAiJson>|undefined;sessionId:string;subjectName?:string;renderSmart?:(warn:(warning:string|undefined)=>void)=>ReactNode}){
 const initial=item?.answerMode??preferredAnswerMode(item?.prompt??'',subjectName);
 const [smart,setSmart]=useState(!!renderSmart&&initial==='online');
 const [smartVisited,setSmartVisited]=useState(smart),[paperVisited,setPaperVisited]=useState(!smart);
 const warnings=useRef<{smart?:string|undefined;paper?:string|undefined}>({});
 const warnSmart=useCallback((warning:string|undefined)=>{warnings.current.smart=warning;onExitWarning?.(warnings.current.smart||warnings.current.paper);},[onExitWarning]);
 const warnPaper=useCallback((warning:string|undefined)=>{warnings.current.paper=warning;onExitWarning?.(warnings.current.smart||warnings.current.paper);},[onExitWarning]);
 useEffect(()=>()=>onExitWarning?.(undefined),[onExitWarning]);
 function switchMode(){if(smart)setPaperVisited(true);else setSmartVisited(true);setSmart(v=>!v);}
 if(!item)return <p role="status">This saved question is no longer available. Skip it to continue.</p>;
 const question:SourceQuestion={id:item.id,materialId:'saved-practice',reference:'Saved practice question',prompt:item.prompt,solution:item.correction,sectionIds:[],minutes:15,maxMarks:item.maxMarks??null,teacherMarks:null,losses:[],reviewedAt:0};
 return <section className="sl-stack" aria-label="Saved question practice">
  {renderSmart&&<Button variant="outline" onClick={switchMode}>{smart?'Answer on paper instead':'Use original Smart Test instead'}</Button>}
  {renderSmart&&smartVisited&&<div hidden={!smart}>{renderSmart(warnSmart)}</div>}
  {paperVisited&&<div hidden={smart}><WrittenMaterialQuestionActivity question={question} request={request} save={undefined} sessionId={sessionId} defaultMode={renderSmart?'paper':initial} subjectName={subjectName} solutionLabel="Previous saved correction" allowModeSwitch={!renderSmart} onExitWarning={warnPaper}/></div>}
 </section>;
}
