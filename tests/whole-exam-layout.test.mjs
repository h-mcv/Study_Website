import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeWholeExam,drawLayoutPage,inspectWholeExamLayout} from '../preview/src/features/papers/whole-exam-layout.ts';
import {decodeWholeReview,generateWholeExam} from '../preview/src/features/papers/whole-exam-generator.ts';
import {renderWholeExamPair} from '../preview/src/features/papers/whole-exam-pdf.ts';
const text={type:'text',x:40,y:40,width:500,height:45,size:12,text:'Question 1: calculate x.',font:'serif'};
const page={width:595.28,height:841.89,blocks:[text,{type:'line',x:40,y:100,x2:540,y2:100,weight:0.5},{type:'rect',x:40,y:120,width:500,height:200,weight:0.5}]};
const fixture={minutes:120,total:20,questions:[{id:'1',marks:20,parts:[{id:'a',marks:20}]}],sections:[{choose:1,ids:['1']}],paper:[page],scheme:[{...page,blocks:[{...text,text:'Worked answer: x = 4.'}]}]};
test('whole exam validates independently designed page layouts and totals',()=>{
 assert.ok(decodeWholeExam(fixture));
 assert.equal(decodeWholeExam({...fixture,total:21}),undefined);
 assert.equal(decodeWholeExam({...fixture,sections:[{choose:1,ids:['missing']}]}),undefined);
 assert.equal(decodeWholeExam({...fixture,paper:[{...page,blocks:[{...text,x:590}]}]}),undefined);
 assert.equal(decodeWholeExam({...fixture,paper:[{...page,blocks:[{...text,type:'script'}]}]}),undefined);
 assert.equal(decodeWholeExam({...fixture,questions:[{id:'1',marks:20,parts:[{id:'a',marks:19}]}]}),undefined);
});
test('review does not pass contradictory or malformed results',()=>{
 assert.deepEqual(decodeWholeReview({pass:true,issues:[]}),{pass:true,issues:[]});
 assert.equal(decodeWholeReview({pass:true,issues:['wrong answer']}),undefined);
 assert.equal(decodeWholeReview({pass:false,issues:[]}),undefined);
});
const context=()=>({save(){},restore(){},fillRect(){},fillText(){},measureText:t=>({width:t.length*6}),beginPath(){},moveTo(){},lineTo(){},rect(){},ellipse(){},fill(){},stroke(){},setTransform(){}});
test('reject text overflow rather than clipping',()=>{
 assert.throws(()=>drawLayoutPage(context(),{...page,blocks:[{...text,height:3}]}),/does not fit/);
});
test('two independently composed vector PDF files preserve text, answer lines and correct binary xref offsets',async()=>{
 const saved=globalThis.document;
 globalThis.document={createElement:()=>({width:0,height:0,getContext:context,toBlob:cb=>cb(new Blob([Uint8Array.from([255,216,255,217])],{type:'image/jpeg'}))})};
 try{
  const result=await renderWholeExamPair(decodeWholeExam(fixture),new AbortController().signal);
  for(const [index,blob] of [result.paperPdf,result.schemePdf].entries()){
   const pdf=Buffer.from(await blob.arrayBuffer()).toString('latin1');
   assert.ok(pdf.startsWith('%PDF-1.4'));
   assert.ok(pdf.includes(Buffer.from(index===0?'Question 1: calculate x.':'Worked answer: x = 4.').toString('hex')));
   assert.equal(pdf.includes('0.500 w'),index===0);
   assert.ok(pdf.includes('/BaseFont /Times-Roman'));
   const xref=Number(/startxref\n(\d+)/.exec(pdf)[1]);
   assert.equal(pdf.slice(xref,xref+4),'xref');
   const entries=pdf.slice(xref).split('\n').slice(3).filter(line=>/^\d{10} 00000 n/.test(line));
   entries.forEach((entry,i)=>assert.ok(pdf.slice(Number(entry.slice(0,10))).startsWith((i+1)+' 0 obj')));
  }
 }finally{if(saved===undefined)delete globalThis.document;else globalThis.document=saved;}
});

test('layout preflight detects overflow, collisions and cover heading conflicts',()=>{
 const measure=(_block,t)=>t.length*6;
 assert.deepEqual(inspectWholeExamLayout(fixture,measure),[]);
 const bad={...fixture,paper:[{...page,blocks:[{...text,y:4},{...text,x:40,y:40},{...text,x:42,y:43},{...text,y:300,height:2}]}]};
 const issues=inspectWholeExamLayout(bad,measure);
 assert.ok(issues.some(i=>i.includes('reserved AI cover')));
 assert.ok(issues.some(i=>i.includes('overlaps')));
 assert.ok(issues.some(i=>i.includes('does not fit')));
});
test('whole exam pipeline repairs a malformed or overflowing draft, reviews it, then renders both PDFs',async t=>{
 const doc=(year,kind)=>({id:'jc/science/'+year+'/'+kind+'.pdf',cycle:'jc',subjectId:'science',subjectName:'Science',year,label:'Common Level Written'+(kind==='scheme'?' Marking Scheme':''),language:'English',kind,level:'common',bytes:100});
 const paper=doc(2026,'paper'),docs=[paper,doc(2026,'scheme'),doc(2025,'paper'),doc(2025,'scheme')];
 const pdf=new TextEncoder().encode('%PDF-1.4\nreference fixture');
 t.mock.method(globalThis,'fetch',async()=>new Response(pdf));
 const saved=globalThis.document;globalThis.document={createElement:()=>({width:0,height:0,getContext:context,toBlob:cb=>cb(new Blob([Uint8Array.from([255,216,255,217])],{type:'image/jpeg'}))})};
 const stages=[];
 try{
  const result=await generateWholeExam({paper,docs,signal:new AbortController().signal,loadCurriculum:async()=>pdf,progress:()=>{},call:async body=>{
   stages.push(body.stage);
   assert.equal(body.sources.length,5);
   assert.ok(body.sources.every(s=>s.data.startsWith('JVBERi0')));
   if(body.stage==='generate')return {...fixture,paper:[{...page,blocks:[{...text,height:3}]}]};
   if(body.stage==='repair'){assert.match(body.issues,/does not fit/);return fixture;}
   assert.deepEqual(JSON.parse(body.draft),decodeWholeExam(fixture));return {pass:true,issues:[]};
  }});
  assert.deepEqual(stages,['generate','repair','review']);
  const pair=await renderWholeExamPair(result,new AbortController().signal);
  assert.ok(pair.paperPdf.size>0&&pair.schemePdf.size>0);
 }finally{if(saved===undefined)delete globalThis.document;else globalThis.document=saved;}
});
