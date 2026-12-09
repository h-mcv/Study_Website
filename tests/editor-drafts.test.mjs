import test from 'node:test';
import assert from 'node:assert/strict';
import {createEditorDraftStore} from '../preview/src/features/flashcards/editor-drafts.ts';
test('drafts are owner scoped and stale writers cannot overwrite or remove newer work',()=>{
 const values=new Map(),storage={get length(){return values.size;},key:i=>[...values.keys()][i]??null,getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const a=createEditorDraftStore(storage,'a'),b=createEditorDraftStore(storage,'b');
 const draft={owner:'a',id:'d',deckId:'deck',editor:{kind:'card',revision:'r1'},savedAt:1,fields:{front:'Unfinished'},format:'term',additions:[],recordingPending:false};
 const first=a.put(draft,null);assert.ok(first);assert.equal(b.list().drafts.length,0);assert.equal(b.put(draft,null),null);
 const second=a.put({...draft,fields:{front:'Updated'}},first);assert.ok(second);assert.equal(a.put(draft,first),null);assert.equal(a.remove('d',first),false);assert.equal(a.list().drafts[0].draft.fields.front,'Updated');
 assert.equal(a.remove('d',second),true);assert.equal(a.list().drafts.length,0);
});
