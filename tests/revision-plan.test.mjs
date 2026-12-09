import test from 'node:test';
import assert from 'node:assert/strict';
import {applyRevisionPlan,readRevisionPlan} from '../preview/src/features/revision/revision-plan.ts';
test('daily revision plan uses original priorities, keeps completed blocks, and preserves unrelated data',()=>{
 const now=Date.parse('2026-12-09T12:00:00Z');
 let snapshot={settings:{},subjects:[{id:'m',taxonomyId:'maths',name:'Maths'}],classTopics:[{subjectId:'m',label:'Algebra'}],examPrep:{unknown:1,mistakes:[{id:'x',subject:'maths',topic:'Algebra',prompt:'Solve',answer:'2',type:'calculation',at:now,count:1,resolved:false}]}};
 const command={kind:'build',cycle:'lc',year:2027,minutes:60,carry:true};
 snapshot=applyRevisionPlan(snapshot,command,now).snapshot;
 let plan=readRevisionPlan(snapshot,'2026-12-09').current;
 assert.ok(plan.blocks.length>1);assert.ok(plan.blocks.reduce((sum,b)=>sum+b.minutes,0)<=60);assert.equal(snapshot.examPrep.unknown,1);
 const id=plan.blocks[0].id;
 snapshot=applyRevisionPlan(snapshot,{kind:'complete',id},now).snapshot;
 snapshot=applyRevisionPlan(snapshot,command,now).snapshot;
 plan=readRevisionPlan(snapshot,'2026-12-09').current;
 assert.equal(plan.blocks[0].id,id);assert.ok(plan.completed.includes(id));assert.equal(plan.blocks.filter(b=>b.id===id).length,1);
 assert.ok(applyRevisionPlan(snapshot,{...command,minutes:0},now).error);
 assert.ok(applyRevisionPlan({...snapshot,examPrep:{plans:{'2026-12-09':{blocks:[null]}}}},command,now).error);
});
