import assert from 'node:assert/strict';
import test from 'node:test';
import {decodeReviewedRubric,assessReviewedRubric,rubricModalities} from '../preview/src/features/learning/reviewed-rubric.ts';
import {applyPlannerCommand} from '../preview/src/features/planner/planner-commands.ts';
import {readClassCoverage} from '../preview/src/features/learning/class-coverage.ts';
import {applyMaterialCommand,readStudyMaterials,independentMaterialAttempt} from '../preview/src/features/learning/study-materials.ts';
import {readMaterialProgress,readMaterialMarkComparisons} from '../preview/src/features/learning/material-progress.ts';
import {materialPracticePolicy} from '../preview/src/features/learning/material-practice-policy.ts';
import {materialScopeReadiness} from '../preview/src/features/learning/practice-readiness.ts';
import {studyActivityCandidates,chooseStudyActivity,materialQuestionForActivity} from '../preview/src/features/learning/study-activities.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';

const raw={version:1,modality:'speaking',criteria:[{id:'a',label:'Criterion A',available:4,guidance:'Reviewed observable standard A',repair:'Practise component A'},{id:'b',label:'Criterion B',available:6,guidance:'Reviewed observable standard B',repair:'Practise component B'}]};
const full=[{id:'a',awarded:4},{id:'b',awarded:6}];
const weak=[{id:'a',awarded:3},{id:'b',awarded:2}];
const at=Date.UTC(2026,11,1,12),DAY=86400000,today='2026-12-10';

test('reviewed rubric contract validates all modalities and exact mark totals, never creates a score from incomplete awards',()=>{
 for(const modality of rubricModalities)assert.equal(decodeReviewedRubric({...raw,modality},10).modality,modality);
 const rubric=decodeReviewedRubric(raw,10);
 assert.deepEqual(rubric,raw);
 for(const invalid of [{...raw,modality:'unknown'},{...raw,criteria:[]},{...raw,criteria:[raw.criteria[0],{...raw.criteria[1],id:'a'}]},{...raw,criteria:[raw.criteria[0],{...raw.criteria[1],label:' criterion A '}]},{...raw,criteria:[raw.criteria[0],{...raw.criteria[1],available:5}]},{...raw,criteria:[raw.criteria[0],{...raw.criteria[1],guidance:''}]}])assert.equal(decodeReviewedRubric(invalid,10),null);
 assert.equal(decodeReviewedRubric(raw,11),null);
 assert.equal(assessReviewedRubric(rubric,weak).feedback.earned,5);
 assert.equal(assessReviewedRubric(rubric,weak).feedback.next,'Practise component B');
 assert.equal(assessReviewedRubric(rubric,full.slice().reverse()).feedback.earned,10);
 assert.equal(assessReviewedRubric(rubric,[{id:'a',awarded:0},{id:'b',awarded:0}]).feedback.earned,0);
 for(const invalid of [[],[full[0]],[full[0],full[0]],[full[0],{id:'c',awarded:6}],[{id:'a',awarded:5},full[1]],[{id:'a',awarded:1.5},full[1]],[{id:'a',awarded:null},full[1]]])assert.equal(assessReviewedRubric(rubric,invalid),null);
});

function setup(modality='speaking'){
 let s={settings:{},subjects:[{id:'p',name:'Spanish',active:true}]};
 function write(command){const r=applyPlannerCommand(s,command,today);assert.ok(r.snapshot,r.error);s=r.snapshot;}
 write({kind:'add-learning-chapter',subjectId:'p',book:'Synthetic',edition:'',title:'Synthetic chapter',sections:['Skill','Another']});
 const c=readClassCoverage(s).chapters[0],section=c.sections[0].id;
 write({kind:'set-learning-section',chapterId:c.id,sectionId:section,status:'covered'});
 const m=applyMaterialCommand(s,{kind:'add-study-material',subjectId:'p',title:'Synthetic reviewed material',materialKind:'worksheet',edition:'',authorised:true},at);
 assert.ok(m.snapshot,m.error);s=m.snapshot;
 const material=readStudyMaterials(s).materials[0];
 const add={kind:'add-material-question',materialId:material.id,reference:'Synthetic activity',prompt:'Complete the synthetic task independently.',solution:'',sectionIds:[section],minutes:15,maxMarks:10,teacherMarks:null,losses:[],reviewed:true,rubric:{...raw,modality}};
 assert.ok(applyMaterialCommand(s,{...add,reviewed:false},at).error);
 assert.ok(applyMaterialCommand(s,{...add,maxMarks:9},at).error);
 const r=applyMaterialCommand(s,add,at);assert.ok(r.snapshot,r.error);s=r.snapshot;
 return {s,c,section,material,q:readStudyMaterials(s).questions[0]};
}
const record=(q,origin='self-rubric',scores=weak,patch={})=>({kind:'record-material-rubric-attempt',questionId:q.id,questionReviewedAt:q.reviewedAt,expectedSections:q.sectionIds,attemptId:'a1',sessionId:'s1',assistance:'none',origin,scores,confirmedSameResponse:true,...patch});
test('all reviewed modalities enter the real guided selector and preserve explicit assessment provenance',()=>{
 for(const modality of rubricModalities){
  const {s,q,material}=setup(modality);
  assert.equal(q.rubric.modality,modality);
  const candidates=studyActivityCandidates(readPlannerData(s),undefined,{date:today,subjectId:'p'});
  const selected=chooseStudyActivity(candidates.filter(a=>a.materialQuestionId===q.id),30,new Set());
  assert.equal(selected.title,'Reviewed '+modality+' practice');
  assert.equal(materialQuestionForActivity(readPlannerData(s),selected).id,q.id);
  const saved=applyMaterialCommand(s,record(q),at+DAY);
  assert.ok(saved.snapshot,saved.error);
  const lib=readStudyMaterials(saved.snapshot),a=lib.attempts[0];
  assert.equal(a.marking,'self-rubric');assert.equal(a.mode,'external');
  assert.deepEqual(a.rubricScores,weak);assert.equal(a.feedback.earned,5);assert.equal(a.feedback.next,'Practise component B');
  assert.equal(independentMaterialAttempt(a),false);
  assert.equal(materialScopeReadiness(lib.questions,lib.materials,lib.attempts,today).size,0);
  assert.equal(materialPracticePolicy(q,material,lib.attempts,'2026-12-03').eligible,true);
  assert.equal(readMaterialProgress(saved.snapshot,at+2*DAY).rows[0].latest,null);
  assert.equal(readMaterialMarkComparisons(saved.snapshot,at+2*DAY).overall.pairs,0);
  assert.equal(readStudyMaterials(s).attempts.length,0);
 }
});
test('rubric saves require current covered scope, complete scores and explicit same-response confirmation',()=>{
 const {s,q,c,section}=setup();
 const cmd=record(q);
 for(const patch of [{confirmedSameResponse:false},{expectedSections:['other']},{questionReviewedAt:0},{scores:[]},{origin:'estimated-ai'},{assistance:'unknown'}])assert.ok(applyMaterialCommand(s,{...cmd,...patch},at+DAY).error);
 const uncovered=applyPlannerCommand(s,{kind:'set-learning-section',chapterId:c.id,sectionId:section,status:'in-progress'},today).snapshot;
 assert.ok(applyMaterialCommand(uncovered,cmd,at+DAY).error);
 const saved=applyMaterialCommand(s,cmd,at+DAY).snapshot;
 assert.ok(applyMaterialCommand(saved,cmd,at+DAY).error);
 assert.ok(applyMaterialCommand(saved,{kind:'set-material-teacher-comparison',questionId:q.id,attemptId:'a1',earned:5,confirmedSameResponse:true},at+2*DAY).error);
 assert.ok(applyMaterialCommand(s,{kind:'record-material-attempt',questionId:q.id,questionReviewedAt:q.reviewedAt,expectedSections:q.sectionIds,attemptId:'ai',sessionId:'s1',mode:'online',assistance:'none',feedback:assessReviewedRubric(q.rubric,weak).feedback},at+DAY).error);
 const tampered=structuredClone(saved);tampered.settings.studyMaterialsV1.attempts[0].rubricScores[0].awarded=99;
 assert.equal(readStudyMaterials(tampered),null);
});
test('rubric review intervals separate self assessment, assisted practice and spaced teacher-reported marks',()=>{
 const {s,q,material}=setup();
 let state=s;
 function add(i,offset,origin,scores,patch={}){const r=applyMaterialCommand(state,record(q,origin,scores,{attemptId:'a'+i,sessionId:'s'+i,...patch}),at+offset*DAY);assert.ok(r.snapshot,r.error);state=r.snapshot;}
 const policy=date=>materialPracticePolicy(q,material,readStudyMaterials(state).attempts,date);
 add(1,1,'self-rubric',full);assert.equal(policy('2026-12-02').intervalDays,3);
 add(2,4,'teacher-reported',full);assert.equal(policy('2026-12-05').intervalDays,7);
 add(3,11,'teacher-reported',full);assert.equal(policy('2026-12-12').intervalDays,14);
 add(4,11.0001,'teacher-reported',full);assert.equal(policy('2026-12-12').intervalDays,1);
 add(5,12,'teacher-reported',full,{assistance:'cue'});assert.equal(policy('2026-12-13').intervalDays,1);
 add(6,14,'self-rubric',weak);assert.equal(policy('2026-12-15').intervalDays,1);
 const lib=readStudyMaterials(state);assert.equal(lib.attempts.length,6);
 assert.ok(lib.attempts.every(a=>!independentMaterialAttempt(a)));
 const disputed=applyMaterialCommand(state,{kind:'set-material-attempt-disputed',questionId:q.id,attemptId:'a6',disputed:true},at+15*DAY);
 assert.ok(disputed.snapshot,disputed.error);
 assert.equal(readStudyMaterials(disputed.snapshot).attempts.at(-1).disputed,true);
 add(7,16,'teacher-reported',full);assert.equal(policy('2026-12-17').intervalDays,7);
});
