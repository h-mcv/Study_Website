import assert from 'node:assert/strict';
import test from 'node:test';
import {searchStudyRecords} from '../preview/src/parity/study-record-search.ts';

test('workspace search uses the original study record order and hides ambiguous and cross-brand results',()=>{
 const snapshot={settings:{},
  tasks:[{id:'one',title:'Algebra worksheet',due:'2026-12-14'},{id:'ambiguous',title:'Algebra copy'},{id:'ambiguous',title:'Algebra clone'}],
  subjects:[{id:'m',name:'Algebra',active:true,category:'stem'},{id:'retired',name:'Algebra B',active:false}],
  classTopics:[{id:'two',subjectId:'m',label:'Algebra methods'}],
  exams:[{id:'three',assessmentType:'test',name:'Algebra test',start:'2026-12-16',end:'2026-12-16',sittings:[{subjectId:'m',date:'2026-12-16'}]}],
  examTasks:[{id:'four',title:'Algebra coursework',dueDate:'2026-12-16'}],
  caoCourses:[{id:'five',name:'Algebra degree',code:'TR001'}],
 };
 assert.deepEqual(searchStudyRecords(snapshot,'a',true),[]);
 const lc=searchStudyRecords(snapshot,' ALGEBRA ',true);
 assert.deepEqual(lc.map(row=>[row.kind,row.id]),[['task','one'],['subject','m'],['topic','two'],['test','three'],['exam-task','four'],['course','five']]);
 assert.equal(lc[2].subjectId,'m');
 assert.deepEqual(searchStudyRecords(snapshot,'tr001',false),[]);
 assert.deepEqual(searchStudyRecords(snapshot,'tr001',true).map(row=>row.kind),['course']);
 assert.deepEqual(searchStudyRecords(snapshot,'scientific calculator',true),[]);
 assert.deepEqual(searchStudyRecords({settings:{},tasks:Array.from({length:35},(_,i)=>({id:String(i),title:'Topic test '+i}))},'topic',false).map(row=>row.id),Array.from({length:30},(_,i)=>String(i)));
});
