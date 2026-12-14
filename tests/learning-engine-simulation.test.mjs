import assert from 'node:assert/strict';
import test from 'node:test';
import {applyPlannerCommand} from '../preview/src/features/planner/planner-commands.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
import {readClassCoverage} from '../preview/src/features/learning/class-coverage.ts';
import {applyMaterialCommand,readStudyMaterials,materialQuestionEligible,independentMaterialAttempt} from '../preview/src/features/learning/study-materials.ts';
import {studyActivityCandidates,chooseStudyActivity,materialQuestionForActivity} from '../preview/src/features/learning/study-activities.ts';
import {materialPracticePolicy} from '../preview/src/features/learning/material-practice-policy.ts';
import {reviewedDifficultyPreferences} from '../preview/src/features/learning/reviewed-difficulty.ts';
import {createStudyMode,advanceStudyMode,resolveGuidedNextTask} from '../preview/src/features/planner/study-mode.ts';
import {readReviewSummary} from '../preview/src/features/flashcards/review-summary.ts';
import {dateKey} from '../preview/src/features/exam-prep/prep-model.ts';
const DAY=86400000,MIN=60000,base=Date.UTC(2026,10,1,12),date=at=>dateKey(new Date(at));
const profiles=[
 {name:'steady',score:(day,level)=>level===3?8:9,assistance:()=> 'none',duration:45},
 {name:'struggling',score:()=>3,assistance:()=> 'none',duration:35},
 {name:'assisted',score:()=>10,assistance:()=> 'cue',duration:30},
 {name:'variable',score:(day,level)=>day%4===0?3:level===3?6:9,assistance:day=>day%5===0?'cue':'none',duration:25}
];
function fixture(){
 let state={settings:{},subjects:[{id:'m',name:'Maths',active:true},{id:'l',name:'Spanish',active:true}],tasks:[]};
 function planner(command,at=base){const r=applyPlannerCommand(state,command,date(at));assert.ok(r.snapshot,r.error);state=r.snapshot;}
 function material(command,at=base){const r=applyMaterialCommand(state,command,at);assert.ok(r.snapshot,r.error);state=r.snapshot;}
 for(const subjectId of ['m','l']){
  planner({kind:'add-learning-chapter',subjectId,book:'Synthetic',edition:'',title:'Synthetic chapter',sections:['Skill A','Skill B','Not yet taught']});
  const chapter=readClassCoverage(state).chapters.find(c=>c.subjectId===subjectId);
  for(const s of chapter.sections.slice(0,2))planner({kind:'set-learning-section',chapterId:chapter.id,sectionId:s.id,status:'covered'});
  material({kind:'add-study-material',subjectId,title:'Synthetic reviewed source',materialKind:'worksheet',edition:'',authorised:true});
  const m=readStudyMaterials(state).materials.find(m=>m.subjectId===subjectId);
  const add=(name,sections,extra={})=>material({kind:'add-material-question',materialId:m.id,reference:name,prompt:'Synthetic prompt '+subjectId+' '+name,solution:'Reviewed synthetic guidance',sectionIds:sections,minutes:10,maxMarks:10,teacherMarks:null,losses:[],reviewed:true,...extra});
  for(const [index,s] of chapter.sections.slice(0,2).entries()){
   for(let level=1;level<=3;level++)for(let n=0;n<2;n++)add('Section '+index+' level '+level+' variant '+n,[s.id],{reviewedDifficulty:{version:1,family:'synthetic-family',level}});
  }
  add('Combined',[chapter.sections[0].id,chapter.sections[1].id],{practiceIntent:{version:1,kind:'synthesis'}});
  add('Uncovered',[chapter.sections[2].id]);
  if(subjectId==='l'){
   add('Cloze',[chapter.sections[0].id],{solution:'',objectiveTask:{version:1,kind:'cloze',items:[{id:'a',prompt:'Synthetic [blank] A',kind:'text',answers:['sí'],marks:5,repair:'Review A'},{id:'b',prompt:'Synthetic [blank] B',kind:'text',answers:['correct'],marks:5,repair:'Review B'}]}});
   add('Rubric',[chapter.sections[1].id],{solution:'',rubric:{version:1,modality:'speaking',criteria:[{id:'a',label:'Synthetic criterion',available:10,guidance:'Reviewed observable standard',repair:'Practise A'}]}});
  }
 }
 return state;
}
function simulate(profile){
 let state=fixture();
 const counts={sessions:0,activities:0,attempts:0,homework:0,objective:0,rubric:0,supported:0};
 for(let day=1;day<=28;day++){
  const start=base+day*DAY,dayKey=date(start),sessionId=profile.name+'-'+day;
  // Add a new homework item on four specified days; the actual guarded
  // completion command, not timer completion, changes task state.
  if(day%7===1)state={...state,tasks:[...state.tasks,{id:'hw-'+day,subjectId:'m',type:'homework',title:'Synthetic assignment',due:dayKey,minutes:10,done:false}]};
  const subjectId=day%3===0?'l':undefined;
  const remaining=()=>Math.floor((session.endAt-now)/MIN);
  let now=start,session=createStudyMode(sessionId,now,profile.duration,[],false,true),excluded=new Set(),previous;
  let completed=0,focused=0;
  counts.sessions++;
  for(let turn=0;turn<20;turn++){
   const before=structuredClone(state),data=readPlannerData(state),summary=readReviewSummary(state,now);
   const candidates=studyActivityCandidates(data,summary,{date:dayKey,...(subjectId?{subjectId}:{})});
   const next=chooseStudyActivity(candidates,remaining(),excluded,previous);
   assert.deepEqual(state,before,'planning must not mutate saved state');
   if(!next){
    session=session.phase==='task'?advanceStudyMode(session,'finish',now):resolveGuidedNextTask(session,now,false);
    break;
   }
   if(session.phase!=='task')session=resolveGuidedNextTask(session,now,true);
   assert.ok(next.minimum<=remaining()&&next.minutes<=remaining());
   assert.ok(!excluded.has(next.id));
   assert.ok(!subjectId||next.subjectId===subjectId);
   if(candidates.some(a=>a.essential&&!excluded.has(a.id)&&a.minimum<=remaining()))assert.equal(next.essential,true);
   if(next.sectionId&&next.kind==='chapter-review'){
    assert.equal(data.learningCoverage.chapters.find(c=>c.id===next.chapterId).sections.find(s=>s.id===next.sectionId).status,'covered');
   }
   const end=now+next.minutes*MIN;
   if(next.kind==='material-question'){
    const q=materialQuestionForActivity(data,next),library=readStudyMaterials(state);
    assert.ok(q);const m=library.materials.find(m=>m.id===q.materialId);
    assert.ok(materialQuestionEligible(q,m,data.learningCoverage));
    assert.equal(materialPracticePolicy(q,m,library.attempts,dayKey).eligible,true);
    const score=profile.score(day,q.reviewedDifficulty?.level??1),assistance=profile.assistance(day);
    const common={questionId:q.id,questionReviewedAt:q.reviewedAt,expectedSections:q.sectionIds,attemptId:sessionId+'-'+turn,sessionId,assistance};
    let cmd;
    if(q.objectiveTask){counts.objective++;cmd={...common,kind:'record-material-objective-attempt',responses:[{id:'a',value:score>=8?'sí':'si'},{id:'b',value:score>=5?'correct':''}]};}
    else if(q.rubric){counts.rubric++;cmd={...common,kind:'record-material-rubric-attempt',origin:'self-rubric',scores:[{id:'a',awarded:score}],confirmedSameResponse:true};}
    else cmd={...common,kind:'record-material-attempt',mode:'online',feedback:{earned:score,max:10,points:[{criterion:'Synthetic criterion',available:10,awarded:score,feedback:'Synthetic feedback'}],workedAnswer:'Reviewed synthetic guidance',next:'Review the missing step',mistakeType:score<5?'calculation':'other'}};
    const result=applyMaterialCommand(state,cmd,end);assert.ok(result.snapshot,result.error);state=result.snapshot;
    const updated=readStudyMaterials(state),saved=updated.attempts.at(-1);
    assert.equal(saved.assistance,assistance);
    if(assistance==='cue'||q.rubric||q.objectiveTask)assert.equal(independentMaterialAttempt(saved),false);
    assert.equal(materialPracticePolicy(q,m,updated.attempts,dayKey).eligible,false,'completed task cannot be immediately reselected');
    counts.attempts++;
   }else if(next.kind==='homework'){
    assert.equal(state.tasks.find(t=>t.id===next.taskId).done,false);
    const result=applyPlannerCommand(state,{kind:'complete-task',id:next.taskId,done:true},dayKey);assert.ok(result.snapshot,result.error);state=result.snapshot;counts.homework++;
   }else if(next.practiceMethod?.supported){counts.supported++;}
   now=end;focused+=next.minutes*MIN;completed++;counts.activities++;
   excluded.add(next.id);
   session=advanceStudyMode(session,'finish-task',now);
   previous={kind:next.kind,subjectId:next.subjectId,sectionId:next.sectionId,completedMethod:next.practiceMethod?.id};
   if(session.phase==='review')break;
  }
  if(session.phase!=='review')session=advanceStudyMode(session,'finish',now);
  assert.equal(session.phase,'review');assert.equal(session.taskMs,focused);
  assert.ok(session.completedTasks<=completed&&session.taskMs<=profile.duration*MIN);
  const lib=readStudyMaterials(state);
  assert.ok(lib&&lib.attempts.length<=250);
  if(profile.name==='assisted'){
   const eligible=lib.questions.filter(q=>materialQuestionEligible(q,lib.materials.find(m=>m.id===q.materialId),readClassCoverage(state)));
   assert.ok([...reviewedDifficultyPreferences(eligible,lib.materials,lib.attempts,dayKey).values()].every(d=>d.reason!=='step-up'));
  }
 }
 assert.equal(counts.sessions,28);
 assert.ok(counts.activities>20&&counts.attempts>0);
 assert.equal(counts.homework,4);
 return counts;
}
for(const profile of profiles)test('28-day synthetic student: '+profile.name,()=>{simulate(profile);});
