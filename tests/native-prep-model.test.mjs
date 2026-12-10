import test from 'node:test';
import assert from 'node:assert/strict';
import * as old from '../study-prep/model.js';
import * as native from '../preview/src/features/exam-prep/prep-model.ts';
import {drawPlot as oldPlot} from '../study-prep/plots.js';
import {drawPlot} from '../preview/src/features/tools/graph-canvas.ts';
test('typed readiness and revision planning preserve legacy weighting, priorities and stages',()=>{
 const now=Date.parse('2026-12-10T12:00Z'),attempts=[{subject:'maths',topic:'Differentiation',year:2027,source:'paper',score:.8,at:now-86400000},{subject:'maths',topic:'Differentiation',year:2027,source:'flashcard',score:1,at:now},{subject:'maths',topic:'Differentiation',year:2026,source:'paper',score:.1,at:now}];
 assert.deepEqual(native.mastery(attempts,'maths','differentiation',2027,now),old.mastery(attempts,'maths','differentiation',2027,now));
 const rows=[{id:'one',kind:'Coursework',days:1,minutes:25},{id:'two',kind:'Topic practice',score:20,target:90,days:20,due:3,minutes:15,carry:true},{id:'three',kind:'Topic practice',minutes:30}];
 assert.deepEqual(native.makeStudyPlan(rows,40,['three']),old.makeStudyPlan(rows,40,['three']));
 assert.deepEqual(native.projectStages('2027-04-09','2026-12-10'),old.projectStages('2027-04-09','2026-12-10'));
});
test('native plot preserves canvas geometry, discontinuities and styles',()=>{
 const recording=()=>{const calls=[];const ctx=new Proxy({}, {get(target,key){return (...args)=>calls.push([key,...args.map(a=>key==='fillText'&&args.indexOf(a)===0?String(a):a)]);},set(target,key,value){calls.push([key,value]);return true;}});return {calls,canvas:{width:760,height:420,getContext:()=>ctx}};};
 const a=recording(),b=recording(),options={xmin:-5,xmax:5,ymin:-10,ymax:20,series:[x=>1/x,x=>x*x],segments:[[0,0,2,2,'#aaa',true]]};
 oldPlot(a.canvas,options);drawPlot(b.canvas,options);assert.deepEqual(a.calls,b.calls);
});
