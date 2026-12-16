import test from 'node:test';
import assert from 'node:assert/strict';
import {splitExamSource,decodeExamEvidence,rankEvidence,evidenceContext,decodeEvidenceSelection,analyseExamEvidence} from '../preview/src/features/papers/exam-source-analysis.ts';
import {decodeExamQuestion} from '../preview/src/features/papers/exam-generator.ts';

test('every page and long-page fragment is covered without sampling',()=>{
 const pages=Array.from({length:12},(_,i)=>'\n[Page '+(i+1)+']\n'+('word '+i+' ').repeat(1700)+'END'+i);
 const batches=splitExamSource(pages.join(''));
 const rows=batches.flat();
 for(let i=0;i<12;i++){
  assert.ok(rows.some(row=>row.text.includes('[Page '+(i+1)+']')));
  assert.ok(rows.some(row=>row.text.includes('END'+i)));
 }
 assert.ok(batches.every(batch=>JSON.stringify(batch).length<16000));
});
test('extracts exact official statements, rejects invented quotes and page locations',()=>{
 const chunks=[{id:'4:0',text:'Learners should be able to calculate the rate of change.'}];
 const row={location:'4:0',quote:'calculate the rate of change',topic:'Rates',guidance:'Calculate a rate from data',questionType:'calculation'};
 assert.equal(decodeExamEvidence({items:[row]},'outcome','spec',chunks)?.length,1);
 assert.equal(decodeExamEvidence({items:[{...row,quote:'calculate a second derivative'}]},'outcome','spec',chunks),undefined);
 assert.equal(decodeExamEvidence({items:[{...row,location:'5:0'}]},'outcome','spec',chunks),undefined);
});
test('source analysis fails rather than silently dropping a failed batch',async()=>{
 const input=Array.from({length:5},(_,i)=>'\n[Page '+(i+1)+']\n'+('course outcome statement ').repeat(600)).join('');
 let calls=0;
 const request=async()=>{calls++;return {status:calls===1?'ready':'rate-limited',value:[]};};
 await assert.rejects(analyseExamEvidence('outcome','spec',input,'test',request,new AbortController().signal,()=>{}),/could not verify/i);
 assert.equal(calls,2);
});
test('retrieval and evidence IDs constrain question scope',()=>{
 const a={id:'a',kind:'outcome',source:'spec',location:'1:0',quote:'calculate acceleration',topic:'Acceleration',guidance:'Motion calculation',questionType:'calculation'};
 const b={...a,id:'b',topic:'Poetry',quote:'analyse imagery',guidance:'Literary analysis',questionType:'essay'};
 assert.equal(rankEvidence([b,a],'acceleration motion')[0].id,'a');
 assert.ok(evidenceContext([a,b],2000).includes('"id":"a"'));
 assert.deepEqual(decodeEvidenceSelection({ids:['a']},[a,b],1,2),['a']);
 assert.equal(decodeEvidenceSelection({ids:['fake']},[a,b],1,2),undefined);
 assert.equal(decodeEvidenceSelection({ids:['a','a']},[a,b],1,2),undefined);
});
test('mutually exclusive partial-credit scales are not additive',()=>{
 const slot={id:'1',marks:10,style:'Calculation'};
 const criterion={marks:10,description:'Full solution',bands:[{marks:10,description:'Correct result'},{marks:7,description:'Correct method'},{marks:3,description:'Relevant progress'},{marks:0,description:'No credit'}]};
 const part={label:'a',prompt:'Calculate the value.',marks:10,answer:'Worked calculation',criteria:[criterion],markingNotes:'Allow equivalent methods.'};
 const question={id:'1',topic:'Motion',outcome:'Calculate speed',stimulus:'',parts:[part]};
 assert.deepEqual(decodeExamQuestion(question,slot)?.parts[0].criteria[0].bands.map(b=>b.marks),[10,7,3,0]);
 assert.equal(decodeExamQuestion({...question,parts:[{...part,criteria:[{...criterion,bands:[{marks:10,description:'Full'},{marks:7,description:'Partial'}]}]}]},slot),undefined);
 assert.equal(decodeExamQuestion({...question,parts:[{...part,criteria:[{...criterion,bands:[{marks:11,description:'Excess'},{marks:0,description:'None'}]}]}]},slot),undefined);
 assert.equal(decodeExamQuestion({...question,parts:[{...part,criteria:[criterion,criterion]}]},slot),undefined);
});
