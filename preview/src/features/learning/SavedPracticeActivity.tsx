import {useState,type ReactNode} from 'react';
import {Button} from '../../ui/controls';
import {preferredAnswerMode,type SavedPracticeItem} from './saved-practice';
import {WrittenMaterialQuestionActivity} from './MaterialQuestionActivity';
import type {SourceQuestion} from './study-materials';
import type {createStudyAiJson} from '../../data/study-ai-json';
export function SavedPracticeActivity({item,onExitWarning,request,sessionId,subjectName='',renderSmart}:{item:SavedPracticeItem|undefined;onExitWarning?:((warning:string|undefined)=>void)|undefined;request?:ReturnType<typeof createStudyAiJson>|undefined;sessionId:string;subjectName?:string;renderSmart?:()=>ReactNode}){
 const initial=item?.answerMode??preferredAnswerMode(item?.prompt??'',subjectName);
 const [smart,setSmart]=useState(!!renderSmart&&initial==='online');
 if(!item)return <p role="status">This saved question is no longer available. Skip it to continue.</p>;
 const question:SourceQuestion={id:item.id,materialId:'saved-practice',reference:'Saved practice question',prompt:item.prompt,solution:item.correction,sectionIds:[],minutes:15,maxMarks:item.maxMarks??null,teacherMarks:null,losses:[],reviewedAt:0};
 return <section className="sl-stack" aria-label="Saved question practice">
  {renderSmart&&<Button variant="outline" onClick={()=>setSmart(v=>!v)}>{smart?'Answer on paper instead':'Use original Smart Test instead'}</Button>}
  {renderSmart&&smart&&renderSmart()}
  {!smart&&<WrittenMaterialQuestionActivity question={question} request={request} save={undefined} sessionId={sessionId} defaultMode={renderSmart?'paper':initial} subjectName={subjectName} solutionLabel="Previous saved correction" onExitWarning={onExitWarning}/>}
 </section>;
}
