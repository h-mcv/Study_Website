import test from 'node:test';
import assert from 'node:assert/strict';
import {splitExamSource,divideEvidenceBatch,outcomeExcerptGroups,decodeOutcomeExcerpts,decodeExamEvidence,rankEvidence,evidenceContext,decodeEvidenceSelection,analyseExamEvidence} from '../preview/src/features/papers/exam-source-analysis.ts';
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
 await assert.rejects(analyseExamEvidence('outcome','spec',input,'test',request,new AbortController().signal,()=>{}),/rate limit/i);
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

test('invalid model response is retried and accepted only after quote verification',async()=>{
 const signal=new AbortController().signal;
 const source='[Page 1] Learners should calculate acceleration from velocity and time.';
 let calls=0;
 const request=async(input,decode)=>{
  calls++;
  if(calls===1)return {status:'invalid-response'};
  const rows=JSON.parse(input.text.slice(input.text.indexOf('\n')+1));
  const result=decode({items:[{location:rows[0].id,quote:'calculate acceleration from velocity and time',topic:'Motion',guidance:'Calculate acceleration.',questionType:'calculation'}]});
  return result===undefined?{status:'invalid-response'}:{status:'ready',value:result};
 };
 const verified=await analyseExamEvidence('marking','spec',source,'fixture',request,signal,()=>{});
 assert.equal(calls,2);assert.equal(verified.length,1);assert.equal(verified[0].topic,'Motion');
});
test('persistent invalid response triggers smaller verified batches, not skipped content',async()=>{
 const source='[Page 1] Calculate acceleration.\n[Page 2] Explain energy conservation.';
 let calls=0;
 const request=async(input,decode)=>{
  calls++;
  const rows=JSON.parse(input.text.slice(input.text.indexOf('\n')+1));
  if(rows.length>1)return {status:'invalid-response'};
  const row=rows[0],quote=row.text.includes('acceleration')?'Calculate acceleration':'Explain energy conservation';
  const value=decode({items:[{location:row.id,quote,topic:quote,guidance:quote,questionType:'skill'}]});
  return value===undefined?{status:'invalid-response'}:{status:'ready',value};
 };
 const verified=await analyseExamEvidence('marking','spec',source,'fixture',request,new AbortController().signal,()=>{});
 assert.equal(calls,4);assert.equal(verified.length,2);
});
test('split fragments retain all source characters and overlapping boundary',()=>{
 const text=Array.from({length:300},(_,i)=>'word'+i).join(' ');
 const groups=divideEvidenceBatch([{id:'1:0',text}]);
 assert.equal(groups.length,2);
 assert.ok(text.startsWith(groups[0][0].text));assert.ok(text.endsWith(groups[1][0].text));
 assert.ok(groups[0][0].text.length+groups[1][0].text.length>text.length);
});
test('PDF typography differences are normalized without accepting invented learning outcomes',()=>{
 const rows=[{id:'1:0',text:'Learners’ under-\nstanding of co\u00adordinates.'}];
 const row={location:'1:0',quote:"Learners' understanding of coordinates",topic:'Coordinates',guidance:'Assess coordinates',questionType:'skill'};
 assert.ok(decodeExamEvidence({items:[row]},'outcome','spec',rows));
 assert.equal(decodeExamEvidence({items:[{...row,quote:"Learners' understanding of calculus"}]},'outcome','spec',rows),undefined);
});

test('syllabus recovery uses numbered excerpts and never relies on model-transcribed quotes',async()=>{
 const source='[Page 3] Calculate acceleration.\n[Page 4] Explain energy conservation.';
 let calls=0;
 const request=async(input,decode)=>{
  calls++;
  if(calls===1)return {status:'invalid-response'};
  const rows=JSON.parse(input.text.slice(input.text.indexOf('\n')+1));
  assert.ok(rows.every(r=>r.id.includes('@')));
  const value=decode({items:rows.map(r=>({location:r.id,relevant:true,topic:'Physics',questionType:'skill',quote:'invented quote'}))});
  return value===undefined?{status:'invalid-response'}:{status:'ready',value};
 };
 const verified=await analyseExamEvidence('outcome','spec',source,'fixture',request,new AbortController().signal,()=>{});
 assert.equal(calls,2);assert.equal(verified.length,2);
 assert.ok(verified.some(e=>e.quote.includes('Calculate acceleration')));
 assert.ok(verified.every(e=>!e.quote.includes('invented')));
});
test('excerpt recovery requires every supplied ID exactly once',()=>{
 const rows=outcomeExcerptGroups([{id:'1:0',text:'Learning outcomes '+('calculate the rate of change. ').repeat(80)}]).flat();
 assert.ok(rows.length>1);assert.ok(rows.every(r=>r.text.length<=720));
 const items=rows.map(r=>({location:r.id,relevant:false}));
 assert.deepEqual(decodeOutcomeExcerpts({items},'spec',rows),[]);
 assert.equal(decodeOutcomeExcerpts({items:items.slice(1)},'spec',rows),undefined);
 assert.equal(decodeOutcomeExcerpts({items:[items[0],...items.slice(0,-1)]},'spec',rows),undefined);
});
