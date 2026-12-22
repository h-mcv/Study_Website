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
