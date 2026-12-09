import test from 'node:test';
import assert from 'node:assert/strict';
import {applyTestCommand,testTime,readEditableTests} from '../preview/src/features/assessments/test-model.ts';
const today='2026-12-08';
const state={settings:{},subjects:[{id:'m',name:'Maths'},{id:'p',name:'Physics'}],classTopics:[{id:'a',subjectId:'m',label:'Algebra',status:'done'},{id:'b',subjectId:'p',label:'Forces',status:'learning'}],events:[{id:'class',name:'Maths',subjectId:'m',type:'class',slots:[{days:[1],start:'10:00',end:'11:00'}]}],studyPlans:{[today]:{blocks:[{items:[{logged:true},{logged:false}]}]}},unrelated:{keep:true}};
const draft={kind:'save-test',subjectId:'m',name:'Algebra test',date:today,topicIds:['a'],topicsUnknown:false};
test('manual tests derive class time, retain original schema and invalidate only unlogged study suggestions',()=>{
 assert.equal(testTime(state,'m',today).time,'10:00');
 assert.equal(testTime(state,'m','2026-12-09').time,null);
 assert.equal(testTime(state,'p',today).time,'09:30');
 const saved=applyTestCommand(state,draft,today).snapshot;
 const exam=saved.exams[0];assert.equal(exam.assessmentType,'test');assert.equal(exam.kind,'test');assert.deepEqual(exam.sittings,[{subjectId:'m',date:today,time:'10:00',topics:['a'],topicsUnknown:false}]);
 assert.deepEqual(saved.studyPlans[today].blocks[0].items,[{logged:true}]);assert.deepEqual(saved.unrelated,state.unrelated);assert.equal(state.exams,undefined);
 assert.ok('error' in applyTestCommand(state,{...draft,topicIds:['b']},today));assert.ok('error' in applyTestCommand(state,{...draft,date:'2026-12-09'},today));
 const unknown=applyTestCommand(state,{...draft,topicsUnknown:true},today).snapshot;
 assert.deepEqual(unknown.exams[0].sittings[0].topics,[]);
});
test('editing tests preserves existing results, IDs and metadata; rejects ambiguous or incompatible edits',()=>{
 const original=applyTestCommand(state,draft,today).snapshot;
 const e=original.exams[0];const withResult={...original,exams:[{...e,extra:'keep',sittings:[{...e.sittings[0],time:'10:15',result:{markingType:'letter',letter:'A'},topicResults:{a:'right'},custom:true}]}]};
 const edited=applyTestCommand(withResult,{...draft,id:e.id,name:'Updated'},today).snapshot;
 assert.equal(edited.exams[0].name,'Updated');assert.equal(edited.exams[0].extra,'keep');assert.deepEqual(edited.exams[0].sittings,withResult.exams[0].sittings);
 assert.equal(readEditableTests(withResult)[0].hasResults,true);
 assert.ok('error' in applyTestCommand(withResult,{...draft,id:e.id,topicIds:[],topicsUnknown:true},today));
 assert.ok('error' in applyTestCommand({...withResult,exams:[...withResult.exams,...withResult.exams]},{...draft,id:e.id},today));
});

test('new assessment topics are added atomically as completed class topics',()=>{
 const next=applyTestCommand(state,{...draft,newTopicLabels:['Quadratics','Functions']},today).snapshot;
 assert.equal(next.classTopics.length,state.classTopics.length+2);
 assert.equal(next.classTopics[2].status,'done');assert.equal(next.classTopics[2].completedDate,today);
 assert.deepEqual(next.exams[0].sittings[0].topics,['a',...next.classTopics.slice(2).map(t=>t.id)]);
 assert.ok('error' in applyTestCommand(state,{...draft,newTopicLabels:['algebra']},today));
 assert.ok('error' in applyTestCommand(state,{...draft,date:'2026-12-09',newTopicLabels:['Never created']},today));
 assert.equal(state.classTopics.length,2);
});
