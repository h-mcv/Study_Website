import test from 'node:test';
import assert from 'node:assert/strict';
import {generatedDraftStore,readGeneratedDraft} from '../preview/src/features/flashcards/generated-draft-store.ts';
const values={subject:'m',deckId:'d',topic:'Algebra',notes:'Original notes',format:'mixed',count:'10',cards:[{format:'list',front:'',back:'Incomplete edit',include:false}],outline:'Outline',notices:['Review source'],baseline:'rev-1',hadImages:true};
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
test('AI draft restores incomplete edits without publishing or retaining source images',()=>{
 const storage=memory(),store=generatedDraftStore(storage,'owner','lc');const raw=store.put(values,null,123);
 assert.ok(raw);assert.deepEqual(store.read().draft.values,values);assert.equal(store.read().draft.savedAt,123);
 assert.equal(generatedDraftStore(storage,'other','lc').read().draft,null);assert.equal(generatedDraftStore(storage,'owner','jc').read().draft,null);
 assert.equal(readGeneratedDraft(raw,'other','lc'),null);assert.equal(readGeneratedDraft(raw,'owner','jc'),null);
});
test('AI drafts refuse stale overwrite or deletion and validate bounds',()=>{
 const storage=memory(),store=generatedDraftStore(storage,'owner','lc');const first=store.put(values,null,123);
 const second=store.put({...values,notes:'Newer notes'},first,124);assert.ok(second);
 assert.equal(store.put(values,first),null);assert.equal(store.remove(first),false);
 assert.equal(store.put({...values,cards:Array(41).fill(values.cards[0])},second),null);
 assert.equal(store.put({...values,baseline:''},second),null);assert.equal(store.read().draft.values.notes,'Newer notes');
 assert.equal(store.remove(second),true);assert.equal(store.read().raw,null);
});
test('unreadable storage and malformed payload never become an automatic save',()=>{
 const store=generatedDraftStore({getItem(){throw Error('disabled')},setItem(){throw Error('disabled')},removeItem(){throw Error('disabled')}},'owner','lc');
 assert.equal(store.read().available,false);assert.equal(store.put(values,null),null);
 assert.equal(readGeneratedDraft('{"version":1}', 'owner','lc'),null);
});
