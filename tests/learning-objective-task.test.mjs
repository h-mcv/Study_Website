import assert from 'node:assert/strict';
import test from 'node:test';
import {decodeObjectiveTask,assessObjectiveTask,objectiveFeedback} from '../preview/src/features/learning/objective-task.ts';
import {applyPlannerCommand} from '../preview/src/features/planner/planner-commands.ts';
import {readClassCoverage} from '../preview/src/features/learning/class-coverage.ts';
import {applyMaterialCommand,readStudyMaterials,independentMaterialAttempt} from '../preview/src/features/learning/study-materials.ts';
import {materialPracticePolicy} from '../preview/src/features/learning/material-practice-policy.ts';
import {materialScopeReadiness} from '../preview/src/features/learning/practice-readiness.ts';
import {studyActivityCandidates,chooseStudyActivity,materialQuestionForActivity} from '../preview/src/features/learning/study-activities.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
import {readMaterialProgress,readMaterialMarkComparisons} from '../preview/src/features/learning/material-progress.ts';
const item=(id,prompt,marks)=>({id,prompt,marks,repair:'Review '+id});
const matching={version:1,kind:'matching',options:[{id:'one',label:'Option one'},{id:'two',label:'Option two'},{id:'three',label:'Distractor'}],items:[{...item('a','Synthetic A',2),kind:'match',answerId:'two'},{...item('b','Synthetic B',3),kind:'match',answerId:'one'}]};
const cloze={version:1,kind:'cloze',items:[{...item('a','Synthetic [blank] A',2),kind:'text',answers:['sí','vale']},{...item('b','Synthetic [blank] B',3),kind:'text',answers:['correct']}]};
const listening={version:1,kind:'listening',items:[{...item('a','Synthetic response A',2),kind:'choice',options:['red','blue'],answer:'blue'},{...item('b','Synthetic response B',3),kind:'text',answers:['correct']}]};
const responses=(a,b)=>[{id:'a',value:a},{id:'b',value:b}];
const cases=[[matching,responses('two','one'),responses('three','one')],[cloze,responses('si\u0301','correct'),responses('si','correct')],[listening,responses('blue','correct'),responses('red','correct')]];
test('objective tasks accept only reviewed bounded formats and exact mark totals',()=>{
 for(const [raw,full,partial] of cases){
  const task=decodeObjectiveTask(raw,5);assert.ok(task);
  assert.equal(assessObjectiveTask(task,full).feedback.earned,5);
  assert.equal(assessObjectiveTask(task,partial).feedback.earned,3);
  assert.equal(assessObjectiveTask(task,partial).feedback.next,'Review a');
  assert.equal(assessObjectiveTask(task,responses('','')).feedback.earned,0);
  assert.equal(assessObjectiveTask(task,[full[0]]),null);
  assert.equal(assessObjectiveTask(task,[full[0],full[0]]),null);
  assert.equal(assessObjectiveTask(task,[full[0],{id:'x',value:'correct'}]),null);
  assert.equal(decodeObjectiveTask(raw,6),null);
  assert.equal(decodeObjectiveTask({...raw,items:[raw.items[0],raw.items[0]]},4),null);
  assert.equal(objectiveFeedback(task,[{id:'b',correct:true},{id:'a',correct:true}]),null);
 }
 const match=decodeObjectiveTask(matching,5);
 assert.equal(assessObjectiveTask(match,responses('one','one')),null);
 assert.equal(assessObjectiveTask(match,responses('invented','one')),null);
 assert.equal(decodeObjectiveTask({...matching,items:[matching.items[0],{...matching.items[1],answerId:'two'}]},5),null);
 assert.equal(decodeObjectiveTask({...cloze,items:[{...cloze.items[0],prompt:'No blank'},cloze.items[1]]},5),null);
 assert.equal(assessObjectiveTask(decodeObjectiveTask(listening,5),responses('invented','correct')),null);
 assert.equal(assessObjectiveTask(decodeObjectiveTask(cloze,5),responses('Sí','correct')).feedback.earned,3);
});
const at=Date.UTC(2026,11,1,12),DAY=86400000,today='2026-12-10';
function setup(task){
 let s={settings:{},subjects:[{id:'p',name:'Spanish',active:true}]};
 function write(command){const r=applyPlannerCommand(s,command,today);assert.ok(r.snapshot,r.error);s=r.snapshot;}
 write({kind:'add-learning-chapter',subjectId:'p',book:'Synthetic',edition:'',title:'Synthetic chapter',sections:['Skill','Another']});
 const c=readClassCoverage(s).chapters[0],section=c.sections[0].id;
 write({kind:'set-learning-section',chapterId:c.id,sectionId:section,status:'covered'});
 const m=applyMaterialCommand(s,{kind:'add-study-material',subjectId:'p',title:'Synthetic material',materialKind:'worksheet',edition:'',authorised:true},at);assert.ok(m.snapshot,m.error);s=m.snapshot;
 const material=readStudyMaterials(s).materials[0];
 const add={kind:'add-material-question',materialId:material.id,reference:'Synthetic activity',prompt:'Complete the synthetic task independently.',solution:'',sectionIds:[section],minutes:10,maxMarks:5,teacherMarks:null,losses:[],reviewed:true,objectiveTask:task};
 assert.ok(applyMaterialCommand(s,{...add,reviewed:false},at).error);
 assert.ok(applyMaterialCommand(s,{...add,maxMarks:4},at).error);
 const r=applyMaterialCommand(s,add,at);assert.ok(r.snapshot,r.error);s=r.snapshot;
 return {s,c,section,material,q:readStudyMaterials(s).questions[0]};
}
const record=(q,answers,patch={})=>({kind:'record-material-objective-attempt',questionId:q.id,questionReviewedAt:q.reviewedAt,expectedSections:q.sectionIds,attemptId:'a1',sessionId:'s1',assistance:'none',responses:answers,...patch});
test('all objective formats enter real guided selection and save only checked outcomes',()=>{
 for(const [task,full,partial] of cases){
  const {s,q,material}=setup(task);
  const candidates=studyActivityCandidates(readPlannerData(s),undefined,{date:today,subjectId:'p'});
  const selected=chooseStudyActivity(candidates.filter(a=>a.materialQuestionId===q.id),30,new Set());
  assert.equal(selected.title,'Reviewed '+task.kind+' practice');
  assert.equal(materialQuestionForActivity(readPlannerData(s),selected).id,q.id);
  const r=applyMaterialCommand(s,record(q,partial),at+DAY);
  assert.ok(r.snapshot,r.error);
  const lib=readStudyMaterials(r.snapshot),a=lib.attempts[0];
  assert.equal(a.marking,'objective-key');assert.equal(a.feedback.earned,3);
  assert.deepEqual(a.objectiveOutcomes,[{id:'a',correct:false},{id:'b',correct:true}]);
  assert.equal(a.responses,undefined);assert.equal(a.rubricScores,undefined);
  assert.equal(independentMaterialAttempt(a),false);
  assert.equal(materialScopeReadiness(lib.questions,lib.materials,lib.attempts,today).size,0);
  assert.equal(materialPracticePolicy(q,material,lib.attempts,'2026-12-02').intervalDays,1);
  assert.equal(readMaterialProgress(r.snapshot,at+2*DAY).rows[0].latest,null);
  assert.equal(readMaterialMarkComparisons(r.snapshot,at+2*DAY).overall.pairs,0);
  assert.equal(readStudyMaterials(s).attempts.length,0);
  const corrupted=structuredClone(r.snapshot);
  corrupted.settings.studyMaterialsV1.attempts[0].objectiveOutcomes[0].correct=true;
  assert.equal(readStudyMaterials(corrupted),null);
 }
});
test('objective writer rejects stale scope, malformed answers, duplicate attempts and AI substitution',()=>{
 const {s,q,c,section}=setup(matching);
 const cmd=record(q,responses('two','one'));
 for(const patch of [{expectedSections:['other']},{questionReviewedAt:0},{responses:[]},{assistance:'unknown'}])assert.ok(applyMaterialCommand(s,{...cmd,...patch},at+DAY).error);
 const uncovered=applyPlannerCommand(s,{kind:'set-learning-section',chapterId:c.id,sectionId:section,status:'in-progress'},today).snapshot;
 assert.ok(applyMaterialCommand(uncovered,cmd,at+DAY).error);
 const saved=applyMaterialCommand(s,cmd,at+DAY).snapshot;
 assert.ok(applyMaterialCommand(saved,cmd,at+DAY).error);
 assert.ok(applyMaterialCommand(saved,{...cmd,attemptId:'new-id'},at+DAY+1000).error);
 assert.ok(applyMaterialCommand(saved,{kind:'set-material-teacher-comparison',questionId:q.id,attemptId:'a1',earned:5,confirmedSameResponse:true},at+2*DAY).error);
 assert.ok(applyMaterialCommand(s,{kind:'record-material-attempt',questionId:q.id,questionReviewedAt:q.reviewedAt,expectedSections:q.sectionIds,attemptId:'ai',sessionId:'s1',mode:'online',assistance:'none',feedback:assessObjectiveTask(q.objectiveTask,responses('two','one')).feedback},at+DAY).error);
});
test('objective spacing requires separated unassisted first responses, resets on retries and assistance',()=>{
 const {s,q,material}=setup(matching);
 let state=s;
 function add(i,offset,patch={}){const r=applyMaterialCommand(state,record(q,responses('two','one'),{attemptId:'a'+i,sessionId:'s'+i,...patch}),at+offset*DAY);assert.ok(r.snapshot,r.error);state=r.snapshot;}
 const policy=date=>materialPracticePolicy(q,material,readStudyMaterials(state).attempts,date);
 add(1,1);assert.equal(policy('2026-12-02').intervalDays,3);
 add(2,4);assert.equal(policy('2026-12-05').intervalDays,5);
 add(3,9);assert.equal(policy('2026-12-10').intervalDays,7);
 add(4,9.001);assert.equal(policy('2026-12-10').intervalDays,1);
 add(5,11,{assistance:'cue'});assert.equal(policy('2026-12-12').intervalDays,1);
 add(6,13);assert.equal(policy('2026-12-14').intervalDays,3);
});
