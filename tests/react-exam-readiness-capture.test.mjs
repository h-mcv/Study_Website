import test from 'node:test';
import assert from 'node:assert/strict';
import {applyExamPrepCommand,readExamPrepHistory,recordPrepEvidence} from '../preview/src/features/exam-prep/exam-prep-history.ts';
import {applyStoredStudyCommand} from '../preview/src/features/flashcards/stored-study-commands.ts';
const now=Date.now();
const base={settings:{},subjects:[{id:'p',taxonomyId:'physics',name:'Physics'}],classTopics:[{subjectId:'p',label:'Vectors'}],examPrep:{year:2027,attempts:[],mistakes:[],targets:{'2026:physics':90},unknown:'keep'}};
test('readiness includes unpractised original and class topics, cohort targets and weighted evidence',()=>{
 const next=applyExamPrepCommand(base,{kind:'diagnostic',subjectId:'p',topic:'Mechanics',year:2027,percent:90,target:85},now).snapshot;
 assert.equal(next.examPrep.targets['2027:physics'],85);assert.equal(next.examPrep.targets['2026:physics'],90);assert.equal(next.examPrep.unknown,'keep');
 const row=readExamPrepHistory(next,2027).readiness.find(x=>x.subject==='physics');
 assert.equal(row.total,7);assert.equal(row.practised,1);assert.equal(row.secure,0);assert.equal(row.average,90);assert.notEqual(row.nextTopic,'Mechanics');
 assert.ok(applyExamPrepCommand(base,{kind:'diagnostic',subjectId:'p',topic:'Mechanics',year:2027,percent:90,target:101},now).error);
});
test('a passing partial review is evidence without a mistake, while failure creates the original mistake record',()=>{
 const e={subject:'physics',topic:'Mechanics',year:2027,score:.9,source:'flashcard',prompt:'Define momentum',answer:'Mass times velocity',type:'recall'};
 const pass=recordPrepEvidence(base,{...e,mistake:false},now).snapshot;
 assert.equal(pass.examPrep.attempts.length,1);assert.equal(pass.examPrep.mistakes.length,0);
 const fail=recordPrepEvidence(pass,{...e,score:.5,mistake:true},now+1).snapshot;
 assert.equal(fail.examPrep.mistakes.length,1);assert.equal(fail.examPrep.attempts.length,2);
});
test('saved review records evidence atomically, never during checkpoints or repeated grading',()=>{
 const initial={...base,flashcardDecks:[{id:'d',subjectId:'p',topic:'Mechanics',isPrivate:true,cards:[{id:'c',front:'Define velocity',back:'Rate of change of displacement'}]}]};
 const sessionId=crypto.randomUUID();
 const start=applyStoredStudyCommand(initial,{kind:'start',sessionId,deckId:'d',cardIds:['c']});
 assert.ok(start.snapshot,JSON.stringify(start));const active=start.snapshot;
 const questionId=active.flashcardLearning.savedSessions[0].queueIds[0];
 const checkpoint=applyStoredStudyCommand(active,{kind:'checkpoint',sessionId,questionId,answer:{kind:'text',value:'Speed'}});
 assert.equal(checkpoint.snapshot.examPrep.attempts.length,0);
 const grade={kind:'grade',sessionId,questionId,answer:{kind:'text',value:'Speed',selfScore:.5}};
 const saved=applyStoredStudyCommand(checkpoint.snapshot,grade);assert.ok(saved.snapshot,JSON.stringify(saved));
 assert.equal(saved.snapshot.examPrep.attempts.length,1);assert.equal(saved.snapshot.examPrep.attempts[0].subject,'physics');assert.equal(saved.snapshot.examPrep.attempts[0].source,'flashcard');assert.equal(saved.snapshot.examPrep.mistakes[0].prompt,'Define velocity');
 assert.ok(applyStoredStudyCommand(saved.snapshot,grade).error);
 const damaged={...checkpoint.snapshot,examPrep:{attempts:{broken:true}}};const safe=applyStoredStudyCommand(damaged,grade);
 assert.ok(safe.snapshot);assert.deepEqual(safe.snapshot.examPrep,damaged.examPrep);
});
