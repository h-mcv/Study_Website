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
