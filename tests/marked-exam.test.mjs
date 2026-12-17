import test from 'node:test';
import assert from 'node:assert/strict';
import {buildExamPdf} from '../preview/src/features/assessments/marked-exam-pdf.ts';
import {applyMarkedExamImport,decodeMarkedExamPage} from '../preview/src/features/assessments/marked-exam-model.ts';
import {readStudyMaterials,materialQuestionEligible} from '../preview/src/features/learning/study-materials.ts';
import {readClassCoverage} from '../preview/src/features/learning/class-coverage.ts';
import {materialPracticePolicy} from '../preview/src/features/learning/material-practice-policy.ts';
const question={reference:'Page 1 Q1',prompt:'Solve 2x=8',workings:'x=8',solution:'x=4',topic:'Linear equations',maxMarks:10,teacherMarks:3,category:'incorrect',notes:'Did not divide',uncertain:false,sectionIds:[],covered:true};
const state={settings:{},subjects:[{id:'m',name:'Mathematics',active:true}]};
test('two JPEG pages have a complete PDF page tree and exact xref offsets',()=>{
 const bytes=Uint8Array.of(255,216,255,217);
 const pdf=buildExamPdf([{bytes,width:595,height:842},{bytes,width:842,height:595}]);
 const raw=Buffer.from(pdf).toString('latin1');
 assert.match(raw,/\/Count 2 \/Kids \[3 0 R 6 0 R\]/);
 const start=Number(/startxref\n(\d+)/.exec(raw)[1]);assert.equal(raw.slice(start,start+4),'xref');
 const table=raw.slice(start).split('\n');for(let i=1;i<=8;i++){const offset=Number(table[i+2].slice(0,10));assert.equal(raw.slice(offset,offset+String(i).length+6),i+' 0 obj');}
 assert.throws(()=>buildExamPdf([]));assert.throws(()=>buildExamPdf([{bytes:Uint8Array.of(1,2),width:1,height:1}]));
});
test('reviewed exam import saves confirmed scope and losses atomically',()=>{
 const input={subjectId:'m',title:'December test',authorised:true,reviewed:true,questions:[question,{...question,reference:'Page 2 Q2',prompt:'Solve 3x=9',teacherMarks:10}]};
 const result=applyMarkedExamImport(state,input);assert.ok('snapshot' in result,JSON.stringify(result));assert.deepEqual(state.settings,{});
 const library=readStudyMaterials(result.snapshot),coverage=readClassCoverage(result.snapshot);
 assert.equal(library.materials.length,1);assert.equal(library.questions.length,2);
 const [weak,strong]=library.questions;assert.equal(weak.losses[0].marks,7);assert.equal(weak.losses[0].category,'incorrect');assert.equal(strong.losses.length,0);
 assert.ok(materialQuestionEligible(weak,library.materials[0],coverage));
 assert.ok(materialPracticePolicy(weak,library.materials[0],[],'2026-12-15').priority>materialPracticePolicy(strong,library.materials[0],[],'2026-12-15').priority);
 assert.ok('error' in applyMarkedExamImport(result.snapshot,input));
 assert.ok('error' in applyMarkedExamImport(state,{...input,questions:[question,{...question,teacherMarks:11}]}));assert.deepEqual(state.settings,{});
 assert.ok('error' in applyMarkedExamImport(state,{...input,reviewed:false}));
 const unmapped=applyMarkedExamImport(state,{...input,questions:[{...question,covered:false}]});assert.ok('snapshot' in unmapped);assert.equal(readStudyMaterials(unmapped.snapshot).questions[0].sectionIds.length,0);
});
test('AI extraction rejects impossible marks and invalid categories',()=>{
 assert.equal(decodeMarkedExamPage({questions:[{...question,teacherMarks:11}]}),undefined);
 assert.equal(decodeMarkedExamPage({questions:[{...question,category:'made-up'}]}),undefined);
 const decoded=decodeMarkedExamPage({questions:[question]});assert.equal(decoded[0].covered,false);assert.deepEqual(decoded[0].sectionIds,[]);
});

 test('upload identification works for missing and incorrect MIME metadata',async()=>{
 const {detectExamAttachment,examAttachmentAccept}=await import('../preview/src/features/assessments/exam-attachment-format.ts');
 assert.equal(await detectExamAttachment(new File(['%PDF-1.7\n'], 'paper.PDF',{type:'application/octet-stream'})),'pdf');
 const fixture=await import('node:fs/promises').then(fs=>fs.readFile(new URL('./fixtures/exam-photo.heic.base64',import.meta.url),'utf8'));
 assert.equal(await detectExamAttachment(new File([Buffer.from(fixture,'base64')],'IMG_001.HEIC',{type:''})),'heic');
 assert.equal(await detectExamAttachment(new File([Buffer.from(fixture,'base64')],'photo.dat',{type:'application/octet-stream'})),'heic');
 assert.equal(await detectExamAttachment(new File(['unknown'],'paper.docx')) ,null);
 assert.ok(examAttachmentAccept.includes('.heic'));assert.ok(examAttachmentAccept.includes('.heif'));
 });
 test('missing AI optional fields retain question text without inventing teacher marks',()=>{
 const rows=decodeMarkedExamPage({questions:[{reference:'Q1',prompt:'Explain demand',maxMarks:10}]});
 assert.equal(rows[0].prompt,'Explain demand');assert.equal(rows[0].teacherMarks,null);assert.equal(rows[0].category,'unknown');assert.equal(rows[0].uncertain,true);
 assert.equal(decodeMarkedExamPage({questions:[{reference:'Q1',prompt:'Explain demand',maxMarks:10,teacherMarks:11}]}),undefined);
 });
