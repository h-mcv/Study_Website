import test from 'node:test';
import assert from 'node:assert/strict';
import {readLegacyPaperDevice,createGuestPaperService,readLegacyPaperRecents} from '../preview/src/data/legacy-paper-device.ts';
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
test('verified guests can review unowned original paper copies but never read a signed-in owner cache',()=>{
 const reads=[];let marker=null;
 const storage={getItem(k){reads.push(k);return k===ownerKey?marker:k===key?raw:null;}};
 const reviewed=readLegacyPaperDevice(storage,doc,null);
 assert.equal(reviewed.status,'ready');
 assert.equal(reviewed.draft.data.boxes[0].value,'Original answer');
 marker=owner;reads.length=0;
 assert.equal(readLegacyPaperDevice(storage,doc,null).status,'foreign-cache');
 assert.deepEqual(reads,[ownerKey]);
});
test('damaged, changed, and absent cache does not yield an editable draft',()=>{
 let count=0;assert.equal(readLegacyPaperDevice({getItem(k){if(k===ownerKey)return owner;return ++count===1?raw:'{}';}},doc,owner).status,'changed');
 assert.notEqual(readLegacyPaperDevice({getItem(k){return k===ownerKey?owner:'{"updatedAt":1,"data":{}}';}},doc,owner).status,'ready');
 assert.equal(readLegacyPaperDevice({getItem(k){return k===ownerKey?owner:null;}},doc,owner).status,'absent');
});

test('guest paper autosaves are isolated by exact file and namespace, preserve data and refuse stale drafts',async()=>{
 const values=new Map([[key,raw],[ownerKey,owner]]),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const first=createGuestPaperService(storage,'preview:lc'),second=createGuestPaperService(storage,'preview:lc'),live=createGuestPaperService(storage,'live:lc');
 const a=await first.read(doc),b=await second.read(doc);
 assert.equal(a.baseline.status,'absent');assert.equal(b.baseline.status,'absent');
 const draft=JSON.parse(raw);
 const saved=await first.save(doc,a.baseline,draft);assert.equal(saved.status,'saved');
 assert.equal((await second.save(doc,b.baseline,draft)).status,'conflict');
 assert.equal((await first.save(doc,a.baseline,draft)).status,'unavailable');
 const restored=await second.read(doc);assert.deepEqual(restored.baseline.draft,draft);
 assert.equal((await live.read(doc)).baseline.status,'absent');
 const another={...doc,id:'lc/maths/2026/other.pdf'};
 assert.equal((await second.save(another,restored.baseline,draft)).status,'unavailable');
 assert.equal(values.get(key),raw);assert.equal(values.get(ownerKey),owner);
 const guestKey='study-react-guest-paper:preview:lc:'+doc.id;
 values.set(guestKey,'damaged');assert.equal((await first.read(doc)).status,'unavailable');
 assert.equal((await first.save(doc,saved.baseline,draft)).status,'conflict');
 assert.equal(values.get(guestKey),'damaged');
});

test('original paper recents are reviewed against the current exact catalogue and owner marker',()=>{
 const oldKey='simple-study-exam-recents',otherDoc={...doc,id:'jc/maths/2025/other.pdf',cycle:'jc'};
 const list=JSON.stringify([{file:doc.id,at:1,subjectId:'maths'},{file:doc.id,at:5},{file:otherDoc.id,at:4},{file:'unknown.pdf',at:10},{file:doc.id,at:-1}]);
 let marker=owner;const reads=[];
 const storage={getItem(k){reads.push(k);return k===ownerKey?marker:k===oldKey?list:null;}};
 assert.deepEqual(readLegacyPaperRecents(storage,[doc,otherDoc],owner),{status:'ready',recents:[{file:doc.id,at:5},{file:otherDoc.id,at:4}]});
 reads.length=0;assert.equal(readLegacyPaperRecents(storage,[doc],other).status,'foreign-cache');assert.deepEqual(reads,[ownerKey]);
 marker=null;assert.deepEqual(readLegacyPaperRecents(storage,[doc],null),{status:'ready',recents:[{file:doc.id,at:5}]});
 let count=0;assert.equal(readLegacyPaperRecents({getItem(k){return k===ownerKey?null:++count===1?list:'[]';}},[doc],null).status,'changed');
});

test('guest snippet and worksheet answers stay separate from each other and the original paper',async()=>{
 const values=new Map();
 const service=createGuestPaperService({getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)},'preview:lc');
 const snippet={...doc,subjectId:'maths',generated:true,id:'lc/maths/2026/bank-'+'a'.repeat(24)+'.pdf'};
 const sheet={...snippet,id:'lc/maths/2026/bank-'+'a'.repeat(64)+'.pdf'};
 const initial=await service.read(snippet);
 assert.equal(initial.baseline.status,'absent');
 assert.equal((await service.save(snippet,initial.baseline,JSON.parse(raw))).status,'saved');
 assert.equal((await service.read(sheet)).baseline.status,'absent');
 assert.equal((await service.read(doc)).baseline.status,'absent');
 assert.equal((await service.read({...snippet,subjectId:'english'})).status,'unavailable');
 assert.equal((await service.read({...snippet,id:doc.id})).status,'unavailable');
});
