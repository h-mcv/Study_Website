import test from 'node:test';
import assert from 'node:assert/strict';
import {applyExamPrepCommand,readDailyPrepPlan,prepBlockHref} from '../preview/src/features/exam-prep/exam-prep-history.ts';
const now=Date.parse('2026-12-10T12:00:00Z');
const base={settings:{},subjects:[{id:'p',name:'Physics',taxonomyId:'physics'}],examPrep:{year:2027,attempts:[],mistakes:[],projects:[],plans:{'2026-12-09':{minutes:45,year:2027,completed:[],blocks:[{id:'physics/mechanics',kind:'Topic practice',label:'Mechanics',minutes:25}]}},unknown:'keep'}};
test('daily plan prioritises eligible unfinished work, preserves completed blocks and other dates',()=>{
 const command={kind:'build-prep-plan',year:2027,cycle:'lc',minutes:60};
 const result=applyExamPrepCommand(base,command,now);assert.ok(result.snapshot,JSON.stringify(result));
 const plan=readDailyPrepPlan(result.snapshot,now);assert.ok(plan.blocks.length>1);assert.equal(plan.blocks[0].id,'physics/mechanics');assert.equal(plan.blocks[1].kind,'Break');
 assert.ok(plan.blocks.reduce((sum,row)=>sum+row.minutes,0)<=60);assert.equal(result.snapshot.examPrep.unknown,'keep');
 const id=plan.blocks[0].id;const completed=applyExamPrepCommand(result.snapshot,{kind:'complete-prep-block',year:2027,id},now).snapshot;
 assert.ok(readDailyPrepPlan(completed,now).completed.includes(id));
 assert.ok(applyExamPrepCommand(completed,{kind:'complete-prep-block',year:2027,id},now).error);
 const rebuilt=applyExamPrepCommand(completed,command,now).snapshot;const newPlan=readDailyPrepPlan(rebuilt,now);
 assert.equal(newPlan.blocks.filter(row=>row.id===id).length,1);assert.ok(newPlan.completed.includes(id));assert.deepEqual(rebuilt.examPrep.plans['2026-12-09'],base.examPrep.plans['2026-12-09']);
 assert.ok(applyExamPrepCommand(completed,{...command,minutes:5},now).error);
 assert.ok(applyExamPrepCommand(completed,{...command,year:2028},now).error);
});
test('malformed same-day plans are retained, unknown external links never opened',()=>{
 assert.ok(applyExamPrepCommand({...base,examPrep:{...base.examPrep,plans:{'2026-12-10':{broken:true}}}},{kind:'build-prep-plan',year:2027,cycle:'lc',minutes:60},now).error);
 assert.equal(prepBlockHref({kind:'Topic practice',href:'https://example.com'}),null);
});
