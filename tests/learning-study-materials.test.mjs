import {materialScopeReadiness,practiceScopeKey,synthesisPracticeReady} from '../preview/src/features/learning/practice-readiness.ts';
import {practiceContrastIndex,contrastingPractice} from '../preview/src/features/learning/practice-contrast.ts';
import {selectExamPractice,examScopeAvailability} from '../preview/src/features/learning/exam-scope-practice.ts';
import {readMaterialProgress,readMaterialMarkComparisons} from '../preview/src/features/learning/material-progress.ts';
import {materialPageRange} from '../preview/src/features/learning/material-extraction.ts';
import {decodeScopeSuggestions,decodeLossSuggestions} from '../preview/src/features/learning/material-classification.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import {applyPlannerCommand} from '../preview/src/features/planner/planner-commands.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
import {readClassCoverage} from '../preview/src/features/learning/class-coverage.ts';
import {MATERIAL_ATTEMPT_LIMIT,materialAttemptCapacity,readStudyMaterials,materialQuestionEligible,applyMaterialCommand,referenceOnlyPrompt,materialSectionKey,materialAttemptMatchesScope} from '../preview/src/features/learning/study-materials.ts';
import {decodeMaterialExtraction} from '../preview/src/features/learning/material-extraction.ts';
import {studyActivityCandidates,chooseStudyActivity,materialQuestionForActivity,workedExampleForActivity} from '../preview/src/features/learning/study-activities.ts';
const today='2026-12-10',now=Date.parse(today+'T12:00:00Z');
const fixture=()=>({settings:{},subjects:[{id:'p',name:'Physics',active:true},{id:'m',name:'Maths',active:true}],tasks:[{id:'hw',subjectId:'m',title:'Homework',type:'homework',due:today,minutes:20,done:false}]});
const write=(state,command)=>{const r=applyPlannerCommand(state,command,today);assert.ok(r.snapshot,r.error);return r.snapshot;};
function setup(){
 let s=write(fixture(),{kind:'add-learning-chapter',subjectId:'p',book:'Physics',edition:'2025',title:'Motion',sections:['Speed','Acceleration']});
 const c=readClassCoverage(s).chapters[0];
 s=write(s,{kind:'set-learning-section',chapterId:c.id,sectionId:c.sections[0].id,status:'covered'});
 s=write(s,{kind:'add-study-material',subjectId:'p',title:'Previous exam',materialKind:'school-exam',edition:'2026',authorised:true});
 const m=readStudyMaterials(s).materials[0];
 return {s,c,m};
}
const question=(m,sections)=>({kind:'add-material-question',materialId:m.id,reference:'Page 2, Q1',prompt:'Calculate the speed.',solution:'Divide distance by time; award 4 marks for correct result and units.',originalWorkings:'Previous working',sectionIds:sections,minutes:15,maxMarks:4,teacherMarks:2,losses:[{category:'slip',marks:1,description:'Sign error'},{category:'forgotten',marks:1,description:'Units omitted'}],reviewed:true});
test('reviewed questions require authorised source, consistent marks, and valid class scope',()=>{
 const {s,c,m}=setup();
 assert.ok(applyPlannerCommand(fixture(),{kind:'add-study-material',subjectId:'p',title:'Book',materialKind:'textbook',edition:'',authorised:false},today).error);
 const command=question(m,[c.sections[0].id]);
 assert.ok(applyPlannerCommand(s,{...command,reviewed:false},today).error);
 assert.ok(applyPlannerCommand(s,{...command,sectionIds:['foreign']},today).error);
 assert.ok(applyPlannerCommand(s,{...command,losses:[{category:'slip',marks:3,description:'Overcounts'}]},today).error);
 assert.ok(applyPlannerCommand(s,{...command,teacherMarks:5},today).error);
 const saved=write(s,command),q=readStudyMaterials(saved).questions[0];
 assert.equal(q.originalWorkings,'Previous working');
 assert.equal(materialQuestionEligible(q,m,readClassCoverage(saved)),true);
 // A student's own question with no chapter link can still be practised; unreadable coverage cannot.
 assert.equal(materialQuestionEligible({...q,sectionIds:[]},m,readClassCoverage(saved)),true);
 assert.equal(materialQuestionEligible({...q,sectionIds:[]},m,null),false);
 assert.equal(materialQuestionEligible({...q,sectionIds:c.sections.map(s=>s.id)},m,readClassCoverage(saved)),false);
 const rows=studyActivityCandidates(readPlannerData(saved),undefined,{date:today});
 assert.ok(rows.some(a=>a.materialQuestionId===q.id));
 assert.equal(chooseStudyActivity(rows,40,new Set()).taskId,'hw');
 assert.equal(readStudyMaterials(s).questions.length,0);
});
test('recorded practice marks preserve original exam marks, reject duplicates and remain estimated',()=>{
 const {s,c,m}=setup(),saved=write(s,question(m,[c.sections[0].id]));
 const q=readStudyMaterials(saved).questions[0];
 const feedback={earned:3,max:4,points:[{criterion:'Calculation',available:4,awarded:3,feedback:'Units missing'}],workedAnswer:'Calculate speed',next:'Check units',mistakeType:'calculation'};
 const command={kind:'record-material-attempt',questionId:q.id,questionReviewedAt:q.reviewedAt,attemptId:'a1',sessionId:'s1',mode:'paper',feedback};
 const at=Math.max(now,q.reviewedAt)+1000;
 const r=applyMaterialCommand(saved,command,at);
 assert.ok(r.snapshot,r.error);
 const lib=readStudyMaterials(r.snapshot);
 assert.equal(lib.questions[0].teacherMarks,2);
 assert.equal(lib.attempts[0].marking,'estimated-ai');
 assert.equal(lib.attempts[0].firstInSession,true);
 assert.ok(applyMaterialCommand(r.snapshot,command,at).error);
 assert.ok(applyMaterialCommand(saved,{...command,feedback:{...feedback,earned:4}},at).error);
 assert.ok(applyMaterialCommand(saved,{...command,questionReviewedAt:0},at).error);
 const repeated=applyMaterialCommand(r.snapshot,{...command,attemptId:'a2'},at+1000);
 assert.equal(readStudyMaterials(repeated.snapshot).attempts[1].firstInSession,false);
 const removed=write(r.snapshot,{kind:'remove-material-question',questionId:q.id});
 assert.deepEqual(readStudyMaterials(removed).attempts,[]);
 assert.equal(readStudyMaterials(saved).attempts.length,0);
});
test('extraction keeps uncertainty, missing prompts and null teacher marks, rejects impossible marks',()=>{
 const row={reference:'Q2',prompt:'',workings:'Visible working',solution:'Given solution',maxMarks:null,teacherMarks:null,uncertain:true,notes:'Missing question'};
 assert.deepEqual(decodeMaterialExtraction({questions:[row]}),[row]);
 assert.equal(decodeMaterialExtraction({questions:[{...row,maxMarks:2,teacherMarks:3}]}),undefined);
 assert.equal(decodeMaterialExtraction({questions:[{...row,uncertain:'yes'}]}),undefined);
 assert.equal(decodeMaterialExtraction({questions:Array(13).fill(row)}),undefined);
});

test('split and frontier progress withdraw obsolete scope and allow reviewed remapping',()=>{
 const {s,c,m}=setup();
 let saved=write(s,question(m,[c.sections[0].id]));
 const q=readStudyMaterials(saved).questions[0];
 saved=write(saved,{kind:'split-learning-section',chapterId:c.id,sectionId:c.sections[0].id,sections:['Average speed','Instantaneous speed']});
 const parts=readClassCoverage(saved).chapters[0].sections;
 assert.deepEqual(parts.map(p=>p.status),['unseen','unseen','unseen']);
 assert.equal(materialQuestionEligible(q,m,readClassCoverage(saved)),false);
 saved=write(saved,{kind:'set-learning-frontier',chapterId:c.id,sectionId:parts[1].id,complete:false});
 assert.deepEqual(readClassCoverage(saved).chapters[0].sections.map(p=>p.status),['covered','in-progress','unseen']);
 saved=write(saved,{kind:'remap-material-question',questionId:q.id,sectionIds:[parts[0].id],reviewed:true});
 const remapped=readStudyMaterials(saved).questions[0];
 assert.equal(remapped.reviewedAt,q.reviewedAt);
 assert.equal(materialQuestionEligible(remapped,m,readClassCoverage(saved)),true);
 assert.ok(applyPlannerCommand(saved,{kind:'remap-material-question',questionId:q.id,sectionIds:['missing'],reviewed:true},today).error);
});

test('SEC material provenance requires matching archive prefixes and real page references',()=>{
 const {s,c}=setup();
 let state=write(s,{kind:'add-study-material',subjectId:'p',title:'SEC papers',materialKind:'sec-paper',edition:'',authorised:true});
 const source=readStudyMaterials(state).materials.find(m=>m.kind==='sec-paper');
 const archive={paperId:'lc/physics/2024/paper.pdf',schemeId:'lc/physics/2024/marking-scheme.pdf',paperPage:4,schemePage:8,subjectKey:'physics',paperYear:2024};
 const command={...question(source,[c.sections[0].id]),teacherMarks:null,losses:[],archive};
 assert.ok(applyPlannerCommand(state,{...command,archive:undefined},today).error);
 assert.ok(applyPlannerCommand(state,{...command,archive:{...archive,schemeId:'lc/maths/2024/marking-scheme.pdf'}},today).error);
 assert.ok(applyPlannerCommand(state,{...command,archive:{...archive,paperPage:undefined}},today).error);
 state=write(state,command);
 assert.deepEqual(readStudyMaterials(state).questions[0].archive,archive);
});

test('reviewed batch saves atomically and rejects duplicates and invalid scope without partial writes',()=>{
 const {s,c,m}=setup(),base=question(m,[c.sections[0].id]);
 const first={...base,reference:'Page 2, Q1',prompt:'Calculate the speed.'};
 const second={...base,reference:'Page 2, Q2',prompt:'Calculate the average speed.'};
 const command={kind:'add-material-batch',questions:[first,second]};
 const r=applyPlannerCommand(s,command,today);
 assert.ok(r.snapshot,r.error);assert.equal(readStudyMaterials(r.snapshot).questions.length,2);
 assert.equal(readStudyMaterials(s).questions.length,0);
 assert.ok(applyPlannerCommand(s,{...command,questions:[first,{...second,reviewed:false}]},today).error);
 assert.ok(applyPlannerCommand(s,{...command,questions:[first,{...second,sectionIds:['foreign']}]},today).error);
 assert.ok(applyPlannerCommand(s,{...command,questions:[first,{...first,prompt:' CALCULATE  THE SPEED. '}]},today).error);
 assert.ok(applyPlannerCommand(r.snapshot,command,today).error);
 assert.ok(applyPlannerCommand(s,{...command,questions:Array(25).fill(first)},today).error);
 assert.equal(readStudyMaterials(s).questions.length,0);
});
test('bounded page range and automatic scope suggestions cannot invent section IDs or duplicate rows',()=>{
 assert.deepEqual(materialPageRange(2,7),[2,3,4,5,6,7]);
 for(const [a,b] of [[0,2],[5,4],[1,7],[999,1001],[1.5,2]])assert.equal(materialPageRange(a,b),null);
 const row={index:0,sectionIds:['known'],complete:true,reason:'Requires speed',minutes:15};
 assert.deepEqual(decodeScopeSuggestions({rows:[row]},['known'],1),[{sectionIds:['known'],complete:true,reason:'Requires speed',minutes:15}]);
 assert.equal(decodeScopeSuggestions({rows:[{...row,sectionIds:['unknown']}]},['known'],1),undefined);
 assert.equal(decodeScopeSuggestions({rows:[{...row,sectionIds:[]}]},['known'],1),undefined);
 assert.equal(decodeScopeSuggestions({rows:[row,row]},['known'],2),undefined);
 assert.equal(decodeScopeSuggestions({rows:[{...row,minutes:121}]},['known'],1),undefined);
});
test('suggested mistake classifications preserve total lost marks and permit unknown causes',()=>{
 const l={category:'unknown',marks:2,description:'Unclear original workings'};
 assert.deepEqual(decodeLossSuggestions({losses:[l]},2),[l]);
 assert.deepEqual(decodeLossSuggestions({losses:[]},2),[]);
 assert.equal(decodeLossSuggestions({losses:[{...l,marks:3}]},2),undefined);
 assert.equal(decodeLossSuggestions({losses:[l,l]},4),undefined);
 assert.equal(decodeLossSuggestions({losses:[{...l,category:'lazy'}]},2),undefined);
});

test('guided reminders persist explicit assistance without altering original teacher marks',()=>{
 const {s,c,m}=setup(),saved=write(s,question(m,[c.sections[0].id]));
 const q=readStudyMaterials(saved).questions[0];
 const feedback={earned:4,max:4,points:[{criterion:'Calculation',available:4,awarded:4,feedback:'Correct'}],workedAnswer:'Calculate speed',next:'Try independently',mistakeType:'other'};
 const command={kind:'record-material-attempt',questionId:q.id,questionReviewedAt:q.reviewedAt,attemptId:'guided',sessionId:'s1',mode:'online',assistance:'cue',feedback};
 const at=Math.max(now,q.reviewedAt)+1000;
 const r=applyMaterialCommand(saved,command,at);
 assert.ok(r.snapshot,r.error);
 assert.equal(readStudyMaterials(r.snapshot).attempts[0].assistance,'cue');
 assert.equal(readStudyMaterials(r.snapshot).questions[0].teacherMarks,2);
 assert.ok(applyMaterialCommand(saved,{...command,assistance:'revealed'},at).error);
});

test('material progress keeps original marks and guided or repeated results separate from distinct-day estimates',()=>{
 const {s,c,m}=setup(),saved=write(s,question(m,[c.sections[0].id]));
 const q=readStudyMaterials(saved).questions[0],at=Math.ceil(q.reviewedAt/86400000)*86400000+12*3600000;
 const record=(state,id,time,earned,assistance)=>{const feedback={earned,max:4,points:[{criterion:'Calculation',available:4,awarded:earned,feedback:'Practice'}],workedAnswer:'Calculate speed',next:'Try independently',mistakeType:'other'};
 const result=applyMaterialCommand(state,{kind:'record-material-attempt',questionId:q.id,questionReviewedAt:q.reviewedAt,attemptId:id,sessionId:id,mode:'online',assistance,feedback},time);
 assert.ok(result.snapshot,result.error);return result.snapshot;};
 let state=record(saved,'guided',at,4,'cue');
 state=record(state,'same-day',at+1000,4,'none');
 state=record(state,'day-two',at+86400000,2,'none');
 state=record(state,'day-three',at+2*86400000,3,'none');
 const view=readMaterialProgress(state,at+2*86400000+1000);
 assert.equal(view.status,'ready');const row=view.rows[0];
 assert.equal(row.question.teacherMarks,2);assert.equal(row.first.feedback.earned,2);assert.equal(row.latest.feedback.earned,3);
 assert.equal(row.guided,1);assert.equal(row.other,1);assert.equal(row.attempts.length,4);assert.equal(row.due,false);
 const earlier=readMaterialProgress(state,at+10000);
 assert.equal(earlier.future,2);assert.equal(earlier.rows[0].first,null);
});

test('active material question must still match current subject, reviewed version and exact covered sections',()=>{
 const {s,c,m}=setup();
 let state=write(s,question(m,[c.sections[0].id]));
 const q=readStudyMaterials(state).questions[0];
 const active=studyActivityCandidates(readPlannerData(state),undefined,{date:today}).find(a=>a.materialQuestionId===q.id);
 const current=()=>materialQuestionForActivity(readPlannerData(state),active);
 assert.equal(current().id,q.id);
 assert.equal(materialQuestionForActivity(readPlannerData(state),{...active,subjectId:'m'}),undefined);
 assert.equal(materialQuestionForActivity(readPlannerData(state),{...active,materialReviewedAt:0}),undefined);
 state=write(state,{kind:'set-learning-section',chapterId:c.id,sectionId:c.sections[0].id,status:'in-progress'});
 assert.equal(current(),undefined);
 state=write(state,{kind:'set-learning-section',chapterId:c.id,sectionId:c.sections[0].id,status:'covered'});
 state=write(state,{kind:'set-learning-section',chapterId:c.id,sectionId:c.sections[1].id,status:'covered'});
 state=write(state,{kind:'remap-material-question',questionId:q.id,sectionIds:[c.sections[1].id],reviewed:true});
 assert.equal(current(),undefined);
 const feedback={earned:4,max:4,points:[{criterion:'Calculation',available:4,awarded:4,feedback:'Correct'}],workedAnswer:'Calculate speed',next:'Try independently',mistakeType:'other'};
 const command={kind:'record-material-attempt',questionId:q.id,questionReviewedAt:q.reviewedAt,expectedSections:q.sectionIds,attemptId:'a1',sessionId:'s1',mode:'online',assistance:'none',feedback};
 const at=Math.max(now,q.reviewedAt)+1000;
 assert.ok(applyMaterialCommand(state,command,at).error);
 assert.ok(applyMaterialCommand(state,{...command,expectedSections:[c.sections[1].id]},at).snapshot);
 const fresh=studyActivityCandidates(readPlannerData(state),undefined,{date:today}).find(a=>a.materialQuestionId===q.id);
 assert.equal(materialQuestionForActivity(readPlannerData(state),fresh).id,q.id);
});

test('exam preparation selects only due reviewed questions wholly within confirmed assessment scope and remaining budget',()=>{
 const {s,c,m}=setup();
 let state=write(s,question(m,[c.sections[0].id]));
 const q=readStudyMaterials(state).questions[0],section=c.sections[0].id,other=c.sections[1].id;
 const select=(ids=[section],budget=25,excluded=new Set(),subject='p',date=today)=>selectExamPractice(readPlannerData(state),subject,ids,date,budget,excluded);
 assert.equal(select().materialQuestionId,q.id);
 const availability=(ids=[section],budget=25,excluded=new Set(),subject='p')=>examScopeAvailability(readPlannerData(state),subject,ids,today,budget,excluded);
 assert.deepEqual(availability(),{eligible:1,fitting:1});
 assert.deepEqual(availability([section],14),{eligible:1,fitting:0});
 assert.deepEqual(availability([section],25,new Set(['material:'+q.id])),{eligible:0,fitting:0});
 assert.equal(availability([section,other]),null);
 assert.equal(availability([section],25,new Set(),'m'),null);
 assert.equal(select([section],14),null);
 assert.equal(select([section],25,new Set(['material:'+q.id])),null);
 assert.equal(select([]),null);
 assert.equal(select([section,other]),null);
 assert.equal(select([section,section]),null);
 assert.equal(select([section],25,new Set(),'m'),null);
 state=write(state,{kind:'set-learning-section',chapterId:c.id,sectionId:other,status:'covered'});
 state=write(state,{kind:'remap-material-question',questionId:q.id,sectionIds:[section,other],reviewed:true});
 assert.equal(select(),null);
 assert.equal(select([section,other]).materialQuestionId,q.id);
 state=write(state,{kind:'set-learning-section',chapterId:c.id,sectionId:other,status:'in-progress'});
 assert.equal(select([section,other]),null);
});

test('known-subject SEC imports cannot attach another subject paper or practise a legacy mismatch',()=>{
 const {s,c}=setup();
 let state=write(s,{kind:'add-study-material',subjectId:'p',title:'SEC papers',materialKind:'sec-paper',edition:'',authorised:true});
 const source=readStudyMaterials(state).materials.find(m=>m.kind==='sec-paper');
 const archive={paperId:'lc/physics/2024/paper.pdf',schemeId:'lc/physics/2024/marking-scheme.pdf',paperPage:4,schemePage:8,subjectKey:'physics',paperYear:2024};
 const command={...question(source,[c.sections[0].id]),teacherMarks:null,losses:[],archive};
 const wrong={...archive,subjectKey:'maths',paperId:'lc/maths/2024/paper.pdf',schemeId:'lc/maths/2024/marking-scheme.pdf'};
 assert.ok(applyPlannerCommand(state,{...command,archive:wrong},today).error);
 state=write(state,command);
 const q=readStudyMaterials(state).questions[0];
 const active=studyActivityCandidates(readPlannerData(state),undefined,{date:today}).find(a=>a.materialQuestionId===q.id);
 assert.equal(active.materialQuestionId,q.id);
 const mismatched={...state,settings:{...state.settings,studyMaterialsV1:{...readStudyMaterials(state),questions:[{...q,archive:wrong}]}}};
 assert.ok(readStudyMaterials(mismatched));
 assert.equal(studyActivityCandidates(readPlannerData(mismatched),undefined,{date:today}).some(a=>a.materialQuestionId===q.id),false);
 assert.equal(materialQuestionForActivity(readPlannerData(mismatched),active),undefined);
});

test('reviewed original PDF references enter study mode only for covered sections and cannot produce marked evidence',()=>{
 const {s,c}=setup();
 let state=write(s,{kind:'add-study-material',subjectId:'p',title:'SEC papers',materialKind:'sec-paper',edition:'',authorised:true});
 const source=readStudyMaterials(state).materials.find(m=>m.kind==='sec-paper'),section=c.sections[0].id;
 const archive={paperId:'lc/physics/2024/paper.pdf',schemeId:'lc/physics/2024/marking-scheme.pdf',paperPage:4,paperEndPage:5,schemePage:8,schemeEndPage:9,subjectKey:'physics',paperYear:2024};
 const reference='Question 1',prompt=referenceOnlyPrompt(reference);
 const command={kind:'add-material-question',materialId:source.id,reference,prompt,solution:'',archive,referenceOnly:true,sectionIds:[section],minutes:15,maxMarks:40,teacherMarks:null,losses:[],reviewed:true};
 for(const change of [{archive:undefined},{prompt:'Unverified wording'},{solution:'Solution'},{originalWorkings:'Previous answer'},{referenceOnly:false},{reviewed:false}])assert.ok(applyPlannerCommand(state,{...command,...change},today).error);
 state=write(state,command);
 const q=readStudyMaterials(state).questions[0];
 assert.equal(q.referenceOnly,true);assert.equal(q.archive.schemeEndPage,9);
 assert.equal(materialQuestionEligible(q,source,readClassCoverage(state)),true);
 assert.ok(applyPlannerCommand(state,{...command,referenceOnly:undefined,prompt:'Edited question text',solution:'Reviewed answer'},today).error);
 const candidates=(s=state)=>studyActivityCandidates(readPlannerData(s),undefined,{date:today});
 const activity=candidates().find(a=>a.materialQuestionId===q.id);
 assert.ok(activity);
 const recent={...state,studySessionLog:[{id:'recent',date:today,durationMinutes:15,learningActivitiesV1:[{id:activity.id,kind:'material-question',subjectId:'p',plannedMinutes:15,observedMs:600000,outcome:'finished'}]}]};
 assert.equal(candidates(recent).find(a=>a.id===activity.id).priority,activity.priority);
 const measurement=recent.studySessionLog[0].learningActivitiesV1[0];
 const check={result:'compared',reviewedAt:q.reviewedAt,scopeKey:activity.materialScopeKey};
 const checked={...recent,studySessionLog:[{...recent.studySessionLog[0],learningActivitiesV1:[{...measurement,materialCheck:check}]}]};
 const on=(s,date)=>studyActivityCandidates(readPlannerData(s),undefined,{date}).find(a=>a.id===activity.id);
 assert.equal(on(checked,today),undefined);
 assert.equal(on(checked,'2026-12-12'),undefined);
 assert.equal(on(checked,'2026-12-13').priority,activity.priority);
 const retry={...checked,studySessionLog:[{...checked.studySessionLog[0],learningActivitiesV1:[{...measurement,materialCheck:{...check,result:'retry'}}]}]};
 assert.equal(on(retry,today),undefined);
 assert.equal(on(retry,'2026-12-11').priority,activity.priority+12);
 const stale={...checked,studySessionLog:[{...checked.studySessionLog[0],learningActivitiesV1:[{...measurement,materialCheck:{...check,reviewedAt:q.reviewedAt-1}}]}]};
 assert.equal(on(stale,today).priority,activity.priority);
 assert.equal(readStudyMaterials(checked).attempts.length,0);
 assert.equal(readStudyMaterials(recent).attempts.length,0);
 assert.ok(applyMaterialCommand(state,{kind:'record-material-attempt',questionId:q.id,questionReviewedAt:q.reviewedAt,expectedSections:[section],attemptId:'a1',sessionId:'s1',mode:'online',assistance:'none',feedback:{earned:40,max:40,points:[{criterion:'Calculation',available:40,awarded:40,feedback:'Correct'}],workedAnswer:'Correct',next:'Next',mistakeType:'other'}},Math.max(now,q.reviewedAt)+1000).error);
 state=write(state,{kind:'set-learning-section',chapterId:c.id,sectionId:section,status:'unseen'});
 assert.equal(candidates(state).some(a=>a.id===activity.id),false);
});

test('disputed estimated marks remain in history but are excluded from comparable scores, and can be restored explicitly',()=>{
 const {s,c,m}=setup(),saved=write(s,question(m,[c.sections[0].id]));
 const q=readStudyMaterials(saved).questions[0],at=q.reviewedAt+1000;
 const feedback={earned:4,max:4,points:[{criterion:'Calculation',available:4,awarded:4,feedback:'Correct'}],workedAnswer:'Calculate speed',next:'Next',mistakeType:'other'};
 const recorded=applyMaterialCommand(saved,{kind:'record-material-attempt',questionId:q.id,questionReviewedAt:q.reviewedAt,expectedSections:q.sectionIds,attemptId:'one',sessionId:'s1',mode:'online',assistance:'none',feedback},at).snapshot;
 assert.ok(recorded);
 assert.equal(readMaterialProgress(recorded,at).rows[0].latest.feedback.earned,4);
 const command={kind:'set-material-attempt-disputed',questionId:q.id,attemptId:'one',disputed:true};
 const disputed=applyPlannerCommand(recorded,command,today).snapshot;
 assert.ok(disputed);
 assert.equal(readStudyMaterials(disputed).attempts[0].disputed,true);
 assert.equal(readStudyMaterials(disputed).attempts[0].feedback.earned,4);
 assert.equal(readStudyMaterials(disputed).questions[0].teacherMarks,2);
 assert.equal(readMaterialProgress(disputed,at).rows[0].latest,null);
 assert.equal(readMaterialProgress(disputed,at).rows[0].attempts.length,1);
 assert.ok(applyPlannerCommand(recorded,{...command,questionId:'other'},today).error);
 assert.ok(applyPlannerCommand(recorded,{...command,disputed:'yes'},today).error);
 const restored=applyPlannerCommand(disputed,{...command,disputed:false},today).snapshot;
 assert.equal(readStudyMaterials(restored).attempts[0].disputed,undefined);
 assert.equal(readMaterialProgress(restored,at).rows[0].latest.feedback.earned,4);
 assert.equal(readStudyMaterials(recorded).attempts[0].disputed,undefined);
});
test('reviewed remapping retains original marks and scope provenance, not evidence for a new section',()=>{
 const {s,c,m}=setup(),saved=write(s,question(m,[c.sections[0].id]));
 const q=readStudyMaterials(saved).questions[0],at=q.reviewedAt+1000;
 const feedback={earned:2,max:4,points:[{criterion:'Calculation',available:4,awarded:2,feedback:'Partial'}],workedAnswer:'Calculate speed',next:'Next',mistakeType:'calculation'};
 let state=applyMaterialCommand(saved,{kind:'record-material-attempt',questionId:q.id,questionReviewedAt:q.reviewedAt,expectedSections:q.sectionIds,attemptId:'one',sessionId:'s1',mode:'online',assistance:'none',feedback},at).snapshot;
 assert.ok(state);
 assert.equal(readStudyMaterials(state).attempts[0].scopeKey,materialSectionKey(q.sectionIds));
 // Simulate older stored evidence without a scope key.
 const legacy=structuredClone(state);delete legacy.settings.studyMaterialsV1.attempts[0].scopeKey;
 state=write(legacy,{kind:'set-learning-section',chapterId:c.id,sectionId:c.sections[1].id,status:'covered'});
 state=write(state,{kind:'remap-material-question',questionId:q.id,sectionIds:[c.sections[1].id],reviewed:true});
 const lib=readStudyMaterials(state);
 assert.equal(lib.attempts[0].scopeKey,materialSectionKey(q.sectionIds));
 assert.equal(lib.attempts[0].feedback.earned,2);
 assert.equal(lib.questions[0].reviewedAt,q.reviewedAt);
 assert.equal(materialAttemptMatchesScope(lib.attempts[0],lib.questions[0]),false);
 assert.equal(readMaterialProgress(state,at).rows[0].latest,null);
 assert.equal(readMaterialProgress(state,at).rows[0].attempts.length,1);
 const invalid=structuredClone(state);invalid.settings.studyMaterialsV1.attempts[0].scopeKey='not json';
 assert.equal(readStudyMaterials(invalid),null);
});
test('supported examples use familiar reviewed same-section solutions without revealing fresh questions',()=>{
 const {s,c,m}=setup(),section=c.sections[0].id;
 let state=write(s,question(m,[section]));
 const first=readStudyMaterials(state).questions[0];
 state=write(state,{...question(m,[section]),reference:'Page 3, Q2',prompt:'A fresh question',teacherMarks:null,losses:[]});
 const data=readPlannerData(state);
 const base=studyActivityCandidates(data,undefined,{date:'2099-01-01'}).find(a=>a.kind==='chapter-review'&&a.sectionId===section);
 const activity={...base,practiceMethods:[{id:'worked-example',supported:true}]};
 const chosen=workedExampleForActivity(data,activity,'2099-01-01');
 assert.equal(chosen.question.id,first.id);
 assert.equal(chosen.question.solution,first.solution);
 assert.equal(workedExampleForActivity(data,base,'2099-01-01'),undefined);
 assert.equal(workedExampleForActivity(data,{...activity,subjectId:'m'},'2099-01-01'),undefined);
 assert.equal(workedExampleForActivity(data,activity,'2000-01-01'),undefined);
 const onlyFresh={...data,studyMaterials:{...data.studyMaterials,questions:data.studyMaterials.questions.filter(q=>q.id!==first.id)}};
 assert.equal(workedExampleForActivity(onlyFresh,activity,'2099-01-01'),undefined);
 const emptySolution={...data,studyMaterials:{...data.studyMaterials,questions:data.studyMaterials.questions.map(q=>q.id===first.id?{...q,solution:''}:q)}};
 assert.equal(workedExampleForActivity(emptySolution,activity,'2099-01-01'),undefined);
 const rows=studyActivityCandidates(data,undefined,{date:'2099-01-01',subjectId:'p'});
 const selected=chooseStudyActivity(rows,40,new Set(['material:'+first.id,base.id]));
 assert.ok(selected?.materialQuestionId!==first.id);
});

test('explicit exam practice prefers original SEC source only within the equal-priority eligible tier',()=>{
 const {s,c,m}=setup(),section=c.sections[0].id;
 let state=write(s,{...question(m,[section]),teacherMarks:null,losses:[]});
 const school=readStudyMaterials(state).questions[0];
 state=write(state,{kind:'add-study-material',subjectId:'p',title:'SEC papers',materialKind:'sec-paper',edition:'',authorised:true});
 const source=readStudyMaterials(state).materials.find(m=>m.kind==='sec-paper');
 const archive={paperId:'lc/physics/2024/paper.pdf',schemeId:'lc/physics/2024/marking-scheme.pdf',paperPage:4,schemePage:8,subjectKey:'physics',paperYear:2024};
 const reference='Question 1';
 state=write(state,{...question(source,[section]),reference,prompt:referenceOnlyPrompt(reference),solution:'',originalWorkings:undefined,referenceOnly:true,teacherMarks:null,losses:[],archive});
 const official=readStudyMaterials(state).questions.find(q=>q.materialId===source.id);
 const select=(excluded=new Set(),budget=25)=>selectExamPractice(readPlannerData(state),'p',[section],today,budget,excluded);
 assert.equal(select().materialQuestionId,official.id);
 assert.equal(select(new Set(['material:'+official.id])).materialQuestionId,school.id);
 assert.equal(select(new Set(),14),null);
 // A higher-priority teacher-marked weakness must still win.
 const stronger=structuredClone(state);stronger.settings.studyMaterialsV1.questions.find(q=>q.id===school.id).teacherMarks=0;
 assert.equal(selectExamPractice(readPlannerData(stronger),'p',[section],today,25,new Set()).materialQuestionId,school.id);
});

test('same-response teacher comparisons preserve the AI estimate and original teacher mark, and are descriptive only',()=>{
 const {s,c,m}=setup(),saved=write(s,question(m,[c.sections[0].id]));
 const q=readStudyMaterials(saved).questions[0],at=q.reviewedAt+1000;
 const feedback={earned:3,max:4,points:[{criterion:'Calculation',available:4,awarded:3,feedback:'Partial'}],workedAnswer:'Calculate speed',next:'Next',mistakeType:'calculation'};
 let state=applyMaterialCommand(saved,{kind:'record-material-attempt',questionId:q.id,questionReviewedAt:q.reviewedAt,expectedSections:q.sectionIds,attemptId:'one',sessionId:'s1',mode:'online',assistance:'none',feedback},at).snapshot;
 assert.ok(state);
 const command={kind:'set-material-teacher-comparison',questionId:q.id,attemptId:'one',earned:2,confirmedSameResponse:true};
 assert.equal(readMaterialMarkComparisons(state,at).overall.pairs,0);
 assert.ok(applyMaterialCommand(state,{...command,confirmedSameResponse:false},at+1000).error);
 assert.ok(applyMaterialCommand(state,{...command,earned:5},at+1000).error);
 assert.ok(applyMaterialCommand(state,{...command,earned:1.5},at+1000).error);
 assert.ok(applyMaterialCommand(state,{...command,questionId:'other'},at+1000).error);
 assert.ok(applyMaterialCommand(state,command,at-1).error);
 const original=structuredClone(state),withPair=applyMaterialCommand(state,command,at+1000).snapshot;
 assert.deepEqual(state,original);
 assert.equal(readStudyMaterials(withPair).questions[0].teacherMarks,2);
 assert.equal(readStudyMaterials(withPair).attempts[0].feedback.earned,3);
 assert.deepEqual(readMaterialProgress(withPair,at+1000).rows[0].latest.feedback,feedback);
 assert.equal(readMaterialMarkComparisons(withPair,at).overall.pairs,0);
 const report=readMaterialMarkComparisons(withPair,at+1000);
 assert.equal(report.overall.pairs,1);assert.equal(report.overall.distinctQuestions,1);
 assert.equal(report.overall.mae,25);assert.equal(report.overall.bias,25);assert.equal(report.overall.withinFive,0);
 const disputed=applyMaterialCommand(withPair,{kind:'set-material-attempt-disputed',questionId:q.id,attemptId:'one',disputed:true},at+1001).snapshot;
 assert.equal(readMaterialMarkComparisons(disputed,at+1001).overall.mae,25);
 assert.equal(readMaterialMarkComparisons(disputed,at+1001).overall.disputed,1);
 assert.equal(readMaterialProgress(disputed,at+1001).rows[0].latest,null);
 const changed=applyMaterialCommand(disputed,{...command,earned:4},at+2000).snapshot;
 assert.equal(readMaterialMarkComparisons(changed,at+2000).overall.bias,-25);
 const cleared=applyMaterialCommand(changed,{...command,earned:null},at+3000).snapshot;
 assert.equal(readMaterialMarkComparisons(cleared,at+3000).overall.pairs,0);
 assert.equal(readStudyMaterials(cleared).attempts[0].disputed,true);
 assert.equal(readStudyMaterials(cleared).attempts[0].feedback.earned,3);
});


test('reviewed generic contrast and synthesis metadata survives a guarded import and is removed on remapping',()=>{
 let {s,c,m}=setup();
 const a=c.sections[0].id,b=c.sections[1].id;
 s=write(s,{kind:'set-learning-section',chapterId:c.id,sectionId:b,status:'covered'});
 const base={...question(m,[a,b]),teacherMarks:null,losses:[],reference:'Synthetic combination',practiceIntent:{version:1,kind:'synthesis'}};
 assert.ok(applyPlannerCommand(s,{...base,sectionIds:[a]},today).error);
 assert.ok(applyPlannerCommand(s,{...base,practiceIntent:{version:1,kind:'contrast',family:'bad family',side:'a'}},today).error);
 assert.ok(applyPlannerCommand(s,{...base,reviewed:false},today).error);
 s=write(s,base);
 const q=readStudyMaterials(s).questions[0];
 assert.deepEqual(q.practiceIntent,{version:1,kind:'synthesis'});
 const remapped=write(s,{kind:'remap-material-question',questionId:q.id,sectionIds:[a],reviewed:true});
 assert.equal(readStudyMaterials(remapped).questions[0].practiceIntent,undefined);
 assert.deepEqual(readStudyMaterials(s).questions[0].practiceIntent,{version:1,kind:'synthesis'});
});

test('generic practice roles support content-independent interleaving and synthesis without inflating readiness',()=>{
 const at=Date.UTC(2026,11,5,12),DAY=86400000;
 const base={materialId:'m',reviewedAt:at-DAY,teacherMarks:null,maxMarks:10};
 const a={...base,id:'a',sectionIds:['alpha'],practiceIntent:{version:1,kind:'contrast',family:'method-choice',side:'a'}};
 const b={...base,id:'b',sectionIds:['beta'],practiceIntent:{version:1,kind:'contrast',family:'method-choice',side:'b'}};
 const combined={...base,id:'ab',sectionIds:['alpha','beta'],practiceIntent:{version:1,kind:'synthesis'}};
 const qs=[a,b,combined],ms=[{id:'m',subjectId:'s'}];
 const attempts=[a,b].flatMap(q=>[0,1].map(i=>({id:q.id+i,questionId:q.id,sessionId:q.id+i,at:at+i*DAY,assistance:'none',firstInSession:true,feedback:{earned:9,max:10},scopeKey:JSON.stringify(q.sectionIds)})));
 const ready=(rows=attempts,when=today)=>materialScopeReadiness(qs,ms,rows,when);
 assert.equal(ready().size,2);
 assert.ok(ready().has(practiceScopeKey('s',['alpha'])));
 assert.equal(synthesisPracticeReady(combined,'s',ready(),attempts),true);
 assert.equal(synthesisPracticeReady({...combined,practiceIntent:undefined},'s',ready(),attempts),false);
 assert.equal(synthesisPracticeReady(combined,'other',ready(),attempts),false);
 assert.equal(synthesisPracticeReady(combined,'s',ready(),[...attempts,{questionId:'ab'}]),false);
 assert.equal(synthesisPracticeReady(combined,'s',ready(attempts.map(r=>r.id==='b1'?{...r,disputed:true}:r)),attempts),false);
 const assisted={...attempts[3],id:'retry',at:at+2*DAY,assistance:'cue'};
 assert.equal(synthesisPracticeReady(combined,'s',ready([...attempts,assisted]),attempts),false);
 assert.equal(ready(attempts,'2027-02-01').size,0);
 const contrasts=practiceContrastIndex(qs,ms,attempts,today);
 assert.ok(contrastingPractice(contrasts.get('a'),contrasts.get('b')));
 assert.equal(contrasts.has('ab'),false);
 const activity={kind:'material-question',subjectId:'s',title:'Practice',minutes:15,minimum:15,priority:62,essential:false,reason:'Reviewed source',instructions:'Independent attempt'};
 const simple={...activity,id:'a'},synth={...activity,id:'z',synthesisReady:true};
 assert.equal(chooseStudyActivity([simple,synth],30,new Set()).id,'z');
 assert.equal(chooseStudyActivity([{...simple,priority:63},synth],30,new Set()).id,'a');
 assert.equal(chooseStudyActivity([simple,synth],10,new Set()),null);
 assert.equal(chooseStudyActivity([simple,synth,{...simple,id:'hw',kind:'homework',essential:true}],30,new Set()).id,'hw');
});


test('synthetic student progresses from independent component practice to a reviewed synthesis through the actual writer and selector',()=>{
 let {s,c,m}=setup();
 const a=c.sections[0].id,b=c.sections[1].id;
 s=write(s,{kind:'set-learning-section',chapterId:c.id,sectionId:b,status:'covered'});
 const at=Date.UTC(2026,11,1,12),DAY=86400000;
 function add(reference,sections,practiceIntent){
  const command={kind:'add-material-question',materialId:m.id,reference,prompt:'Synthetic test prompt '+reference,solution:'Synthetic reviewed scoring guidance',sectionIds:sections,minutes:15,maxMarks:10,teacherMarks:null,losses:[],reviewed:true,...(practiceIntent?{practiceIntent}:{})};
  const r=applyMaterialCommand(s,command,at);assert.ok(r.snapshot,r.error);s=r.snapshot;
  return readStudyMaterials(s).questions.at(-1);
 }
 const left=add('Component A',[a],{version:1,kind:'contrast',family:'choose-method',side:'a'});
 const right=add('Component B',[b],{version:1,kind:'contrast',family:'choose-method',side:'b'});
 const combined=add('Integration A and B',[a,b],{version:1,kind:'synthesis'});
 const ordinary=add('Ordinary two-part exercise',[a,b]);
 const candidates=()=>studyActivityCandidates(readPlannerData(s),undefined,{date:today,subjectId:'p'});
 const find=(q)=>candidates().find(a=>a.materialQuestionId===q.id);
 assert.equal(find(combined).synthesisReady,undefined);
 const feedback={earned:9,max:10,points:[{criterion:'Synthetic criterion',available:10,awarded:9,feedback:'Near-complete'}],workedAnswer:'Synthetic feedback',next:'Check the remaining step',mistakeType:'other'};
 for(const q of [left,right])for(const offset of [2,4]){
  const r=applyMaterialCommand(s,{kind:'record-material-attempt',questionId:q.id,questionReviewedAt:q.reviewedAt,expectedSections:q.sectionIds,attemptId:q.id+'-'+offset,sessionId:q.id+'-session-'+offset,mode:'online',assistance:'none',feedback},at+offset*DAY);
  assert.ok(r.snapshot,r.error);s=r.snapshot;
 }
 assert.equal(find(combined).synthesisReady,true);
 assert.equal(find(ordinary).synthesisReady,undefined);
 const chosen=chooseStudyActivity([find(ordinary),find(combined)],30,new Set());
 assert.equal(chosen.materialQuestionId,combined.id);
 assert.match(chosen.reason,/synthesis/);
 assert.equal(materialQuestionForActivity(readPlannerData(s),chosen).id,combined.id);
 const disputed=applyMaterialCommand(s,{kind:'set-material-attempt-disputed',questionId:right.id,attemptId:right.id+'-4',disputed:true},at+6*DAY);
 assert.ok(disputed.snapshot,disputed.error);s=disputed.snapshot;
 assert.equal(find(combined).synthesisReady,undefined);
 s=write(s,{kind:'set-learning-section',chapterId:c.id,sectionId:b,status:'in-progress'});
 assert.equal(find(combined),undefined);
 assert.equal(readStudyMaterials(s).attempts.length,4);
});


test('full material history preserves attempts and other learning activities rather than offering unsavable assessments',()=>{
 const {s,c,m}=setup(),saved=write(s,question(m,[c.sections[0].id]));
 const q=readStudyMaterials(saved).questions[0],at=q.reviewedAt;
 const feedback={earned:3,max:4,points:[{criterion:'Calculation',available:4,awarded:3,feedback:'Check units'}],workedAnswer:'Calculate speed',next:'Check units',mistakeType:'calculation'};
 const full=structuredClone(saved);
 full.settings.studyMaterialsV1.attempts=Array.from({length:MATERIAL_ATTEMPT_LIMIT},(_,i)=>({id:'a'+i,questionId:q.id,sessionId:'s'+i,at:at+i,mode:'online',marking:'estimated-ai',firstInSession:true,assistance:'none',scopeKey:materialSectionKey(q.sectionIds),feedback}));
 const lib=readStudyMaterials(full);assert.ok(lib);assert.equal(materialAttemptCapacity(lib),0);
 const before=structuredClone(full),rows=studyActivityCandidates(readPlannerData(full),undefined,{date:today});
 assert.ok(rows.every(a=>a.materialQuestionId!==q.id));assert.ok(rows.some(a=>a.kind==='chapter-review'));assert.ok(rows.some(a=>a.kind==='homework'));
 assert.ok(applyMaterialCommand(full,{kind:'record-material-attempt',questionId:q.id,questionReviewedAt:at,expectedSections:q.sectionIds,attemptId:'extra',sessionId:'extra',mode:'online',assistance:'none',feedback},at+1000).error);
 assert.deepEqual(full,before);
 const near=structuredClone(full);near.settings.studyMaterialsV1.attempts.pop();
 assert.equal(materialAttemptCapacity(readStudyMaterials(near)),1);
 const result=applyMaterialCommand(near,{kind:'record-material-attempt',questionId:q.id,questionReviewedAt:at,expectedSections:q.sectionIds,attemptId:'extra',sessionId:'extra',mode:'online',assistance:'none',feedback},at+1000);
 assert.ok(result.snapshot,result.error);assert.equal(readStudyMaterials(result.snapshot).attempts.length,MATERIAL_ATTEMPT_LIMIT);
});
