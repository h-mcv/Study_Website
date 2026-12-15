import test from 'node:test';
import assert from 'node:assert/strict';
import {assignPaperWork} from '../preview/src/features/papers/question-work-assignment.mjs';
const regions=[{questionId:'a',page:'pdf-1',x:0,y:0,w:100,h:40},{questionId:'b',page:'pdf-1',x:0,y:40,w:100,h:60}];
const draft={pageOrder:['pdf-1','blank-1'],boxes:[
 {id:'one',page:'pdf-1',x:10,y:12,w:20,h:6,type:'text',value:'answer'},
 {id:'cross',page:'pdf-1',x:10,y:39,w:20,h:5,type:'text',value:'crosses border'},
 {id:'unknown',page:'pdf-1',x:10,y:15,w:10,type:'text',value:'unknown height'},
 {id:'extra',page:'blank-1',x:10,y:10,w:10,h:5,type:'text',value:'continued'},
 {id:'empty',page:'pdf-1',type:'text',value:' '}
],strokes:[{id:'ink',page:'pdf-1',points:[[10,50],[15,60]]}]};
test('assign only known work within reviewed regions',()=>{
 const result=assignPaperWork(regions,draft);
 assert.deepEqual(result.assigned.map(x=>[x.id,x.questionId]),[['one','a'],['ink','b']]);
 assert.deepEqual(result.unresolved.map(x=>x.id),['cross','unknown','extra']);
 assert.deepEqual(result.ignored,['empty']);
});
test('overlapping question regions need explicit review',()=>{
 const result=assignPaperWork([...regions,{questionId:'c',page:'pdf-1',x:0,y:0,w:100,h:20}],draft);
 assert.equal(result.unresolved.find(x=>x.id==='one').reason,'overlapping-regions');
});
test('invalid coordinates are rejected instead of guessed',()=>{
 assert.throws(()=>assignPaperWork([{...regions[0],x:90}],draft));
});
