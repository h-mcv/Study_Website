import test from 'node:test';
import assert from 'node:assert/strict';
import {applyExamSetup,readEditableExamSchedules} from '../preview/src/features/assessments/exam-setup-model.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
import {calendarSegments} from '../preview/src/features/planner/planner-calendar.ts';
const today='2026-12-08';
const state={settings:{},subjects:[{id:'p',name:'Physics'},{id:'m',name:'Maths'}],classTopics:[{id:'f',subjectId:'p',label:'Forces'}],events:[{id:'keep',type:'class',name:'Class',slots:[{days:[1],start:'10:00',end:'11:00'}]}],studyPlans:{[today]:{blocks:[{items:[{logged:true},{logged:false}]}]}},extra:true};
const first={subjectId:'p',customName:'',date:today,start:'09:30',end:'11:30',notes:'bring calculator',topicIds:['f'],topicsUnknown:false};
const command={kind:'mock',name:'',start:today,end:'2026-12-10',sittings:[first,{...first,subjectId:'',customName:'External subject',date:'2026-12-09',topicIds:[],topicsUnknown:true}],supervised:[{date:today,start:'14:00',end:'15:00'}]};
test('exam wizard atomically creates sittings and supervised blocks in original schema',()=>{
 const next=applyExamSetup(state,command,today).snapshot;
 const exam=next.exams[0],study=next.events[1];
 assert.equal(exam.assessmentType,'exam');assert.equal(exam.kind,'mock');assert.equal(exam.name,'');
 assert.equal(exam.sittings[0].topics[0],'f');assert.equal(exam.sittings[1].subjectName,'External subject');
 assert.equal(study.examPeriodId,exam.id);assert.equal(study.skippable,false);assert.equal(study.studyKind,'supervised');
 assert.equal(next.events[0],state.events[0]);assert.deepEqual(next.studyPlans[today].blocks[0].items,[{logged:true}]);assert.equal(next.extra,true);
 const data=readPlannerData(next);assert.equal(data.exams[0].name,'Mock exams');assert.ok(calendarSegments(data,today).some(x=>x.eventId===study.id&&x.event.supervised));
 assert.equal(state.exams,undefined);
 const removed=readPlannerData({...next,exams:[]});assert.ok(!calendarSegments(removed,today).some(x=>x.eventId===study.id));
});
test('reject overlap, duplicate subject, wrong topics, invalid dates and incompatible existing records',()=>{
 for(const bad of [{...command,sittings:[first,first]},{...command,supervised:[{date:today,start:'10:00',end:'11:00'}]},{...command,sittings:[{...first,topicIds:['other']}]},{...command,sittings:[{...first,date:'2026-12-11'}]},{...command,sittings:[first,{...first,subjectId:'m'}]}])assert.ok('error' in applyExamSetup(state,bad,today));
 assert.ok('error' in applyExamSetup({...state,exams:[{id:'old',sittings:[{date:today,time:'10:00',end:'11:00'}]}]},command,today));
 assert.ok('error' in applyExamSetup({...state,events:{}},command,today));
});

test('existing exam edits retain evidence, custom subject identity, original study links and metadata',()=>{
 const created=applyExamSetup(state,command,today).snapshot;
 const exam=created.exams[0],graded={...created,exams:[{...exam,extra:'keep',sittings:[{...exam.sittings[0],result:{markingType:'letter',letter:'A'},topicResults:{f:'right'},custom:'keep'},exam.sittings[1]]}]};
 const draft=readEditableExamSchedules(graded)[0];
 assert.equal(draft.existingId,exam.id);assert.equal(draft.sittings[0].hasResults,true);
 const next=applyExamSetup(graded,{...draft,end:'2026-12-11',sittings:draft.sittings.map((s,i)=>i===0?{...s,notes:'Revised',start:'09:00'}:s)},today).snapshot;
 assert.equal(next.exams.length,1);assert.equal(next.exams[0].id,exam.id);assert.equal(next.exams[0].extra,'keep');
 assert.equal(next.exams[0].sittings[0].id,exam.sittings[0].id);assert.deepEqual(next.exams[0].sittings[0].result,graded.exams[0].sittings[0].result);
 assert.deepEqual(next.exams[0].sittings[0].topicResults,{f:'right'});assert.equal(next.exams[0].sittings[1].subjectId,exam.sittings[1].subjectId);assert.deepEqual(next.events,graded.events);
 assert.ok('error' in applyExamSetup(graded,{...draft,sittings:draft.sittings.slice(1)},today));
 assert.ok('error' in applyExamSetup(graded,{...draft,supervised:[]},today));
 assert.ok('error' in applyExamSetup(graded,{...draft,sittings:[{...draft.sittings[0],topicIds:[],topicsUnknown:true},draft.sittings[1]]},today));
 assert.ok('error' in applyExamSetup(graded,{...draft,supervised:[{...draft.supervised[0],start:'15:00',end:'16:00'}]},today));
});

test('new exam topics save in the same mutation and rejected schedules never create them',()=>{
 const next=applyExamSetup(state,{...command,sittings:[{...first,newTopicLabels:['Motion']}]},today).snapshot;
 assert.equal(next.classTopics[1].label,'Motion');assert.equal(next.classTopics[1].status,'done');
 assert.deepEqual(next.exams[0].sittings[0].topics,['f',next.classTopics[1].id]);
 assert.ok('error' in applyExamSetup(state,{...command,sittings:[{...first,newTopicLabels:['forces']}]},today));
 assert.ok('error' in applyExamSetup(state,{...command,sittings:[{...first,newTopicLabels:['Motion']}],supervised:[{date:today,start:'10:00',end:'11:00'}]},today));
 assert.equal(state.classTopics.length,1);
});
