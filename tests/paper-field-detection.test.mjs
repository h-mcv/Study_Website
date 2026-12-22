import test from 'node:test';
import assert from 'node:assert/strict';
import {detectPageFields} from '../preview/src/features/papers/paper-field-geometry.ts';
import {appendDetectedPaperFields,clearUntouchedDetectedFields} from '../preview/src/features/papers/paper-field-detection.ts';
import {createPaperDraft,changePaperAnswer,movePaperAnswer} from '../preview/src/features/papers/paper-workspace.ts';
const OPS={constructPath:91,rectangle:19,moveTo:13,lineTo:14,curveTo:15,curveTo2:16,curveTo3:17,closePath:18,stroke:20,closeStroke:21,fill:22,eoFill:23,fillStroke:24,eoFillStroke:25,closeFillStroke:26,closeEOFillStroke:27,endPath:28,clip:29,eoClip:30};
function fixture(fnArray,argsArray){return {
 getViewport(){return {width:600,height:800,scale:1.4,transform:[1,0,0,1,0,0],convertToViewportPoint(x,y){return [x,y];}};},
 async getOperatorList(){return {fnArray,argsArray};},
 async getTextContent(){return {items:[]};}
};}
const packed=(x,y,w,h)=>new Float32Array([0,x,y,1,x+w,y,1,x+w,y+h,1,x,y+h,4]);
test('the original geometry classifier handles modern packed paths and legacy rectangles identically',async()=>{
 const old=fixture([91,20,91,20],[[[19],[100,100,200,80]],[],[[19],[350,100,20,20]],[]]);
 const modern=fixture([91,91],[[20,[packed(100,100,200,80)],null],[20,[packed(350,100,20,20)],null]]);
 const expected=await detectPageFields(old,OPS,1);
 assert.ok(expected.some(f=>f.type==='text'));assert.ok(expected.some(f=>f.type==='checkbox'));
 const actual=await detectPageFields(modern,OPS,1);
 assert.deepEqual(actual,expected);
 assert.ok(actual.every(f=>f.page==='pdf-1'&&f.x+f.w<=100.001&&f.y+f.h<=100.001));
});
test('clipping and unsupported path data do not create speculative fields',async()=>{
 assert.deepEqual(await detectPageFields(fixture([29,91],[[],[28,[packed(100,100,200,80)],null]]),OPS,1),[]);
 await assert.rejects(detectPageFields(fixture([91],[[20,[new Float32Array([9,0,0])],null]]),OPS,1),/Unsupported/);
});
test('detected fields append without replacing existing data, and only untouched guesses are cleared',()=>{
 const field={type:'text',page:'pdf-1',x:10,y:15,w:30,h:10,ind:5,lh:20};
 const checkbox={type:'checkbox',page:'pdf-2',x:50,y:15,w:3,h:3};
 const source=createPaperDraft(2,1);
 const first=appendDetectedPaperFields(source,[field,field,checkbox],2);
 assert.equal(first.added,2);assert.equal(first.skipped,1);assert.equal(source.data.boxes.length,0);
 const box=first.draft.data.boxes.find(b=>b.type==='text');
 assert.equal(box.fit,true);assert.equal(box.ind,5);
 const edited=changePaperAnswer(first.draft,box.id,'answer',3);
 const moved=movePaperAnswer(edited,box.id,15,20,4);
 const cleared=clearUntouchedDetectedFields(moved,5);
 assert.equal(cleared.data.boxes.length,1);assert.equal(cleared.data.boxes[0].value,'answer');
 assert.equal(appendDetectedPaperFields(cleared,[field],6).added,0);
 assert.throws(()=>appendDetectedPaperFields(cleared,[{...field,w:101}],7));
});
test('ignore a no-writing frame and preserve both blanks on a shared answer line',async()=>{
 const page=fixture([91,20],[[[19],[100,100,200,80]],[]]);
 const item=str=>({str,width:145,transform:[12,0,0,12,110,138]});
 page.getTextContent=async()=>({items:[item('Do not write on this page')]});
 const policy={allowRaster:true};
 assert.deepEqual(await detectPageFields(page,OPS,1,policy),[]);
 assert.equal(policy.allowRaster,false);
 const open=fixture([],[]);
 open.getTextContent=async()=>({items:[item('________ or ________')]});
 const fields=await detectPageFields(open,OPS,1);
 assert.equal(fields.length,2);
 assert.ok(fields[0].x+fields[0].w<fields[1].x);
});
