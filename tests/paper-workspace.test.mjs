import test from 'node:test';
import assert from 'node:assert/strict';
import {createPaperDraft,readPaperDraft,appendPaperAnswer,changePaperAnswer,recentPapers,touchRecent} from '../preview/src/features/papers/paper-workspace.ts';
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
