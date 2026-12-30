import test from 'node:test';
import assert from 'node:assert/strict';
import {applyLibraryCommand,readMaterialFiles,splitNumberedQuestions} from '../preview/src/features/materials/material-library.ts';
import {readStudyMaterials} from '../preview/src/features/learning/study-materials.ts';
import {createMaterialFileStore} from '../preview/src/features/materials/material-files.ts';

const base={subjects:[{id:'bio',name:'Biology'}],settings:{keep:true}};
const file={id:'file-0001-abcd',pages:3,bytes:1000,cloud:false};
const add=(snapshot,extra={})=>applyLibraryCommand(snapshot,{kind:'add-material-upload',subjectId:'bio',title:'Cell test',materialKind:'school-exam',file,...extra},100);
const rows=[{reference:'1',prompt:'What is a mitochondrion?',solution:'Site of respiration',maxMarks:6,teacherMarks:2},{reference:'',prompt:'Name one organelle.',solution:'Nucleus',maxMarks:null,teacherMarks:null}];

test('an upload records the material and its file together',()=>{
 const result=add(base);
 assert.ok(!('error' in result));
 assert.equal(readStudyMaterials(result.snapshot).materials[0].title,'Cell test');
 assert.deepEqual(readMaterialFiles(result.snapshot),[{...file,materialId:result.materialId,addedAt:100}]);
 assert.equal(result.snapshot.settings.keep,true);
 assert.ok('error' in add(result.snapshot),'the same file cannot be added twice');
 assert.ok('error' in add(base,{subjectId:'gone'}));
 assert.ok('error' in add(base,{file:{...file,pages:0}}));
 assert.ok('error' in add(base,{file:{...file,id:'../../x'}}));
});

test('reviewed questions save as a batch, keep lost marks and skip repeats',()=>{
 const added=add(base),id=added.materialId;
 const saved=applyLibraryCommand(added.snapshot,{kind:'save-material-questions',materialId:id,questions:rows},200);
 assert.equal(saved.saved,2);
 const [first,second]=readStudyMaterials(saved.snapshot).questions;
 assert.equal(first.losses[0].marks,4);
 assert.equal(second.reference,'Question 2');
 assert.deepEqual(second.sectionIds,[]);
 const again=applyLibraryCommand(saved.snapshot,{kind:'save-material-questions',materialId:id,questions:[rows[0]]},300);
 assert.equal(again.skipped,1);assert.equal(again.saved,0);
 const bad=applyLibraryCommand(added.snapshot,{kind:'save-material-questions',materialId:id,questions:[rows[0],{...rows[1],prompt:'x'.repeat(7000)}]},300);
 assert.ok('error' in bad,'one bad row saves nothing');
 const removed=applyLibraryCommand(saved.snapshot,{kind:'delete-material',materialId:id},400);
 assert.equal(readStudyMaterials(removed.snapshot).materials.length,0);
 assert.equal(readStudyMaterials(removed.snapshot).questions.length,0);
 assert.deepEqual(readMaterialFiles(removed.snapshot),[]);
});

test('unreadable file records are ignored, not trusted',()=>{
 assert.deepEqual(readMaterialFiles({settings:{}}),[]);
 assert.deepEqual(readMaterialFiles({settings:{studyMaterialFilesV1:{version:2,files:[]}}}),[]);
 assert.deepEqual(readMaterialFiles({settings:{studyMaterialFilesV1:{version:1,files:[null,{id:'a'},{...file,materialId:'m',addedAt:'now'}]}}}),[]);
});

test('numbered questions split without AI and keep their sub-parts',()=>{
 const found=splitNumberedQuestions('Chapter 3 Cells\n1. State two functions of the nucleus.\n(a) Name one.\n2) Describe osmosis in a plant cell.\n4. Not the next number\nQuestion 3 Explain diffusion in the lungs.');
 assert.deepEqual(found.map(q=>q.reference),['Q1','Q2','Q3']);
 assert.match(found[0].prompt,/\(a\) Name one/);
 assert.match(found[1].prompt,/4\. Not the next number/);
 assert.deepEqual(splitNumberedQuestions('Just a paragraph of notes.'),[]);
});

test('a missing storage bucket or blocked device storage is reported, never thrown',async()=>{
 const denied={from:()=>({upload:async()=>({error:{message:'Bucket not found'}}),download:async()=>({data:null,error:1}),remove:async()=>{throw Error('offline');}})};
 const store=createMaterialFileStore('owner',denied);
 assert.deepEqual(await store.put('file-0001-abcd',new Blob(['x'])),{device:false,cloud:false});
 assert.equal(await store.get('file-0001-abcd'),null);
 await store.remove(['file-0001-abcd']);
});
