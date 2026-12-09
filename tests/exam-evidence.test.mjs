import test from 'node:test';
import assert from 'node:assert/strict';
import {applyEvidenceCommand,readEvidence} from '../preview/src/features/revision/exam-evidence.ts';
test('diagnostic and mistake records preserve existing exam preparation and legacy mastery',()=>{
 let snapshot={settings:{},subjects:[{id:'m',taxonomyId:'maths',name:'Mathematics'}],classTopics:[{subjectId:'m',label:'Algebra'}],examPrep:{projects:[{id:'keep'}],unknown:42}};
 snapshot=applyEvidenceCommand(snapshot,{kind:'diagnostic',year:2027,subject:'maths',topic:'Algebra',score:80,target:90}).snapshot;
 assert.equal(readEvidence(snapshot,2027).syllabus[0].evidence.find(row=>row.topic==='Algebra').score,80);
 assert.equal(snapshot.examPrep.unknown,42);assert.equal(snapshot.examPrep.projects[0].id,'keep');
 snapshot=applyEvidenceCommand(snapshot,{kind:'mistake',year:2027,subject:'maths',topic:'Algebra',prompt:'Solve x',answer:'x=2',type:'calculation'}).snapshot;
 const mistake=readEvidence(snapshot,2027).mistakes[0];assert.equal(mistake.count,1);
 snapshot=applyEvidenceCommand(snapshot,{kind:'resolve',id:mistake.id,resolved:true}).snapshot;
 assert.equal(readEvidence(snapshot,2027).mistakes[0].resolved,true);
 assert.equal(snapshot.examPrep.attempts.length,2);
 assert.ok(applyEvidenceCommand({...snapshot,examPrep:{attempts:[null]}},{kind:'diagnostic',year:2027,subject:'maths',topic:'Algebra',score:80}).error);
});

test('mistake flashcard conversion creates a private compatible deck and is idempotent',()=>{
 const snapshot={settings:{},subjects:[{id:'m',taxonomyId:'maths',name:'Mathematics'}],flashcardDecks:[],examPrep:{mistakes:[{id:'mistake',subject:'maths',topic:'Algebra',prompt:'Solve x',answer:'x=2',type:'calculation',at:10,count:1,resolved:false}]}};
 const first=applyEvidenceCommand(snapshot,{kind:'flashcard',id:'mistake'}).snapshot;
 assert.equal(first.flashcardDecks[0].isPrivate,true);assert.equal(first.flashcardDecks[0].examPrepMistakes,true);
 const id=first.flashcardDecks[0].cards[0].id;
 const second=applyEvidenceCommand(first,{kind:'flashcard',id:'mistake'}).snapshot;
 assert.equal(second.flashcardDecks.length,1);assert.equal(second.flashcardDecks[0].cards.length,1);assert.equal(second.flashcardDecks[0].cards[0].id,id);
 assert.deepEqual(second.examPrep,snapshot.examPrep);
 assert.ok(applyEvidenceCommand({...first,flashcardDeckTombstones:{[first.flashcardDecks[0].id]:true}},{kind:'flashcard',id:'mistake'}).error);
});
