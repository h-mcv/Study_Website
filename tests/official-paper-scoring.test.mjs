import test from 'node:test';
import assert from 'node:assert/strict';
import {scoreExamPaper} from '../preview/src/features/papers/official-paper-scoring.mjs';
const q=(id,max)=>({id,type:'question',questionId:id,max});
const rule={id:'paper',type:'all',children:[
 {id:'short',type:'best',count:8,children:Array.from({length:10},(_,i)=>q('s'+i,12.5))},
 {id:'long',type:'best',count:3,children:Array.from({length:4},(_,i)=>q('l'+i,75))}
]};
const scores=Object.fromEntries([...Array.from({length:10},(_,i)=>['s'+i,i]),...Array.from({length:4},(_,i)=>['l'+i,40+i])]);
test('best 8 and best 3 apply independently; maxima stay fixed',()=>{
 const result=scoreExamPaper(rule,scores,325);
 assert.equal(result.earned,44+42+43+41);
 assert.equal(result.max,325);
 assert.deepEqual(result.excluded,['s0','s1','l0']);
});
test('an unfinished or unreadable response is pending rather than zero',()=>{
 assert.equal(scoreExamPaper(rule,{...scores,s0:null},325).earned,null);
 assert.equal(scoreExamPaper(rule,{...scores,s0:0},325).earned,170);
});
test('reject out of range marks, incorrect maximum and unknown question',()=>{
 assert.throws(()=>scoreExamPaper(rule,{...scores,s0:13},325));
 assert.throws(()=>scoreExamPaper(rule,scores,324));
 assert.throws(()=>scoreExamPaper(rule,{...scores,other:0},325));
});
test('reject double counting and unsupported choice scales',()=>{
 assert.throws(()=>scoreExamPaper({id:'all',type:'all',children:[q('x',10),q('x',10)]},{x:5},20));
 assert.throws(()=>scoreExamPaper({id:'best',type:'best',count:1,children:[q('a',10),q('b',20)]},{a:5,b:10},20));
});
