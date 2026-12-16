import test from 'node:test';
import assert from 'node:assert/strict';
import {readSemanticExam,composeSemanticExam,semanticTemplate,templateMatches,assessedMaximum} from '../preview/src/features/papers/semantic-exam.ts';
import {readWholeExam,inspectWholeExamLayout} from '../preview/src/features/papers/whole-exam-layout.ts';
import {applySemanticRepair,generateSemanticWholeExam} from '../preview/src/features/papers/semantic-exam-generator.ts';
const part=(id,marks=6,choice)=>({id,marks,prompt:'Explain the effect of this change.',answer:'The relevant effect follows from the change in incentives.',criteria:[{marks,description:'Valid explanation with correct economic reasoning.',bands:[{marks,description:'Complete'},{marks:0,description:'No valid response'}]}],notes:'Accept other correct explanations.',space:3,...(choice?{choice}:{})});
const fixture={minutes:150,total:12,title:'Economics – Higher Level',instructions:'Complete the required questions.',markingInstructions:'Mark each assessed part once.',style:{font:'sans',size:12,margin:45,answerStyle:'lines',sectionBreak:true,questionBreak:true,paperMarks:'section-only',instructionsPage:true},sections:[{heading:'Section A',instructions:'Answer question 1.',choose:1,questions:[{id:'1',heading:'Question 1',stimulus:'A hypothetical market.',figure:{kind:'table',rows:[['Period','Demand'],['1','10'],['2','20']]},parts:[part('(a)'),part('(b)',6,'choice1'),part('(c)',6,'choice1')]}]}]};
const measure=(b,t)=>t.length*b.size*.45;
test('shared ledger counts internal alternatives once and rejects inconsistent marking criteria',()=>{
 const decoded=readSemanticExam(fixture);assert.deepEqual(decoded.issues,[]);
 assert.equal(assessedMaximum(decoded.value.sections[0].questions[0].parts),12);
 const bad=structuredClone(fixture);bad.sections[0].questions[0].parts[1].marks=7;
 assert.equal(readSemanticExam(bad).value,undefined);
 const changed=structuredClone(fixture);changed.sections[0].questions[0].parts[0].criteria[0].marks=5;
 assert.ok(readSemanticExam(changed).issues.some(i=>i.includes('criterion maxima')));
 const missing=structuredClone(fixture);missing.sections[0].questions[0].parts.pop();
 assert.ok(readSemanticExam(missing).issues.some(i=>i.includes('internal choice')));
});
test('both PDFs share canonical marks, preserve choices and contain distinct question/answer content',()=>{
 const decoded=readSemanticExam(fixture).value;
 const composed=composeSemanticExam(decoded,measure);
 assert.deepEqual(readWholeExam(composed).issues,[]);
 assert.deepEqual(inspectWholeExamLayout(composed,measure),[]);
 const texts=pages=>pages.flatMap(p=>p.blocks.filter(b=>b.type==='text').map(b=>b.text)).join('\n');
 const paper=texts(composed.paper),scheme=texts(composed.scheme);
 assert.match(paper,/Answer either \(b\) or \(c\)/);
 assert.match(paper,/Explain the effect/);
 assert.doesNotMatch(paper,/relevant effect follows/);
 assert.match(scheme,/relevant effect follows/);
 assert.match(scheme,/\[6 marks\]/);
 assert.equal(composed.questions[0].marks,12);
});
test('accepted template fixes structure but permits entirely new content',()=>{
 const exam=readSemanticExam(fixture).value,template=semanticTemplate(exam);
 const newDraft=structuredClone(fixture);newDraft.sections[0].questions[0].parts[0].prompt='A different original question.';
 assert.ok(templateMatches(readSemanticExam(newDraft).value,template));
 newDraft.style.margin=50;
 assert.equal(templateMatches(readSemanticExam(newDraft).value,template),false);
});
test('semantic patches are limited to known ledger fields and preserve unrelated questions',()=>{
 const patched=applySemanticRepair(fixture,{changes:[{path:'sections.0.questions.0.parts.0.answer',valueJson:'"New worked answer"'}]});
 assert.equal(patched.sections[0].questions[0].parts[0].answer,'New worked answer');
 assert.deepEqual(patched.sections[0].questions[0].parts[1],fixture.sections[0].questions[0].parts[1]);
 assert.throws(()=>applySemanticRepair(fixture,{changes:[{path:'__proto__.polluted',valueJson:'true'}]}),/Unsupported/);
 assert.throws(()=>applySemanticRepair(fixture,{changes:[{path:'sections.0.questions.999',valueJson:'{}'}]}),/outside/);
});
test('long semantic answers paginate without clipping',()=>{
 const draft=structuredClone(fixture);
 draft.sections[0].questions[0].parts[0].answer='A detailed explanation of the economic mechanism. '.repeat(190);
 const result=readSemanticExam(draft);assert.ok(result.value);
 const composed=composeSemanticExam(result.value,measure);
 assert.ok(composed.scheme.length>=3);
 assert.deepEqual(inspectWholeExamLayout(composed,measure),[]);
 assert.deepEqual(readWholeExam(composed).issues,[]);
});
test('semantic generator retains completed generation on review interruption, submits rendered PDFs and starts fresh after save',async t=>{
 const doc=(year,kind)=>({id:'jc/science/'+year+'/'+kind+'.pdf',cycle:'jc',subjectId:'science',subjectName:'Science',year,label:'Common Level Written'+(kind==='scheme'?' Marking Scheme':''),language:'English',kind,level:'common',bytes:100});
 const paper=doc(2026,'paper'),docs=[paper,doc(2026,'scheme'),doc(2025,'paper'),doc(2025,'scheme')],pdf=new TextEncoder().encode('%PDF-1.4\nreference fixture');
 t.mock.method(globalThis,'fetch',async()=>new Response(pdf));
 const previousDocument=globalThis.document,previousStorage=globalThis.localStorage,storage=new Map();
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k),get length(){return storage.size;},key:i=>Array.from(storage.keys())[i]??null}});
 const context={measureText:t=>({width:t.length*5}),setTransform(){},fillRect(){},fillText(){}};
 globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>context,toBlob:cb=>cb(new Blob([Uint8Array.from([255,216,255,217])],{type:'image/jpeg'}))})};
 const stages=[];let failReview=true;
 const input={paper,docs,scope:'semantic-fixture',signal:new AbortController().signal,loadCurriculum:async()=>pdf,verifyPdf:async()=>{},progress:()=>{},call:async body=>{
  stages.push(body.stage);assert.equal(body.format,'semantic-v1');
  if(body.stage==='generate')return fixture;
  assert.equal(body.stage,'review');assert.ok(body.rendered.paper.startsWith('JVBERi0'));assert.ok(body.rendered.scheme.startsWith('JVBERi0'));
  if(failReview){failReview=false;throw Error('Temporary review connection failure');}
  return {pass:true,issues:[]};
 }};
 try{
  await assert.rejects(generateSemanticWholeExam(input),/Temporary review/);
  const resumed=await generateSemanticWholeExam(input);
  assert.deepEqual(stages,['generate','review','review']);
  assert.ok(resumed.paperPdf.size>0&&resumed.schemePdf.size>0);
  resumed.complete();
  const next=await generateSemanticWholeExam(input);
  assert.deepEqual(stages,['generate','review','review','generate','review']);
  next.complete();
 }finally{
  if(previousDocument===undefined)delete globalThis.document;else globalThis.document=previousDocument;
  if(previousStorage===undefined)delete globalThis.localStorage;else Object.defineProperty(globalThis,'localStorage',{configurable:true,value:previousStorage});
 }
});

test('missing root fields report precise repair paths and all other invalid data in one pass',()=>{
 const draft=structuredClone(fixture);
 delete draft.minutes;delete draft.title;delete draft.markingInstructions;
 draft.total='not a number';draft.style.questionBreak=null;
 draft.sections[0].questions[0].parts[0].criteria[0].marks=2;
 const result=readSemanticExam(draft);
 assert.equal(result.value,undefined);
 for(const key of ['minutes:','title:','markingInstructions:','total:','style.questionBreak:','sections.0.questions.0.parts.0:'])assert.ok(result.issues.some(i=>i.startsWith(key)),key+' not diagnosed');
 const fixed=applySemanticRepair(draft,{changes:[{path:'minutes',valueJson:'150'},{path:'title',valueJson:'"Economics – Higher Level"'},{path:'markingInstructions',valueJson:'""'},{path:'total',valueJson:'12'},{path:'style.questionBreak',valueJson:'true'},{path:'sections.0.questions.0.parts.0.criteria.0.marks',valueJson:'6'}]});
 const decoded=readSemanticExam(fixed);
 assert.deepEqual(decoded.issues,[]);
 assert.equal(decoded.value.total,12);
 assert.deepEqual(readWholeExam(composeSemanticExam(decoded.value,measure)).issues,[]);
});
test('numeric strings are normalized losslessly without inventing marks or duration',()=>{
 const draft={...fixture,minutes:'150',total:'12',markingInstructions:''};
 const decoded=readSemanticExam(draft);assert.deepEqual(decoded.issues,[]);
 assert.equal(decoded.value.minutes,150);assert.equal(decoded.value.total,12);
 assert.ok(readSemanticExam({...draft,total:'400 marks'}).issues.some(i=>i.startsWith('total:')));
 assert.ok(readSemanticExam({...draft,minutes:'2.5'}).issues.some(i=>i.startsWith('minutes:')));
});
test('complete semantic root schema does not permit the previous optional-field contract',async()=>{
 const {readFile}=await import('node:fs/promises');
 const code=await readFile(new URL('../supabase/functions/whole-exam-background/index.ts',import.meta.url),'utf8');
 assert.match(code,/const semanticSchema=obj\([^\n]+,\['minutes','total','title','instructions','markingInstructions','style','sections'\]\);/);
});
