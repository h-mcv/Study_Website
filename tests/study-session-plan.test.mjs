import test from 'node:test';
import assert from 'node:assert/strict';
import {planStudySession,practiceQueue,queuedActivity,mistakeQuestions,activityHeading} from '../preview/src/features/study/session-plan.ts';
import {chooseStudyActivity} from '../preview/src/features/learning/study-activities.ts';

const act=(id,minutes,priority,extra={})=>({id,kind:'topic-review',subjectId:'bio',title:id,minutes,minimum:5,priority,essential:false,reason:'r',instructions:'i',...extra});

test('the plan starts with what a session would open and never repeats or overruns',()=>{
 const all=[act('a',15,90),act('b',15,80),act('c',15,70),act('d',15,60)];
 const plan=planStudySession(all,45,new Set());
 assert.equal(plan[0].id,chooseStudyActivity(all,45,new Set()).id);
 assert.equal(new Set(plan.map(a=>a.id)).size,plan.length);
 assert.ok(plan.reduce((n,a)=>n+a.minutes,0)<=45);
 assert.ok(!planStudySession(all,45,new Set(['a'])).some(a=>a.id==='a'));
 assert.deepEqual(planStudySession(all,0,new Set()),[]);
});

const question=(id,extra={})=>({id,materialId:'test',reference:'Q'+id,prompt:'p',solution:'s',sectionIds:[],minutes:6,maxMarks:10,teacherMarks:4,losses:[],reviewedAt:5,...extra});
const data=(questions,attempts=[])=>({subjects:[{id:'bio',name:'Biology'}],tasks:[],learningCoverage:{chapters:[]},studyMaterials:{materials:[{id:'test',subjectId:'bio',title:'Cell test',kind:'school-exam'},{id:'book',subjectId:'bio',title:'Book',kind:'textbook'}],questions,attempts}});
const attempt=(questionId,earned,extra={})=>({questionId,at:10,assistance:'none',feedback:{earned,max:10},...extra});

test('school mistakes are lost marks that have not since been redone well',()=>{
 const rows=[question('1'),question('2',{teacherMarks:10}),question('3',{teacherMarks:8}),question('4',{materialId:'book'}),question('5',{teacherMarks:null})];
 assert.deepEqual(mistakeQuestions(data(rows)).map(r=>r.question.id),['1','3'],'biggest loss first');
 assert.deepEqual(mistakeQuestions(data(rows,[attempt('1',9)])).map(r=>r.question.id),['3']);
 assert.deepEqual(mistakeQuestions(data(rows,[attempt('1',9,{disputed:true}),attempt('3',9,{assistance:'worked-example'})])).map(r=>r.question.id),['1','3'],'disputed or helped results do not clear a mistake');
 assert.deepEqual(mistakeQuestions(data(rows),'maths'),[]);
});

test('a practice queue can be rebuilt one item at a time after a reload',()=>{
 const d=data([question('1',{materialId:'book',teacherMarks:null}),question('2',{materialId:'book',teacherMarks:null})],[attempt('1',5)]);
 const queue=practiceQueue(d,{type:'material',materialId:'book'});
 assert.deepEqual(queue.map(a=>a.id),['material:2','material:1'],'never tried comes first');
 for(const a of queue)assert.deepEqual(queuedActivity(d,undefined,a.id,[]),a);
 assert.equal(queue[0].materialScopeKey,'[]');
 assert.equal(activityHeading(d,queue[0]),'Book · Q2','the heading names the source, not the answer');
 assert.equal(queuedActivity(d,undefined,'material:gone',[]),null);
 const review={status:'ready',decks:[{deckId:'x:1',topic:'Cells',cards:3,due:1,planning:{subjectId:'bio'}}]};
 assert.equal(queuedActivity(d,review,'deck:x:1',[]).title,'Cells','ids may contain colons');
 assert.equal(practiceQueue(d,{type:'past',subjectId:'bio'})[0].kind,'exam-prep','older versions must still read the study log');
 assert.deepEqual(practiceQueue(d,{type:'past',subjectId:'none'}),[]);
});
