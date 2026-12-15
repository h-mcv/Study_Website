import {NativeButton} from '../../ui/native-controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {readTime} from '../planner/planner-model';
import {AssessmentDialog} from './AssessmentDialog';
import {assessmentContrast,assessmentDate,assessmentSubjectColor,assessmentTime,testConfidence,type Sitting} from './legacy-assessment-display';

const confidence={good:['🟢','Looking good'],ok:['🟡','Could use more work'],bad:['🔴','Needs more study'],unknown:['⚪','Not enough info yet']} as const;
export function LegacyAssessmentTest({snapshot,sitting,close,edit,enterResult}:{snapshot:LegacyStudySnapshot;sitting:Sitting;close:()=>void;edit?:()=>void;enterResult?:()=>void}){
 const rating=testConfidence(snapshot,sitting),[icon,label]=confidence[rating.level];
 const color=assessmentSubjectColor(snapshot,sitting.subjectId),start=readTime(sitting.time);
 return <AssessmentDialog title={sitting.subject+' test'} wide close={close} actions={<>
  <NativeButton type="button" className="button" onClick={close}>Close</NativeButton>
  {edit&&<NativeButton type="button" className="button ghost" onClick={edit}>Edit test</NativeButton>}
  {enterResult&&<NativeButton type="button" className="button primary" onClick={enterResult}>Enter results</NativeButton>}
 </>}>
  <div className="event-detail">
   <div className="event-preview" style={{background:color,color:assessmentContrast(color)}}><strong>{sitting.subject}</strong><div className="small">{assessmentDate(sitting.date,{weekday:'long',month:'long',day:'numeric'})}{start!==null?' · '+assessmentTime(start):''}</div></div>
   <div className="assessment-confidence"><div aria-hidden="true">{icon}</div><h3>{label}</h3><p className="small">{rating.detail}</p></div>
   {sitting.topicsUnknown?<p className="small assessment-topics">Topics: could be anything already covered in class.</p>:!!rating.topics.length&&<div className="assessment-topics"><h3>Topics on this test</h3><div className="list">{rating.topics.map(topic=><div className="topic-row" key={topic.id}><span>{topic.label}</span><span className="small">{topic.studied?'Studied '+assessmentDate(topic.studied):'Not studied yet'}</span></div>)}</div></div>}
  </div>
 </AssessmentDialog>;
}
