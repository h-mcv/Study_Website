import test from 'node:test';
import assert from 'node:assert/strict';
import {planMissingSharedCards,appendMissingSharedCards} from '../preview/src/features/flashcards/shared-copy-merge.ts';

const deck={id:'deck-a',topic:'Arithmetic',subjectId:'maths',isPrivate:true,_syncUpdatedAt:10,cards:[{id:'a',front:'Two plus two',back:'Four'},{id:'b',front:'Conflicting',back:'New answer'}],aiQuiz:{keep:true}};
const account={settings:{},subjects:[{id:'maths'}],flashcardDecks:[deck],flashcardLearning:{reviewHistory:[{id:'historic'}]}};
const source={cards:[{front:'  TWO plus two ',back:'Four'},{front:'Conflicting',back:'Old answer'},{front:'Missing',back:'Recovered'},{front:'Duplicate',back:'1'},{front:'Duplicate',back:'2'},{id:'a',front:'Older prompt',back:'Older answer'}]};
test('append-only recovery adds unambiguous missing cards without replacing existing IDs, answers or history',()=>{
 const plan=planMissingSharedCards(account,'deck-a',source);
 assert.deepEqual(plan.additions.map(c=>c.front),['Missing']);
 const result=appendMissingSharedCards(account,'deck-a',source,20);
 const updated=result.snapshot.flashcardDecks[0];
 assert.deepEqual(updated.cards.slice(0,2),deck.cards);
 assert.equal(updated.cards[2].front,'Missing');
 assert.equal(updated.cards[2].back,'Recovered');
 assert.ok(updated.cards[2].id);
 assert.equal(updated._syncUpdatedAt,20);
 assert.deepEqual(updated.aiQuiz,deck.aiQuiz);
 assert.deepEqual(result.snapshot.flashcardLearning,account.flashcardLearning);
 assert.equal(account.flashcardDecks[0].cards.length,2);
 assert.ok(appendMissingSharedCards(result.snapshot,'deck-a',source).error);
});
test('public, deleted, damaged and ambiguous targets cannot be changed',()=>{
 for(const bad of [{...account,flashcardDecks:[{...deck,isPrivate:false}]},
 {...account,settings:{communityPublishedIds:['deck-a']}},
 {...account,flashcardDeckTombstones:{'deck-a':1}},
 {...account,flashcardDecks:[deck,deck]},
 {...account,flashcardDecks:[{...deck,_flashcardCardsMissing:true}]}]){
   assert.equal(planMissingSharedCards(bad,'deck-a',source),null);
   assert.ok(appendMissingSharedCards(bad,'deck-a',source).error);
 }
 assert.equal(planMissingSharedCards(account,null,source),null);
 assert.equal(planMissingSharedCards(account,'deck-a',{cards:[{front:'Bad',back:'Answer',backHtml:'<b>Answer</b>'}]}),null);
});
