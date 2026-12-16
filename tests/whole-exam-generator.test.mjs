import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeWholeExam,renderWholeExamPdf} from '../preview/src/features/papers/whole-exam-layout.ts';
import {decodeDocumentAudit,generateWholeExam} from '../preview/src/features/papers/whole-exam-generator.ts';
const text=(value,x=40,y=80)=>({kind:'text',x,y,w:500,h:50,size:12,text:value,font:'serif',bold:false,italic:false,align:'left'});
const page=(questions,blocks)=>({questions,blocks});
const fixture={plan:{minutes:120,total:10,instructions:'Answer every question.',sections:[{title:'Section A',instructions:'Answer question 1.',choose:1,questions:[{id:'1',marks:10,style:'Calculation'}]}]},
 paper:[page([],[text('Leaving Certificate Mathematics')]),page(['1'],[text('Question 1: Calculate x.'),{kind:'rect',x:40,y:150,w:100,h:60},{kind:'ellipse',x:180,y:150,w:80,h:60},{kind:'path',points:[[40,250],[80,220],[120,240]]},{kind:'rules',x:40,y:300,w:500,count:5,step:20}])],
 scheme:[page([],[text('Mathematics marking scheme')]),page(['1'],[text('Question 1: x = 42.'),text('Full credit: 10 marks',40,160)])]};
const withCanvas=async(fn)=>{
 const old=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>({font:'',measureText:s=>({width:s.length*6})})})};
 try{return await fn();}finally{if(old===undefined)delete globalThis.document;else globalThis.document=old;}
};
test('complete positioned documents require all plan questions in both PDFs and bounded geometry',()=>{
 assert.ok(decodeWholeExam(fixture));
 assert.equal(decodeWholeExam({...fixture,scheme:[fixture.scheme[0],{...fixture.scheme[1],questions:[]}]}),undefined);
 assert.equal(decodeWholeExam({...fixture,paper:[fixture.paper[0],page(['1'],[text('Question',900)])]}),undefined);
 assert.equal(decodeWholeExam({...fixture,plan:{...fixture.plan,total:99}}),undefined);
 assert.equal(decodeWholeExam({...fixture,paper:[fixture.paper[0],page(['1'],[{kind:'script',text:'alert(1)'}])]}),undefined);
 assert.equal(decodeWholeExam({...fixture,paper:[fixture.paper[0],page(['1'],[text('Question'),{kind:'path',points:[[40,80],[900,90]]}])]}),undefined);
});
test('vector PDF layout preserves independently positioned content, diagrams and answer rules',()=>withCanvas(async()=>{
 const validated=decodeWholeExam(fixture);
 for(const scheme of [false,true]){
  const pdf=await renderWholeExamPdf(scheme?validated.scheme:validated.paper,scheme).text();
  assert.ok(pdf.startsWith('%PDF-1.4'));
  assert.ok(pdf.includes('/Type /Pages /Count 2'));
  assert.ok(pdf.includes('/Times-Roman'));
  assert.ok(pdf.includes(Buffer.from(scheme?'AI MARKING SCHEME - PRACTICE ONLY':'AI PAPER - PRACTICE ONLY').toString('hex')));
  assert.equal(pdf.includes(Buffer.from('Question 1: x = 42.').toString('hex')),scheme);
  if(!scheme){assert.ok(pdf.includes(' re S'));assert.ok(pdf.includes(' c '));assert.ok(pdf.includes(' l S'));}
  const xref=Number(/startxref\n(\d+)/.exec(pdf)[1]);
  assert.equal(pdf.slice(xref,xref+4),'xref');
  pdf.slice(xref).split('\n').slice(3).filter(line=>/^\d{10} 00000 n/.test(line)).forEach((entry,i)=>assert.ok(pdf.slice(Number(entry.slice(0,10))).startsWith((i+1)+' 0 obj')));
 }
 const bad=decodeWholeExam({...fixture,paper:[fixture.paper[0],page(['1'],[{...text('This will overflow'),h:2}])]});
 assert.throws(()=>renderWholeExamPdf(bad.paper,false),/overflows/);
}));
test('full PDF generator makes one generation and one audit request for a successful exam',()=>withCanvas(async()=>{
 const originalFetch=globalThis.fetch;
 globalThis.fetch=async()=>new Response('%PDF-1.4\nreference PDF fixture',{headers:{'Content-Type':'application/pdf'}});
 try{
  const make=(year,kind)=>({id:'lc/maths/'+year+'/'+kind+'.pdf',cycle:'lc',subjectId:'maths',subjectName:'Mathematics',year,label:'Higher Level Paper 1'+(kind==='scheme'?' Marking Scheme':''),language:'English',kind,level:'higher',bytes:100});
  const docs=[make(2026,'paper'),make(2026,'scheme'),make(2025,'paper'),make(2025,'scheme')],calls=[];
  const result=await generateWholeExam({paper:docs[0],docs,signal:new AbortController().signal,progress:()=>{},loadCurriculum:async()=>new TextEncoder().encode('%PDF-1.4\nsyllabus'),call:async(body)=>{
   calls.push(body.phase);
   assert.equal(body.files.filter(f=>f.role==='reference-paper').length,2);
   assert.equal(body.files.filter(f=>f.role==='reference-scheme').length,2);
   assert.equal(body.files.filter(f=>f.role==='specification').length,1);
   assert.ok(body.files.every(f=>Buffer.from(f.data,'base64').toString().startsWith('%PDF-')));
   if(body.phase==='generate')return fixture;
   assert.equal(body.files.filter(f=>f.role.startsWith('draft-')).length,2);
   return {pass:true,issues:[]};
  }});
  assert.deepEqual(calls,['generate','audit']);assert.equal(result.paperPdf.type,'application/pdf');assert.equal(result.schemePdf.type,'application/pdf');
 }finally{globalThis.fetch=originalFetch;}
}));
test('audit must return an explicit pass without issues',()=>{
 assert.deepEqual(decodeDocumentAudit({pass:true,issues:[]}),{pass:true,issues:[]});
 assert.equal(decodeDocumentAudit({pass:true,issues:['wrong answer']}),undefined);
 assert.equal(decodeDocumentAudit({pass:false,issues:[]}),undefined);
 assert.ok(decodeDocumentAudit({pass:false,issues:['Q1 solution incorrect']}));
});
