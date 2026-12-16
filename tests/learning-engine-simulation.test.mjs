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
import {buildStructuredCard,readCardFields} from '../preview/src/features/flashcards/structured-card-editor.ts';
import {startGuidedReview,guidedExactCard} from '../preview/src/features/learning/start-guided-review.ts';
import {guidedBankSelection} from '../preview/src/features/flashcards/adaptive-bank.ts';
import {applyStoredStudyCommand} from '../preview/src/features/flashcards/stored-study-commands.ts';
import {readLegacyReviewSessions} from '../preview/src/features/flashcards/legacy-review-sessions.ts';
import {readObjectiveEvidence} from '../preview/src/features/learning/evidence-projection.ts';
import {recentIntroductions} from '../preview/src/features/learning/guided-admission.ts';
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
 if(profile.name==='steady'){assert.ok(counts.objective>0&&counts.rubric>0,'Expected both reviewed assessment formats: '+JSON.stringify(counts));}
 if(profile.name==='struggling')assert.ok(counts.supported>0);
 return counts;
}
for(const profile of profiles)test('28-day synthetic student: '+profile.name,t=>{t.diagnostic(JSON.stringify(simulate(profile)));});


test('28-day native guided recall simulation protects admission, due dates, source scope and grading provenance',t=>{
 t.mock.timers.enable({apis:['Date'],now:base});
 const cards=Array.from({length:8},(_,i)=>({id:'c'+i,...buildStructuredCard({...readCardFields(),front:'Synthetic recall '+i,back:'Answer '+i,accepted:'Answer '+i}).card}));
 let state={settings:{guidedReviewBudgetV1:120},subjects:[{id:'p',name:'Physics',active:true}],flashcardDecks:[{id:'d',subjectId:'p',topic:'Synthetic review',isPrivate:true,cards,aiQuiz:{questions:[]}}],flashcardLearning:{reviewHistory:[],savedSessions:[]}};
 function planner(command){const r=applyPlannerCommand(state,command,date(Date.now()));assert.ok(r.snapshot,r.error);state=r.snapshot;}
 function stored(command){const r=applyStoredStudyCommand(state,command);assert.ok(r.snapshot,r.error);state=r.snapshot;}
 planner({kind:'add-learning-chapter',subjectId:'p',book:'Synthetic',edition:'',title:'Synthetic chapter',sections:['Skill']});
 const chapter=readClassCoverage(state).chapters[0],sectionId=chapter.sections[0].id;
 planner({kind:'set-learning-section',chapterId:chapter.id,sectionId,status:'covered'});
 const link=()=>planner({kind:'link-learning-deck',deckId:'d',chapterId:chapter.id,sectionIds:[sectionId]});
 link();
 planner({kind:'set-recall-pilot',enabled:true,format:'typed'});
 const counters={days:28,sessions:0,correct:0,incorrect:0,self:0,blockedScope:0};
 for(let day=1;day<=28;day++){
  t.mock.timers.setTime(base+day*DAY);
  if(day===14){
   // A source edit invalidates the previously confirmed deck coverage.
   const copy=structuredClone(state);copy.flashcardDecks[0].cards[0].front+=' revised';state=copy;
  }
  if(day===15)link();
  for(let turn=0;turn<6;turn++){
   const now=Date.now(),scope={deckId:'d',subjectId:'p',reviewId:crypto.randomUUID()};
   const before=structuredClone(state),summary=readReviewSummary(state,now);
   const started=startGuidedReview(state,scope);
   assert.deepEqual(state,before);
   if(day===14){assert.ok(started.error);counters.blockedScope++;break;}
   if(started.error){
    assert.equal(guidedBankSelection(state,{deckIds:['d'],mode:'mixed'},now).length,0);
    assert.equal(guidedExactCard(state,scope,now),null);break;
   }
   assert.ok(started.snapshot,started.error);state=started.snapshot;
   const entry=readLegacyReviewSessions(state).entries.find(e=>e.id===scope.reviewId);
   assert.equal(entry.status,'ready');
   const q=entry.current,cursor={sessionId:scope.reviewId,questionId:q.id};
   assert.ok(q.dueAt===undefined||q.dueAt===null||q.dueAt<=now);
   const oldQ=before.flashcardDecks[0].aiQuiz.questions.find(old=>old.id===q.id);
   if(!oldQ||oldQ.attempts==null||oldQ.attempts===0)assert.ok(summary.admission.remaining>0,'unseen admission requires available allowance');
   assert.ok(applyStoredStudyCommand(state,{kind:'grade-ai',...cursor,answer:{kind:'text',value:'invented'},grade:{score:1,feedback:'Invented',missing:[]}}).error);
   const answer=q.taskData.exactRecallAnswers[0],self=day%7===0,wrong=!self&&(day+turn)%5===0;
   if(self){
    stored({kind:'reveal',...cursor,answer:{kind:'text',value:'attempt'}});
    assert.ok(applyStoredStudyCommand(state,{kind:'grade',...cursor,answer:{kind:'text',value:answer}}).error);
    stored({kind:'grade',...cursor,answer:{kind:'text',value:'attempt',selfScore:1}});counters.self++;
   }else{
    stored({kind:'grade',...cursor,answer:{kind:'text',value:wrong?'incorrect':answer}});
    if(wrong)counters.incorrect++;else counters.correct++;
   }
   const result=state.flashcardDecks[0].aiQuiz.questions.find(row=>row.id===q.id);
   const evidence=state.flashcardLearning.reviewHistory.at(-1);
   assert.equal(evidence.learningEvidence.marking,self?'self':'matching');
   assert.equal(result.lastScore,wrong?0:1);
   assert.ok(Number.isFinite(result.dueAt)&&result.dueAt>now);
   if(oldQ?.lastReviewed!=null&&now-oldQ.lastReviewed<DAY)assert.ok((result.correctSessionCount??0)<=(oldQ.correctSessionCount??0));
   assert.ok(recentIntroductions(state,now)<=6);
   stored({kind:'finish-bank',...cursor});
   counters.sessions++;
   assert.equal(state.flashcardLearning.savedSessions.length,0);
   t.mock.timers.setTime(now+10*MIN);
  }
  const projection=readObjectiveEvidence(state,Date.now());
  assert.equal(projection.status,'ready');
  assert.ok(projection.observations.every(o=>o.marking==='matching'));
 }
 assert.ok(counters.sessions>10&&counters.correct>0&&counters.incorrect>0&&counters.self>0);
 assert.equal(counters.blockedScope,1);
 t.diagnostic(JSON.stringify(counters));
});
