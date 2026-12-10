import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createEditorDraftStore,readEditorDraft,emptyEditorValues,editorDeckStamp} from '../preview/src/features/flashcards/editor-draft-store.ts';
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
