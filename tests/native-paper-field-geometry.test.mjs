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
