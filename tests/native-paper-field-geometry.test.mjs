import test from 'node:test';
import assert from 'node:assert/strict';
import {detectPageFields as legacy} from '../study-prep/paper-field-geometry.mjs';
import {detectPageFields as native} from '../preview/src/features/papers/paper-field-geometry.ts';
const OPS={constructPath:91,rectangle:19,moveTo:13,lineTo:14,curveTo:15,curveTo2:16,curveTo3:17,closePath:18,stroke:20,closeStroke:21,fill:22,eoFill:23,fillStroke:24,eoFillStroke:25,closeFillStroke:26,closeEOFillStroke:27,endPath:28,clip:29,eoClip:30,save:10,restore:11,transform:12,setLineWidth:2,setDash:6,paintFormXObjectBegin:74,paintFormXObjectEnd:75,paintImageXObject:85};
const packed=(x,y,w,h)=>new Float32Array([0,x,y,1,x+w,y,1,x+w,y+h,1,x,y+h,4]);
function page(fnArray,argsArray,items=[]){return {getViewport(){return {width:600,height:800,scale:1.4,transform:[1,0,0,1,0,0],convertToViewportPoint(x,y){return [x,y];}};},async getOperatorList(){return {fnArray,argsArray};},async getTextContent(){return {items};}};}
test('native geometry matches legacy on old rectangles, packed paths, nested transform and ruled bands',async()=>{
 const fixtures=[
  page([91,20,91,20],[[[19],[100,100,200,80]],[],[[19],[350,100,20,20]],[]]),
  page([91,91],[[20,[packed(100,100,200,80)],null],[20,[packed(350,100,20,20)],null]]),
  page([10,12,91,20,11], [[],[1,0,0,1,60,80],[[19],[100,100,200,80]],[],[]]),
  page([91,20,91,20,91,20],[[[13,14],[80,200,440,200]],[],[[13,14],[80,230,440,230]],[],[[13,14],[80,260,440,260]],[]]),
  page([91,91],[[20,[packed(100,100,200,80)],null],[28,[packed(350,100,20,20)],null]]),
  page([],[],[{str:'________',width:80,transform:[12,0,0,12,100,300]},{str:'☐',width:18,transform:[12,0,0,12,400,300]}])
 ];
 for(const [index,fixture] of fixtures.entries())assert.deepEqual(await native(fixture,OPS,index+1),await legacy(fixture,OPS,index+1));
});
test('native detector rejects malformed operator coordinates, transforms and viewport',async()=>{
 await assert.rejects(native(page([91],[[20,[new Float32Array([9,0,0])],null]]),OPS,1),/Unsupported/);
 await assert.rejects(native(page([91,20],[[[19],[100,100,200]],[]]),OPS,1),/Incomplete/);
 await assert.rejects(native(page([12],[[1,0,0,1,0]]),OPS,1),/Invalid PDF transform/);
 await assert.rejects(native(page([91],[[20,[new Float32Array([0,NaN,0])],null]]),OPS,1),/Invalid PDF coordinate/);
});

// Small printed-page fixtures for the answer-book, table and false-positive rules.
const line=(x1,y1,x2,y2)=>[[91,20],[[[13,14],[x1,y1,x2,y2]],[]]];
const printed=(str,x,y,width=str.length*6)=>({str,width,transform:[12,0,0,12,x,y]});
const ruled=(lines,items=[])=>page(lines.flatMap(l=>l[0]),lines.flatMap(l=>l[1]),items);
const rows=(x1,x2,from,pitch,count)=>Array.from({length:count},(_,i)=>line(x1,from+i*pitch,x2,from+i*pitch));
test('a framed lined sheet with a margin column is one writing box',async()=>{
 const sheet=ruled([...rows(60,540,100,30,21),...[60,100,540].map(x=>line(x,100,x,700))]);
 const fields=await native(sheet,OPS,1);
 assert.equal(fields.length,1);
 assert.equal(fields[0].type,'text');
 assert.ok(fields[0].x>16&&fields[0].w>70&&fields[0].h>70);
});
test('a matching table with a worked example boxes only the rows still to answer',async()=>{
 const table=ruled([...rows(100,500,100,40,5),...[100,300,500].map(x=>line(x,100,x,260))],
  [printed('Statement',110,125),printed('Answer',310,125),printed('Example one',110,165),printed('True',310,165),
   printed('Second statement',110,205),printed('Third statement',110,245)]);
 const fields=await native(table,OPS,1);
 assert.equal(fields.length,2);
 assert.ok(fields.every(f=>f.x>=50&&f.y>=22));
});
test('underlined words, blank pages and the cover are not answer fields',async()=>{
 const underlined=ruled([line(130,203,200,203)],[printed('Seeking',60,192,66),printed('maidservant',130,192,70)]);
 assert.deepEqual(await native(underlined,OPS,1),[]);
 const frame=[...rows(60,540,300,80,2),...[60,540].map(x=>line(x,300,x,380))];
 assert.deepEqual(await native(ruled(frame,[printed('There is no examination material on this page',150,345,300)]),OPS,1),[]);
 assert.deepEqual(await native(ruled(frame,[printed('State Examinations Commission',150,100),printed('Examination Number',60,295)]),OPS,1),[]);
 assert.equal((await native(ruled(frame),OPS,1)).length,1);
});
test('white fills are page background, not rules or boxes',async()=>{
 const fill=(colour)=>page([59,91],[[colour],[22,[packed(80,200,440,120)],null]]);
 assert.deepEqual(await native(fill('#ffffff'),{...OPS,setFillRGBColor:59},1),[]);
});
test('a tick table takes one tick box per empty cell',async()=>{
 const table=ruled([...rows(100,500,100,40,4),...[100,380,440,500].map(x=>line(x,100,x,220))],
  [printed('Put a tick in the correct box.',100,70),printed('True',390,125),printed('False',450,125),
   printed('First statement',110,165),printed('Second statement',110,205)]);
 const fields=await native(table,OPS,1);
 assert.equal(fields.length,4);
 assert.ok(fields.every(f=>f.type==='checkbox'));
});
test('empty ruled rows in a headed table type as one box per column',async()=>{
 const table=ruled([...rows(100,500,100,34,6),...[100,300,500].map(x=>line(x,100,x,270))],
  [printed('Advantage',110,122),printed('Disadvantage',310,122)]);
 const fields=await native(table,OPS,1);
 assert.equal(fields.length,2);
 assert.ok(fields.every(f=>f.type==='text'&&f.h>15&&f.lh>0));
});
