import test from 'node:test';
import assert from 'node:assert/strict';
import {applyPrepProjectCommand,readPrepProjects,prepProjectUrl,exportPrepProjectDeadlines} from '../preview/src/features/exam-prep/prep-projects.ts';
const now=Date.parse('2026-12-10T12:00:00Z');
const base={settings:{},subjects:[{id:'s',taxonomyId:'physics',name:'Physics'}],examPrep:{attempts:[{old:true}],projects:[],unknown:'keep'},tasks:[{id:'task'}]};
const create={kind:'create',subjectId:'s',title:'Investigation',deadline:'2027-01-20',brief:'https://example.com/brief',criteria:'Analysis\nEvaluate data\nAnalysis'};
test('projects use original taxonomy and stages, preserve existing data and edit only unfinished standard dates',()=>{
 const first=applyPrepProjectCommand(base,create,now).snapshot;const p=first.examPrep.projects[0];assert.equal(p.subject,'physics');assert.equal(p.stages.length,7);assert.equal(p.notes.length,0);
 const checked=applyPrepProjectCommand(first,{kind:'stage',id:p.id,index:0,done:true},now).snapshot;
 const next=applyPrepProjectCommand(checked,{kind:'edit',id:p.id,title:'Updated investigation',deadline:'2027-02-20',brief:'',criteria:'Analysis\nConclusion'},now).snapshot;
 const n=next.examPrep.projects[0];assert.equal(n.id,p.id);assert.deepEqual(n.stages[0],checked.examPrep.projects[0].stages[0]);assert.notEqual(n.stages[1].date,p.stages[1].date);assert.equal(n.stages.length,8);
 const noted=applyPrepProjectCommand(next,{kind:'note',id:p.id,text:'Source checked',source:'https://example.com/research'},now).snapshot;
 assert.equal(noted.examPrep.projects[0].notes[0].date,'2026-12-10');assert.equal(noted.examPrep.unknown,'keep');assert.deepEqual(noted.tasks,base.tasks);assert.deepEqual(noted.examPrep.attempts,base.examPrep.attempts);
 assert.match(exportPrepProjectDeadlines(readPrepProjects(noted).projects),/DTSTART;VALUE=DATE:20270220/);
});
test('unsafe links, missing identities, invalid dates and duplicate project rows reject writes',()=>{
 assert.equal(prepProjectUrl('javascript:alert(1)'),null);assert.equal(prepProjectUrl('https://user:pass@example.com/'),null);assert.ok(applyPrepProjectCommand(base,{...create,deadline:'2026-01-01'},now).error);
 const s=applyPrepProjectCommand(base,create,now).snapshot;const p=s.examPrep.projects[0];
 assert.ok(applyPrepProjectCommand({...s,examPrep:{...s.examPrep,projects:[p,p]}},{kind:'stage',id:p.id,index:0,done:true},now).error);
 assert.ok(applyPrepProjectCommand(s,{kind:'note',id:p.id,text:'',source:'javascript:alert(1)'},now).error);
});
