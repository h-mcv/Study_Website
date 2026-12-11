import test from 'node:test';
import assert from 'node:assert/strict';
import {applyManualBatch,readManualRows} from '../preview/src/features/flashcards/manual-batch.ts';
const base={settings:{},subjects:[{id:'m',name:'Maths'}],flashcardDecks:[]};
const term={key:'a',format:'term',front:'Q',back:'A',ordered:false};
const list={key:'b',format:'list',front:'Steps',back:'First\nSecond',ordered:true};
test('manual batches create several structured cards atomically',()=>{
 const result=applyManualBatch(base,{subjectId:'m',topic:'Algebra'},[term,list]);
 assert.ok(result.snapshot);const deck=result.snapshot.flashcardDecks[0];assert.equal(deck.cards.length,2);assert.equal(deck.cards[1].data.ordered,true);assert.equal(base.flashcardDecks.length,0);
 assert.ok(applyManualBatch(base,{subjectId:'m',topic:'Algebra'},[term,{...list,back:'One'}]).error);
 assert.equal(base.flashcardDecks.length,0);
});
test('editing existing cards keeps ids, metadata, position and unselected cards; append is in row order',()=>{
 const created=applyManualBatch(base,{subjectId:'m',topic:'Algebra'},[term,list]).snapshot;
 const deck=created.flashcardDecks[0];deck.cards[0].custom='original';deck.cards[0].secId='s';
 const result=applyManualBatch(created,{deckId:deck.id},[{...term,cardId:deck.cards[0].id,back:'Revised'},{...term,key:'c',front:'New'}]);
 const next=result.snapshot.flashcardDecks[0];assert.equal(next.cards[0].id,deck.cards[0].id);assert.equal(next.cards[0].custom,'original');assert.equal(next.cards[0].secId,'s');assert.equal(next.cards[0].back,'Revised');assert.deepEqual(next.cards[1],deck.cards[1]);assert.equal(next.cards[2].front,'New');assert.equal(deck.cards[0].back,'A');
 assert.ok(applyManualBatch(created,{deckId:deck.id},[{...term,cardId:'missing'}]).error);
 assert.ok(applyManualBatch({...created,settings:{communityPublishedIds:[deck.id]}},{deckId:deck.id},[term]).error);
});
test('drafts retain unfinished text and refuse duplicated identities or unsupported formats',()=>{
 const incomplete={...term,front:'',back:''};assert.deepEqual(readManualRows(JSON.stringify([incomplete])),[incomplete]);
 assert.equal(readManualRows(JSON.stringify([term,term])),null);
 assert.equal(readManualRows(JSON.stringify([{...term,format:'graph'}])),null);
});
