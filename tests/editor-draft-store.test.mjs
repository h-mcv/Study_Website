import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createEditorDraftStore,readEditorDraft,emptyEditorValues,editorDeckStamp,listPriorEditorDrafts,copyPriorEditorDraft} from '../preview/src/features/flashcards/editor-draft-store.ts';
function memory(){
 const map=new Map();
 return {get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
}
const draft={version:1,id:'aabbccdd-1111-2222-3333-444455556666',owner:'a',brand:'lc',deckId:'deck',deckStamp:4,editor:{kind:'card',revision:'rev'},values:{...emptyEditorValues(),fields:{front:'Unfinished',back:''}},savedAt:5};
test('draft storage has exact owner, brand and per-form namespaces and explicit removal',()=>{
 const storage=memory(),first=createEditorDraftStore(storage,'a','lc'),other=createEditorDraftStore(storage,'b','lc'),jc=createEditorDraftStore(storage,'a','jc');
 const raw=first.put(draft,null);
 assert.ok(raw);assert.equal(first.list().records[0].draft.values.fields.front,'Unfinished');
 assert.equal(other.list().records.length,0);assert.equal(jc.list().records.length,0);assert.equal(other.put(draft,null),null);
 assert.equal(first.put({...draft,savedAt:6},null),null);
 const updated=first.put({...draft,savedAt:6},raw);
 assert.ok(updated);assert.equal(first.remove(draft,raw),false);assert.equal(first.remove(draft,updated),true);
 assert.equal(first.list().records.length,0);
});
test('draft validation rejects unexpected fields, wrong account, invalid drawing and wrong schema',()=>{
 const encode=change=>JSON.stringify({...draft,...change});
 assert.equal(readEditorDraft(encode({owner:'b'}),'a','lc'),null);
 assert.equal(readEditorDraft(encode({values:{...draft.values,fields:{secret:'x'}}}),'a','lc'),null);
 assert.equal(readEditorDraft(encode({values:{...draft.values,additions:[{id:'x',t:'bad'}]}}),'a','lc'),null);
 assert.equal(readEditorDraft(encode({editor:{kind:'unknown',revision:'rev'}}),'a','lc'),null);
 assert.equal(editorDeckStamp({_syncUpdatedAt:4}),4);assert.equal(editorDeckStamp({}),null);
});

test('earlier unscoped owner drafts remain unchanged and require an exact revision for a new branded copy',()=>{
 const storage=memory(),key='studylc-react:card-draft:a:old-form';
 const old={id:'old-form',owner:'a',deckId:'deck',editor:{kind:'paste',revision:'rev'},savedAt:5,fields:{paste:'a - b'},format:'term',additions:[],recordingPending:false};
 const raw=JSON.stringify(old);storage.setItem(key,raw);
 storage.setItem('studylc-react:card-draft:b:other',JSON.stringify({...old,id:'other',owner:'b'}));
 assert.equal(listPriorEditorDrafts(storage,'a').records.length,1);
 assert.equal(listPriorEditorDrafts(storage,'b').records.length,1);
 assert.equal(copyPriorEditorDraft(raw,'b','lc','rev',4,draft.id),null);
 assert.equal(copyPriorEditorDraft(raw,'a','lc','new-rev',4,draft.id),null);
 const copied=copyPriorEditorDraft(raw,'a','lc','rev',4,draft.id);
 assert.equal(copied.editor.kind,'import');assert.equal(copied.values.fields.pairs,'a - b');assert.equal(copied.deckStamp,4);
 assert.ok(createEditorDraftStore(storage,'a','lc').put(copied,null));
 assert.equal(storage.getItem(key),raw);
 assert.equal(createEditorDraftStore(storage,'a','jc').list().records.length,0);
});
