import test from 'node:test';
import assert from 'node:assert/strict';
import {groupSearchResults} from '../preview/src/features/papers/paper-catalogue.ts';
import {rasterFields} from '../preview/src/features/papers/paper-raster-fields.ts';

test('same search title has one row with distinct PDF choices and separate years',()=>{
 const doc={cycle:'jc',year:2025,subjectName:'French',kind:'paper',label:'Common level',id:'a'};
 const rows=groupSearchResults([doc,doc,{...doc,id:'b',label:' Common  Level '},{...doc,id:'c',year:2024}]);
 assert.deepEqual(rows.map(row=>row.map(r=>r.id)),[['a','b'],['c']]);
});
test('image-based answer grid combines pale rules and avoids printed content',()=>{
 const pixels=new Uint8ClampedArray(400*200*4).fill(255);
 for(const y of [10,70,100,130,160]){
  for(let x=40;x<=360;x++)pixels[(y*400+x)*4]=y===100||y===130?220:20;
 }
 for(let x=80;x<150;x++)pixels[(34*400+x)*4]=0;
 const fields=rasterFields(pixels,400,200,2);
 assert.deepEqual(fields,[{type:'text',page:'pdf-2',x:10.5,y:36,w:79,h:43}]);
 assert.deepEqual(rasterFields(pixels.fill(255),400,200,1),[]);
});

import {refreshPaperFields} from '../preview/src/features/papers/paper-field-detection.ts';
import {createPaperDraft} from '../preview/src/features/papers/paper-workspace.ts';
test('reopening refreshes untouched boxes only, keeping answers, manual placements and failed pages',()=>{
 const draft=createPaperDraft(2,1);
 const field={type:'text',page:'pdf-1',x:10,y:10,w:20,h:10};
 const box={...field,auto:true,value:''};
 draft.data.boxes=[{...box,id:'typed',value:'abc'},{...box,id:'moved',auto:false,y:23},{...box,id:'old',y:42},{...box,id:'other',page:'pdf-2'}];
 const {draft:next}=refreshPaperFields(draft,{fields:[field,{...field,y:23},{...field,y:60}],scanned:[1],failed:[2]},2);
 assert.deepEqual(next.data.boxes.slice(0,3).map(b=>b.id),['typed','moved','other']);
 assert.equal(next.data.boxes[0].value,'abc');
 assert.equal(next.data.boxes.length,4);
 assert.equal(next.data.boxes[3].y,60);
});
test('a half-written page keeps room when the new scan finds one larger space',()=>{
 const draft=createPaperDraft(1,1);
 const line=(id,y,extra={})=>({id,type:'text',page:'pdf-1',x:10,y,w:80,h:3,auto:true,value:'',...extra});
 draft.data.boxes=[line('first',20,{auto:false,value:'my answer'}),line('second',23),line('third',26)];
 const sheet={type:'text',page:'pdf-1',x:10,y:20,w:80,h:9};
 const {draft:next}=refreshPaperFields(draft,{fields:[sheet],scanned:[1],failed:[]},2);
 assert.deepEqual(next.data.boxes.map(b=>[b.y,b.h,b.value]),[[20,3,'my answer'],[23,6,'']]);
 assert.equal(next.data.boxes[0].id,'first');
});
test('thin diagonal artwork is excluded while an isolated dotted answer line is detected',()=>{
 const data=new Uint8ClampedArray(800*500*4).fill(255);
 for(let x=80;x<=720;x++)for(const y of [100,150])data[(y*800+x)*4]=40;
 for(let y=100;y<=150;y++)data[(y*800+y)*4]=20;
 for(let x=100;x<600;x+=7)data[(310*800+x)*4]=20;
 const fields=rasterFields(data,800,500,1);
 assert.equal(fields.length,1);
 assert.ok(fields[0].y>55);
});

import {reviewedFields} from '../preview/src/features/papers/reviewed-fields.ts';
test('reviewed fields only supplement the exact original paper and page',()=>{
 const paper='lc/maths/2026/paper-paper-one-higher-level-ev.pdf';
 const fields=reviewedFields(paper,23);
 assert.equal(fields.length,5);
 assert.ok(fields.slice(1).every(f=>f.y>fields[0].y+fields[0].h));
 assert.deepEqual(reviewedFields(paper,22),[]);
 assert.deepEqual(reviewedFields(paper.replace('higher','ordinary'),23),[]);
 assert.equal(reviewedFields('lc/agricultural-science/2026/paper-higher-level-ev.pdf',24).filter(f=>f.type==='checkbox').length,3);
});
