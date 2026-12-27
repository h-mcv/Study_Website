import test from 'node:test';
import assert from 'node:assert/strict';
import {examGraph} from '../preview/src/features/papers/exam-graph.ts';
import {economicsTemplate,verifyEconomicsQuestions,verifyCurriculumQuotes} from '../preview/src/features/papers/exam-quality.ts';
const market={xLabel:'Quantity',yLabel:'Price (€)',bounds:[0,10,0,20],series:[{id:'D',label:'Demand',points:[[0,20],[10,0]]},{id:'S',label:'Supply',points:[[0,0],[10,20]]}],markers:[{label:'E',intersection:['D','S']},{label:'A',series:'D',x:2}]};
test('deterministic market graph computes equilibrium and all marker coordinates on curves',()=>{
 const graph=examGraph(market);
 assert.deepEqual(graph.markers,[{label:'E',point:{x:5,y:10}},{label:'A',point:{x:2,y:16},series:'D'}]);
 assert.match(graph.svg,/<circle cx="285" cy="155"/);
 assert.doesNotMatch(graph.svg,/<script|href=|NaN|Infinity/);
 assert.equal(graph.series.length,2);
});
test('equilibrium projection computes other curve values at exactly the intersection quantity',()=>{
 const graph=examGraph({...market,series:[...market.series,{id:'AC',label:'Average cost',points:[[0,5],[10,9]]}],markers:[{label:'P',intersection:['D','S'],series:'AC'}]});
 assert.deepEqual(graph.markers,[{label:'P',point:{x:5,y:7},series:'AC'}]);
});
test('invalid coordinates, duplicate IDs and ambiguous intersections never draw incorrect labels',()=>{
 assert.throws(()=>examGraph({...market,markers:[{label:'Wrong',x:2,y:9}]}),/identify a curve/);
 assert.throws(()=>examGraph({...market,markers:[{label:'Wrong',series:'D',x:99}]}),/outside/);
 assert.throws(()=>examGraph({...market,series:[market.series[0],{...market.series[0],id:'S'}]}),/not unique/);
 assert.throws(()=>examGraph({...market,series:[market.series[0],{...market.series[1],id:'D'}]}),/Duplicate/);
 assert.throws(()=>examGraph({...market,series:[{...market.series[0],points:[[0,20],[11,0]]}]}),/within the axes/);
 assert.throws(()=>examGraph({...market,series:[{...market.series[0],points:[[4,5],[2,9]]}]}),/ordered/);
});
test('piecewise linear curves intersect at their actual calculated coordinate',()=>{
 const graph=examGraph({xLabel:'Quantity',yLabel:'Cost',bounds:[0,10,0,30],series:[{id:'a',label:'A',points:[[0,0],[3,12],[10,26]]},{id:'b',label:'B',points:[[1,18],[10,0]]}],markers:[{label:'E',intersection:['a','b']}]});
 assert.deepEqual(graph.markers[0].point,{x:3.5,y:13});
});
test('economics blueprint is limited to confirmed component years, choices and counts',()=>{
 const doc={cycle:'lc',subjectName:'Economics',year:2026,level:'higher'};
 const blueprint=economicsTemplate(doc);
 assert.equal(blueprint.minutes,150);assert.equal(blueprint.total,400);
 assert.deepEqual(blueprint.sections.map(s=>[s.choose,s.marks,s.questions.length]),[[8,100,10],[4,300,6]]);
 assert.equal(economicsTemplate({...doc,year:2027}),null);
 assert.equal(economicsTemplate({...doc,subjectName:'Physics'}),null);
 assert.deepEqual(verifyEconomicsQuestions(Array.from({length:16},(_,i)=>i+1)),[]);
 assert.ok(verifyEconomicsQuestions([1,2,3]).length);
});
test('curriculum evidence must occur in the actual official text',()=>{
 const source='Students should be able to analyse the factors that influence demand for goods and services. Evaluate policy alternatives.';
 const audit=verifyCurriculumQuotes([{id:'1',quote:'analyse the factors that influence demand for goods and services'},{id:'2',quote:'derive the first order condition for a utility maximisation problem'}],source);
 assert.equal(audit.checked,2);assert.equal(audit.matched,1);assert.equal(audit.warnings.length,1);assert.match(audit.warnings[0],/Question 2/);
});
test('unticked sketches expand for overshooting endpoints without changing the data or equilibrium',()=>{
 const sketch={...market,showTicks:false,bounds:[0,10,0,10],series:[
  {id:'D',label:'Demand',points:[[0,9],[9,0]]},
  {id:'S',label:'Supply',points:[[0,3],[9,12]]}
 ]};
 const graph=examGraph(sketch);
 assert.deepEqual(graph.markers[0].point,{x:3,y:6});
 assert.match(graph.svg,/70,217.5 457,30/);
 assert.deepEqual(sketch.bounds,[0,10,0,10]);
 assert.throws(()=>examGraph({...sketch,showTicks:true}),/within the axes/);
 assert.throws(()=>examGraph({...sketch,series:[{...sketch.series[0],points:[[0,1],[0,2]]}]}),/ordered/);
});
test('paired quotation marks around evidence do not defeat exact matching',()=>{
 const text='identify a change in the quantity demanded';
 assert.equal(verifyCurriculumQuotes([{id:'1',quote:'“'+text+'”'},{id:'2',quote:'"'+text+'"'},{id:'3',quote:'"'+text+' today"'}],text).matched,2);
});
