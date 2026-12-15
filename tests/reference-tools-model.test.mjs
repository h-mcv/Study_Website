import test from 'node:test';import assert from 'node:assert/strict';import {gradeRows,sortedGradeRows,gradeExplorerSubjectMatches} from '../preview/src/features/tools/grade-explorer-model.ts';import {googleResult,memoryResult,translateText} from '../preview/src/features/tools/translation-model.ts';
test('legacy estimated distributions are nonnegative and total 100',()=>{assert.equal(gradeRows.length,40);for(const r of gradeRows){assert.equal(r.distribution.length,8);assert.ok(r.distribution.every(v=>Number.isInteger(v)&&v>=0));assert.equal(r.distribution.reduce((a,b)=>a+b,0),100);}assert.equal(sortedGradeRows('Mathematics',false,'subject')[0].name,'Mathematics');});
test('translation parses both providers and never calls network for same language',async()=>{assert.equal(googleResult([[['Hola','Hello']]]),'Hola');assert.equal(memoryResult({matches:[{quality:80,translation:'a'},{quality:95,translation:'b'}]}),'b');assert.throws(()=>googleResult([]));assert.throws(()=>memoryResult({}));assert.equal(await translateText('hello','en','en',new AbortController().signal,()=>{throw Error('unexpected network');}),'hello');});
test('translation fallback and cancellation',async()=>{let calls=0;const request=async()=>{calls++;return calls===1?{ok:false}:{ok:true,json:async()=>({responseData:{translatedText:'Hola'}})};};assert.equal(await translateText('Hello','en','es',new AbortController().signal,request),'Hola');assert.equal(calls,2);const controller=new AbortController();controller.abort();calls=0;await assert.rejects(translateText('Hello','en','es',controller.signal,request));assert.equal(calls,1);});

test('grade explorer filters active subject aliases and sorts genuine cumulative brackets',()=>{
 assert.equal(gradeExplorerSubjectMatches('Applied Maths',['Applied Mathematics']),true);
 assert.equal(gradeExplorerSubjectMatches('Mathematics',['Maths']),true);
 assert.equal(gradeExplorerSubjectMatches('Mathematics',['Applied Mathematics']),false);
 assert.deepEqual(sortedGradeRows('',false,'subject',['Maths','Physics','Applied Mathematics']).map(row=>row.name),['Applied Maths','Mathematics','Physics']);
 assert.deepEqual(sortedGradeRows('',false,'subject',[]),[]);
 for(const n of [2,4,5]){
  const rows=sortedGradeRows('',false,'bracket-'+n),sum=row=>row.distribution.slice(0,n).reduce((a,b)=>a+b,0);
  assert.ok(rows.every((row,i)=>i===0||sum(rows[i-1])>=sum(row)));
 }
});
