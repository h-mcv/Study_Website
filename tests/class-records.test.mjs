import test from 'node:test';
import assert from 'node:assert/strict';
import {readClassRecords} from '../preview/src/features/classes/class-records.ts';
import {courseSpecs,findCourseSpec,courseSpecUrl} from '../preview/src/features/classes/course-catalogue.ts';
test('class projection keeps subject scope and source data',()=>{
 const snapshot={settings:{},subjects:[{id:'a',name:'Maths'},{id:'b',name:'Irish',active:false}],classTopics:[{id:'x',subjectId:'a',label:'Algebra',status:'learning'},{id:'y',subjectId:'b',label:'Excluded',status:'done'},{id:'dup',subjectId:'a',label:'Duplicate',status:'done'},{id:'dup',subjectId:'a',label:'Duplicate',status:'learning'}],wordbankVocab:[{id:'v',subjectId:'a',phrase:'hola',english:'hello'}],wordbankVerbs:[{id:'v2',subjectId:'a',infinitive:'ser',english:'be',conjugations:{present:{forms:[{pronoun:'yo',form:'soy'}]}}}],subjectNotes:[{id:'n',subjectId:'a',title:'Note',type:'document',html:'<script>bad()</script>'}]};
 const before=JSON.stringify(snapshot);const result=readClassRecords(snapshot);
 assert.equal(result.length,1);assert.deepEqual(result[0].topics.map(t=>t.label),['Algebra']);assert.equal(result[0].verbs[0].tenses[0].forms[0].form,'soy');assert.equal(result[0].notes[0].html,'<script>bad()</script>');assert.equal(JSON.stringify(snapshot),before);
});
test('existing catalogue retains IDs, source hashes and aliases',()=>{
 assert.equal(courseSpecs.length,41);assert.equal(new Set(courseSpecs.map(s=>s.id)).size,41);
 assert.equal(findCourseSpec('LC Higher Level Maths')?.id,'lc-mathematics');
 assert.equal(findCourseSpec('Unrelated') ,null);
 assert.match(courseSpecUrl(findCourseSpec('Maths')),/LC%20Specs\//);
});

test('class records project the original language tense options and preserve unknown selections',()=>{
 const snapshot={settings:{},subjects:[{id:'i',name:'Irish',category:'language',taxonomyId:'irish'},{id:'s',name:'Spanish',category:'language',taxonomyId:'spanish'}],wordbankLearnedTenses:{i:['habitual-past','old-id'],s:['future']}};
 const [irish,spanish]=readClassRecords(snapshot);
 assert.deepEqual(irish.learnedTenses,['habitual-past','old-id']);
 assert.ok(irish.tenseOptions.some(t=>t.id==='habitual-past'));
 assert.ok(!irish.tenseOptions.some(t=>t.id==='preterite'));
 assert.ok(spanish.tenseOptions.some(t=>t.id==='preterite'));
 assert.equal(readClassRecords({...snapshot,wordbankLearnedTenses:{i:[null]}})[0].learnedTenses,null);
});

test('class topic projection exposes valid personal difficulty check-ins without mutating saved rows',()=>{
 const row={id:'t',subjectId:'s',label:'Grammar',status:'learning',difficultyRatings:[{date:'2026-12-08',rating:'normal',custom:true}]};
 const state={settings:{},subjects:[{id:'s',name:'Spanish'}],classTopics:[row]};
 assert.deepEqual(readClassRecords(state)[0].topics[0].difficultyRatings,[{date:'2026-12-08',rating:'normal'}]);
 assert.equal(readClassRecords({...state,classTopics:[{...row,difficultyRatings:[null]}]})[0].topics[0].difficultyRatings,null);
 assert.equal(row.difficultyRatings[0].custom,true);
});
