import type {StudyMutation} from '../data/account-study-writer';
import type {LegacyStudySnapshot} from '../data/legacy-snapshot';
import type {createStudyAiJson} from '../data/study-ai-json';
import {AssessmentDialog} from '../features/assessments/AssessmentDialog';
import {LegacyAssessments} from '../features/assessments/LegacyAssessments';
import {LegacyCoursework} from '../features/assessments/LegacyCoursework';
import {applyResultCommand} from '../features/assessments/assessment-model';
import {applyCourseworkCommand} from '../features/assessments/coursework-model';
import {applyExamSetup} from '../features/assessments/exam-setup-model';
import {applyTestCommand} from '../features/assessments/test-model';
import {CaoView} from '../features/cao/CaoView';
import {applyCourseCommand} from '../features/cao/cao-records';
import {SubjectTopics} from '../features/classes/SubjectPage';
import {readClassRecords} from '../features/classes/class-records';
import {applyTopicCommand} from '../features/classes/class-topic-commands';
import {LegacyTaskDialog} from '../features/planner/LegacyTaskDialog';
import {applyPlannerCommand} from '../features/planner/planner-commands';
import type {PlannerData} from '../features/planner/planner-model';
import {variant} from '../site';
import type {StudySearchRecord} from './study-record-search';

const ignorePending=()=>{};
export function StudyRecordTarget({snapshot,data,target,close,save,onSaved,photoRequest}:{
 snapshot:LegacyStudySnapshot;data:PlannerData;target:StudySearchRecord;close:()=>void;save:(mutation:StudyMutation)=>Promise<boolean>;
 onSaved:(message:string)=>void;photoRequest?:ReturnType<typeof createStudyAiJson>;
}){
 if(target.kind==='task'){
  const task=data.tasks.find(item=>item.id===target.id);
  if(task)return <LegacyTaskDialog task={task} data={data} save={command=>save(current=>applyPlannerCommand(current,command))} close={close} onSaved={onSaved}/>;
 }
 if(target.kind==='topic'){
  const subject=readClassRecords(snapshot).find(item=>item.id===target.subjectId&&item.topics.some(topic=>topic.id===target.id));
  if(subject)return <SubjectTopics subject={subject} detailOnly={target.id} onDetailClose={close} save={command=>save(current=>applyTopicCommand(current,command))}/>;
 }
 if(target.kind==='test'||target.kind==='exam')return <LegacyAssessments snapshot={snapshot} searchTarget={{id:target.id,kind:target.kind,close}} saveTest={command=>save(current=>applyTestCommand(current,command))}
  saveEvent={command=>save(current=>applyPlannerCommand(current,command))} saveExamSetup={command=>save(current=>applyExamSetup(current,command))} saveResult={command=>save(current=>applyResultCommand(current,command))} {...(photoRequest?{photoRequest}:{})}/>;
 if(target.kind==='exam-task')return <LegacyCoursework snapshot={snapshot} searchTarget={{id:target.id,close}} onPendingChange={ignorePending} save={command=>save(current=>applyCourseworkCommand(current,command))}/>;
 if(target.kind==='course'&&variant==='lc')return <CaoView snapshot={snapshot} searchTarget={{id:target.id,close}} saveCourse={command=>save(current=>applyCourseCommand(current,command))}/>;
 return <AssessmentDialog title="Record unavailable" close={close}><p>This record could not be opened.</p></AssessmentDialog>;
}
