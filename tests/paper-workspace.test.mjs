import test from 'node:test';
import assert from 'node:assert/strict';
import {createPaperDraft,readPaperDraft,appendPaperAnswer,changePaperAnswer,recentPapers,touchRecent,movePaperAnswer,insertBlankPaperPage,removeBlankPaperPage,appendPaperInk,readablePaperInk,undoPaperInk,erasePaperInk} from '../preview/src/features/papers/paper-workspace.ts';
test('legacy answer edits preserve unknown fields, page identity and ink records',()=>{
 const raw={updatedAt:1,extra:true,data:{pageOrder:['pdf-1','blank-xyz','pdf-2'],boxes:[{id:'a',page:'pdf-1',type:'text',x:10,y:20,value:'old',auto:true,unknown:1},{id:'b',page:'blank-xyz',type:'checkbox',value:false}],strokes:[{id:'ink',page:'pdf-1',points:[[1,2]]}],detV:3}};
 const before=structuredClone(raw);const draft=readPaperDraft(raw);
 const next=changePaperAnswer(draft,'a','new',2);
 assert.deepEqual(next.data.boxes[0],{...raw.data.boxes[0],value:'new',auto:false});
 assert.deepEqual(next.data.strokes,raw.data.strokes);assert.equal(next.data.detV,3);
 assert.deepEqual(raw,before);
 assert.equal(changePaperAnswer(next,'b',true,3).data.boxes[1].value,true);
 assert.equal(appendPaperAnswer(next,'pdf-2','text',3).data.boxes.length,3);
 assert.throws(()=>changePaperAnswer(next,'a',false,3));
 assert.equal(readPaperDraft({...raw,data:{...raw.data,boxes:[...raw.data.boxes,...raw.data.boxes]}}),null);
 assert.equal(readPaperDraft({...raw,data:{...raw.data,pageOrder:['pdf-1']}}),null);
 assert.equal(createPaperDraft(2,1).data.pageOrder.length,2);
});
test('recents only resolve trusted catalogue IDs and remain bounded',()=>{
 const a={id:'lc/maths/2025/a.pdf'},b={id:'lc/maths/2025/b.pdf'};
 assert.deepEqual(recentPapers([{file:a.id,at:1},{file:a.id,at:3},{file:'https://evil.test',at:10},{file:b.id,at:2}],[a,b]),[{file:a.id,at:3},{file:b.id,at:2}]);
 assert.deepEqual(touchRecent([{file:a.id,at:1}],b,[a,b],5),[{file:b.id,at:5},{file:a.id,at:1}]);
});

test('blank page insertion, positioning and deletion preserve PDF slots and unrelated data',()=>{
 const original=readPaperDraft({updatedAt:10,data:{pageOrder:['pdf-1','pdf-2'],boxes:[{id:'a',page:'pdf-1',type:'text',x:10,y:15,value:'original',fit:true,auto:true,w:26}],strokes:[{page:'pdf-2',legacy:true}],unknown:42}});
 const moved=movePaperAnswer(original,'a',20.5,31,11);
 assert.deepEqual(moved.data.boxes[0],{...original.data.boxes[0],x:20.5,y:31,auto:false});
 assert.throws(()=>movePaperAnswer(original,'a',-1,4,11));assert.throws(()=>movePaperAnswer(original,'a',4,4,9));
 const {draft,pageId}=insertBlankPaperPage(moved,'pdf-1',12);
 assert.deepEqual(draft.data.pageOrder,['pdf-1',pageId,'pdf-2']);
 assert.ok(pageId.startsWith('blank-'));assert.ok(readPaperDraft(draft));
 const annotated=appendPaperInk(appendPaperAnswer(draft,pageId,'text',13),pageId,'#20202b',2,[[1,2],[3,4]],14);
 const removed=removeBlankPaperPage(annotated,pageId,15);
 assert.deepEqual(removed.data.pageOrder,original.data.pageOrder);
 assert.deepEqual(removed.data.strokes,original.data.strokes);
 assert.deepEqual(removed.data.boxes,moved.data.boxes);assert.equal(removed.data.unknown,42);
 assert.throws(()=>removeBlankPaperPage(annotated,'pdf-1',15));
 assert.equal(original.data.boxes[0].x,10);assert.equal(original.data.pageOrder.length,2);
});
test('ink is percentage-based, bounded and page-specific, with unknown legacy strokes preserved',()=>{
 const original=readPaperDraft({updatedAt:1,data:{pageOrder:['pdf-1','pdf-2'],boxes:[],strokes:[{page:'pdf-1',unrecognized:true}]}});
 const points=[[0,0],[20.5,100]];
 const first=appendPaperInk(original,'pdf-1','#2E63F6',2,points,2);
 const second=appendPaperInk(first,'pdf-2','#bd3f53',2,[[1,2],[3,4]],3);
 assert.deepEqual(readablePaperInk(second,'pdf-1')[0].points,points);
 assert.equal(readablePaperInk(second,'pdf-2').length,1);
 points[0][0]=50;assert.equal(readablePaperInk(second,'pdf-1')[0].points[0][0],0);
 const undo=undoPaperInk(second,'pdf-1',4);
 assert.equal(readablePaperInk(undo,'pdf-1').length,0);
 assert.equal(readablePaperInk(undo,'pdf-2').length,1);assert.deepEqual(undo.data.strokes[0],original.data.strokes[0]);
 assert.equal(undoPaperInk(undo,'pdf-1',5),undo);
 assert.throws(()=>appendPaperInk(original,'pdf-1','url(evil)',2,[[1,2],[3,4]],2));
 assert.throws(()=>appendPaperInk(original,'pdf-1','#20202b',2,[[1,2],[101,4]],2));
 assert.throws(()=>appendPaperInk(original,'pdf-3','#20202b',2,[[1,2],[3,4]],2));
});

test('fitted answer geometry preserves printed dimensions and bounds imported percentages',async()=>{
 const {paperAnswerLayout,resizePaperAnswerHeight,createPaperDraft}=await import('../preview/src/features/papers/paper-workspace.ts');
 const box={id:'a',page:'pdf-1',type:'text',value:'work',x:10,y:15,w:70,h:20,fit:true,lh:25,ind:12,auto:true,custom:'keep'};
 assert.deepEqual(paperAnswerLayout(box),{x:10,y:15,width:70,height:20,fitted:true,lineHeight:25,indent:12});
 const check=paperAnswerLayout({type:'checkbox',fit:true,x:97,y:97,w:30,h:30});
 assert.equal(check.width,3);assert.equal(check.height,3);
 const invalid=paperAnswerLayout({...box,lh:Infinity,ind:-2,h:-1});assert.equal(invalid.lineHeight,null);assert.equal(invalid.height,null);
 const draft=createPaperDraft(1,1);draft.data.boxes=[box];
 const updated=resizePaperAnswerHeight(draft,'a',25,2);assert.equal(updated.data.boxes[0].h,25);assert.equal(updated.data.boxes[0].lh,25);assert.equal(updated.data.boxes[0].custom,'keep');assert.equal(updated.data.boxes[0].auto,false);
 assert.equal(box.h,20);
 const reset=resizePaperAnswerHeight(updated,'a',null,3);assert.equal(reset.data.boxes[0].h,undefined);assert.equal(reset.data.boxes[0].fit,undefined);assert.equal(reset.data.boxes[0].value,'work');
 assert.throws(()=>resizePaperAnswerHeight(draft,'a',86,2));
});

test('direct paper placement fits page bounds and erasing removes only the nearest visible stroke',()=>{
 const original=readPaperDraft({updatedAt:1,data:{pageOrder:['pdf-1','pdf-2'],boxes:[],strokes:[{page:'pdf-1',legacy:true}]}});
 const placed=appendPaperAnswer(original,'pdf-1','text',2,[99,99]);
 assert.equal(placed.data.boxes[0].x,88);assert.equal(placed.data.boxes[0].y,94);
 assert.equal(placed.data.boxes[0].w,12);assert.equal(placed.data.boxes[0].value,'');
 const checked=appendPaperAnswer(placed,'pdf-2','checkbox',3,[20,30]);
 assert.equal(checked.data.boxes[1].x,20);assert.equal(checked.data.boxes[1].y,30);assert.equal(checked.data.boxes[1].value,false);
 assert.throws(()=>appendPaperAnswer(checked,'pdf-1','text',4,[101,20]));
 const line=appendPaperInk(checked,'pdf-1','#20202b',2,[[0,10],[100,10]],4);
 const other=appendPaperInk(line,'pdf-2','#20202b',2,[[0,10],[100,10]],5);
 const erased=erasePaperInk(other,'pdf-1',[50,11],6);
 assert.equal(readablePaperInk(erased,'pdf-1').length,0);
 assert.equal(readablePaperInk(erased,'pdf-2').length,1);
 assert.deepEqual(erased.data.strokes[0],original.data.strokes[0]);
 assert.deepEqual(erased.data.boxes,checked.data.boxes);
 assert.equal(erasePaperInk(other,'pdf-1',[50,90],6),other);
 assert.throws(()=>erasePaperInk(other,'pdf-3',[50,10],6));
 assert.throws(()=>erasePaperInk(other,'pdf-1',[NaN,10],6));
 assert.equal(readablePaperInk(other,'pdf-1').length,1);
});
