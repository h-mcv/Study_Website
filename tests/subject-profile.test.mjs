import test from 'node:test';
import assert from 'node:assert/strict';
import {classifySubject,readSubjectProfile} from '../preview/src/data/subject-profile.ts';
import {applyPlannerCommand} from '../preview/src/features/planner/planner-commands.ts';
test('subject creation restores original metadata without guessing partial names',()=>{
 assert.equal(classifySubject('Applied Maths').id,'applied-maths');assert.equal(classifySubject('maths').id,'maths');assert.equal(classifySubject('Maths club'),undefined);
 const result=applyPlannerCommand({settings:{},subjects:[]},{kind:'save-subject',title:'Physics'});
 assert.equal(result.snapshot.subjects[0].taxonomyId,'physics');assert.equal(result.snapshot.subjects[0].category,'stem');
 assert.equal(result.snapshot.subjects[0].examSubject,true);assert.ok(applyPlannerCommand({settings:{},subjects:{}},{kind:'save-subject',title:'Physics'}).error);
});
test('new classes find or create a subject atomically and retain explicit links',()=>{
 const base={settings:{},subjects:[],events:[]};
 const event={title:'Physics',type:'class',date:'2027-01-04',subjectId:'',location:'',notes:'',inSchool:true,supervised:false,slots:[{start:'09:00',end:'10:00',days:[]}]};
 const a=applyPlannerCommand(base,{kind:'save-event-series',event},'2027-01-01');assert.equal(a.snapshot.subjects.length,1);assert.equal(a.snapshot.events[0].subjectId,a.snapshot.subjects[0].id);
 const b=applyPlannerCommand(a.snapshot,{kind:'save-event-series',event:{...event,date:'2027-01-05'}},'2027-01-01');assert.equal(b.snapshot.subjects.length,1);
 const conflict=applyPlannerCommand(a.snapshot,{kind:'save-event-series',event:{...event,title:'English'}},'2027-01-01');assert.ok(conflict.error);assert.equal(a.snapshot.subjects.length,1);
});
test('subject edits preserve identity, historical records and unknown fields and update class colours',()=>{
 const base={settings:{},subjects:[{id:'p',name:'Physics',taxonomyId:'physics',color:'#111111',extra:42}],events:[{id:'e',type:'class',subjectId:'p',name:'Physics',color:'#111111'}],tasks:[{id:'t',subjectId:'p'}],flashcardDecks:[{id:'d',subjectId:'p'}]};
 const {id,...profile}=readSubjectProfile(base.subjects[0]);
 const changes={...profile,name:'Physics HL',level:'H',color:'#223344',active:false};
 const result=applyPlannerCommand(base,{kind:'edit-subject',id,changes},'2027-01-01');assert.equal(result.snapshot.subjects[0].extra,42);assert.equal(result.snapshot.subjects[0].id,'p');assert.equal(result.snapshot.subjects[0].level,'H');assert.equal(result.snapshot.events[0].color,'#223344');assert.equal(result.snapshot.events[0].name,'Physics');assert.deepEqual(result.snapshot.tasks,base.tasks);assert.deepEqual(result.snapshot.flashcardDecks,base.flashcardDecks);assert.equal(base.subjects[0].name,'Physics');assert.ok(applyPlannerCommand(base,{kind:'edit-subject',id,changes:{...changes,target:-1}}).error);
});

test('subject commands ignore extra fields rather than replacing identity or unknown stored data',()=>{
 const base={settings:{},subjects:[{id:'p',name:'Physics',extra:42}]};
 const {id,...profile}=readSubjectProfile(base.subjects[0]);
 const result=applyPlannerCommand(base,{kind:'edit-subject',id,changes:{...profile,id:'foreign',extra:0}},'2027-01-01');
 assert.equal(result.snapshot.subjects[0].id,'p');assert.equal(result.snapshot.subjects[0].extra,42);
});
