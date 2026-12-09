import assert from 'node:assert/strict';
import {test} from 'node:test';
import {compileGraph,inspectGraph,transformGraphBounds,validateGraphBounds} from '../preview/src/features/tools/graph-preview.ts';
import {continuousProbability,discreteProbability,probabilityBins} from '../preview/src/features/tools/probability-preview.ts';

test('graph comparison reuses safe parser and applies separate domains',()=>{
 const functions=compileGraph([{label:'x^2',lower:'',upper:''},{label:'2x',lower:'0',upper:'2'},{label:'1/x',lower:'',upper:''}]);
 assert.deepEqual(inspectGraph(functions,0),[0,0,null]);
 assert.deepEqual(inspectGraph(functions,-1),[1,null,-1]);
 assert.deepEqual(inspectGraph(functions,2),[4,4,.5]);
 assert.deepEqual(inspectGraph(functions,3),[9,null,1/3]);
 assert.throws(()=>compileGraph([{label:'alert(1)',lower:'',upper:''}]));
 assert.throws(()=>compileGraph([{label:'x',lower:'2',upper:'1'}]));
 assert.throws(()=>compileGraph([{label:'2 3x',lower:'',upper:''}]));
});
test('graph pan and zoom preserve valid axes',()=>{
 const b={xmin:-5,xmax:5,ymin:-10,ymax:20};
 assert.deepEqual(transformGraphBounds(b,'zoom-in'),{xmin:-2.5,xmax:2.5,ymin:-2.5,ymax:12.5});
 const plotted={...b,functions:compileGraph([{label:'x',lower:'',upper:''}])};
 assert.deepEqual(transformGraphBounds(plotted,'zoom-in'),{xmin:-2.5,xmax:2.5,ymin:-2.5,ymax:12.5});
 assert.deepEqual(validateGraphBounds(plotted),b);
 assert.deepEqual(transformGraphBounds(transformGraphBounds(b,'zoom-in'),'zoom-out'),b);
 assert.deepEqual(transformGraphBounds(b,'right'),{xmin:-2.5,xmax:7.5,ymin:-10,ymax:20});
 assert.throws(()=>validateGraphBounds({...b,xmin:5}));
 assert.throws(()=>validateGraphBounds({...b,xmin:Infinity}));
});
test('binomial range and grouped chart conserve probability',()=>{
 const r=discreteProbability({kind:'binomial',n:10,parameter:.3,k:3,lower:1});
 assert.ok(Math.abs(r.exact-.266827932)<1e-8);
 assert.ok(Math.abs(r.range-(r.cumulative-r.probabilities[0]))<1e-12);
 const big=discreteProbability({kind:'binomial',n:1000,parameter:.5,k:501,lower:499});
 const chart=probabilityBins(big.probabilities,499,501);
 assert.equal(chart.grouped,true);
 assert.ok(chart.bins.length<=35);
 assert.ok(Math.abs(chart.bins.reduce((s,b)=>s+b.values.reduce((t,v)=>t+v.value,0),0)-1)<1e-12);
 assert.ok(Math.abs(chart.bins.reduce((s,b)=>s+b.values[0].value,0)-big.range)<1e-12);
 assert.throws(()=>discreteProbability({kind:'binomial',n:5,parameter:NaN,k:0,lower:null}));
 assert.equal(discreteProbability({kind:'poisson',n:0,parameter:0,k:0,lower:null}).exact,1);
});
test('normal probabilities include tails outside chart and narrow intervals',()=>{
 assert.ok(Math.abs(continuousProbability(0,1,-1,1).probability-.68268949)<1e-6);
 assert.equal(continuousProbability(0,1,-Infinity,Infinity).probability,1);
 assert.equal(continuousProbability(0,1,1,1).probability,0);
 assert.ok(continuousProbability(0,1,5,Infinity).probability>0);
 assert.ok(continuousProbability(100,15,99,101).highlighted.some(p=>p.y!==null));
 assert.throws(()=>continuousProbability(0,0,-1,1));
});
