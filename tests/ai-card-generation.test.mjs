import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeGeneratedCards,generationPrompt} from '../preview/src/features/flashcards/ai-card-generation.ts';
import {applyFlashcardCommand} from '../preview/src/features/flashcards/flashcard-commands.ts';
test('AI suggestions are bounded, plain card fields only, and require explicit import',()=>{
 assert.equal(decodeGeneratedCards({cards:[{front:'',back:'x'}]}),undefined);
 assert.equal(decodeGeneratedCards({cards:Array(41).fill({front:'a',back:'b'})}),undefined);
 assert.deepEqual(decodeGeneratedCards({cards:[]}),[]);
 const cards=decodeGeneratedCards({cards:[{id:'foreign',front:' A ',back:' B ',type:'graph'}]});
 assert.deepEqual(cards,[{front:'A',back:'B'}]);
 assert.equal(generationPrompt('',false,10),null);
 assert.ok(generationPrompt('',true,10));
 const base={settings:{},flashcardDecks:[{id:'d',isPrivate:true,topic:'Maths',cards:[]}]};
 const result=applyFlashcardCommand(base,{kind:'import-reviewed',deckId:'d',cards});
 assert.equal(result.snapshot.flashcardDecks[0].cards[0].front,'A');
 assert.notEqual(result.snapshot.flashcardDecks[0].cards[0].id,'foreign');
 assert.equal(base.flashcardDecks[0].cards.length,0);
 assert.ok(applyFlashcardCommand(base,{kind:'import-reviewed',deckId:'d',cards:[{front:'A',back:''}]}).error);
});
