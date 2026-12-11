import assert from 'node:assert/strict';
import test from 'node:test';
import {subjectPracticeMethods,recommendPracticeMethod} from '../preview/src/features/learning/subject-practice-methods.ts';
import {studyActivityCandidates} from '../preview/src/features/learning/study-activities.ts';
const ids=(name,profile)=>subjectPracticeMethods(name,profile).map(m=>m.id);
test('subject methods follow exact taxonomy identity and preserve general retrieval alternatives',()=>{
 const expected={
  Maths:'problem','Applied Mathematics':'problem',Physics:'problem',Biology:'diagram',Science:'problem',
  English:'essay',History:'essay',Geography:'source',Spanish:'language-writing',Irish:'language-writing',
  French:'language-writing',Music:'music-listening',Economics:'economics',Accounting:'accounting',
  'Computer Science':'code',DCG:'design'
 };
 for(const [name,first] of Object.entries(expected)){
  const methods=subjectPracticeMethods(name);
  assert.equal(methods[0].id,first,name);
  assert.equal(new Set(methods.map(m=>m.id)).size,methods.length);
  assert.ok(methods.every(m=>m.minimum<=m.minutes&&m.attempt&&m.check));
  assert.ok(methods.some(m=>m.id==='recall'));
 }
 assert.deepEqual(ids('Advanced Physics workshop'),['exercise','recall','explain']);
 assert.deepEqual(ids('Physics',{taxonomyId:'custom-physics'}),['exercise','recall','explain']);
 assert.equal(ids('My renamed subject',{taxonomyId:'spanish'})[0],'language-writing');
 assert.ok(ids('Spanish').includes('listening'));
 assert.ok(ids('Spanish').includes('speaking'));
 assert.ok(!ids('English').includes('speaking'));
 assert.ok(ids('Music').includes('composition'));
});
test('recommendation fits the remaining activity budget and does not assume access to media',()=>{
 const methods=subjectPracticeMethods('Maths');
 assert.equal(recommendPracticeMethod(methods,20).id,'problem');
 assert.equal(recommendPracticeMethod(methods,10).id,'diagram');
 assert.equal(recommendPracticeMethod(subjectPracticeMethods('English'),10).id,'source');
 assert.equal(subjectPracticeMethods('Spanish').find(m=>m.id==='speaking').medium,'offline');
 assert.match(subjectPracticeMethods('Music').find(m=>m.id==='music-listening').attempt,/authorised recording/);
});
test('only covered sections receive subject-aware recommendations, with generic fallback for custom subjects',()=>{
 const data={subjects:[{id:'lang',name:'Spanish'},{id:'other',name:'Custom'}],tasks:[],exams:[],learningCoverage:{version:1,links:[],chapters:[
  {id:'c',subjectId:'lang',book:'Textbook',edition:'',title:'Unit 1',sections:[{id:'s',title:'Introductions',status:'covered'},{id:'u',title:'Unseen',status:'unseen'},{id:'p',title:'Partial',status:'in-progress'}]},
  {id:'d',subjectId:'other',book:'Notes',edition:'',title:'Unit',sections:[{id:'v',title:'Basics',status:'covered'}]}
 ]}};
 const rows=studyActivityCandidates(data,undefined,{date:'2026-12-11'});
 assert.equal(rows.length,2);
 assert.match(rows.find(a=>a.sectionId==='s').instructions,/Suggested method: Write in the target language/);
 assert.match(rows.find(a=>a.sectionId==='v').instructions,/Suggested method: Apply knowledge in an exercise/);
 assert.ok(!rows.some(a=>a.sectionId==='u'||a.sectionId==='p'));
});
