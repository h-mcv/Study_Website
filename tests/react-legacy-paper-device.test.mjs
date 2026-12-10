import test from 'node:test';
import assert from 'node:assert/strict';
import {readLegacyPaperDevice} from '../preview/src/data/legacy-paper-device.ts';
// The paper document uses the same validated relative path as the original archive.
const doc={id:'lc/maths/2026/paper-paper-one-higher-level-ev.pdf',cycle:'lc',kind:'paper',subject:'maths',subjectName:'Mathematics',year:2026,label:'Paper 1',level:'higher',language:'english'};
const owner='33333333-3333-3333-3333-333333333333',other='44444444-4444-4444-4444-444444444444',key='simple-study-exam-answers:'+doc.id,ownerKey='simple-study-v1:userId';
const raw=JSON.stringify({updatedAt:123,data:{pageOrder:['pdf-1'],boxes:[{id:'one',page:'pdf-1',type:'text',value:'Original answer',custom:'keep'}],strokes:[],extra:'retain'}});
test('original exact-paper cache is preserved and foreign marker prevents even reading content',()=>{
 const reads=[];let marker=owner;
 const storage={getItem(k){reads.push(k);return k===ownerKey?marker:k===key?raw:null;}};
 const result=readLegacyPaperDevice(storage,doc,owner);assert.equal(result.status,'ready');assert.equal(result.draft.data.boxes[0].custom,'keep');assert.equal(result.draft.data.extra,'retain');
 marker=other;reads.length=0;assert.equal(readLegacyPaperDevice(storage,doc,owner).status,'foreign-cache');assert.deepEqual(reads,[ownerKey]);
 marker=null;assert.equal(readLegacyPaperDevice(storage,doc,owner).status,'ready');
});
test('damaged, changed, and absent cache does not yield an editable draft',()=>{
 let count=0;assert.equal(readLegacyPaperDevice({getItem(k){if(k===ownerKey)return owner;return ++count===1?raw:'{}';}},doc,owner).status,'changed');
 assert.notEqual(readLegacyPaperDevice({getItem(k){return k===ownerKey?owner:'{"updatedAt":1,"data":{}}';}},doc,owner).status,'ready');
 assert.equal(readLegacyPaperDevice({getItem(k){return k===ownerKey?owner:null;}},doc,owner).status,'absent');
});
