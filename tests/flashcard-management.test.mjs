import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePastedCards} from '../preview/src/features/flashcards/paste-cards.ts';
import {applyFlashcardCommand} from '../preview/src/features/flashcards/flashcard-commands.ts';
const deck={id:'d',topic:'Algebra',subjectId:'m',isPrivate:true,cards:[{id:'a',front:'Old',back:'Answer'}],_syncUpdatedAt:Date.now()+1000};
const snapshot={settings:{},subjects:[{id:'m'}],flashcardDecks:[deck],flashcardFolders:[{id:'f',deckIds:['d','other']}],flashcardLearning:{reviewHistory:[{id:'historic'}]}};
test('legacy paste separators, invalid lines and bounds',()=>{
 assert.deepEqual(parsePastedCards('A\tB\nC - D\nE: F').cards,[{front:'A',back:'B'},{front:'C',back:'D'},{front:'E',back:'F'}]);
 assert.deepEqual(parsePastedCards('A\tB\nbad').invalid,[2]);
 assert.equal(parsePastedCards('a:b\n'.repeat(201)).tooLarge,true);
});
test('bulk import is atomic and keeps original cards and history',()=>{
 assert.ok(applyFlashcardCommand(snapshot,{kind:'paste-cards',deckId:'d',input:'A:B\nbad'}).error);
 const next=applyFlashcardCommand(snapshot,{kind:'paste-cards',deckId:'d',input:'A:B\nC:D'}).snapshot;
 assert.equal(next.flashcardDecks[0].cards.length,3);assert.deepEqual(next.flashcardDecks[0].cards[0],deck.cards[0]);
 assert.deepEqual(next.flashcardLearning,snapshot.flashcardLearning);assert.equal(deck.cards.length,1);
});
test('private deletion uses monotonic tombstone and removes folder membership without clearing history',()=>{
 const card=applyFlashcardCommand(snapshot,{kind:'delete-card',deckId:'d',cardId:'a'}).snapshot;
 assert.equal(card.flashcardDecks[0].cards.length,0);
 const deleted=applyFlashcardCommand(snapshot,{kind:'delete-deck',deckId:'d'}).snapshot;
 assert.equal(deleted.flashcardDecks.length,0);assert.ok(deleted.flashcardDeckTombstones.d>deck._syncUpdatedAt);
 assert.deepEqual(deleted.flashcardFolders[0].deckIds,['other']);assert.deepEqual(deleted.flashcardLearning,snapshot.flashcardLearning);
 assert.ok(applyFlashcardCommand({...snapshot,settings:{communityPublishedIds:['d']}},{kind:'delete-deck',deckId:'d'}).error);
 assert.ok(applyFlashcardCommand({...snapshot,flashcardFolders:[{}]},{kind:'delete-deck',deckId:'d'}).error);
});

test('folder membership, rename and removal preserve decks and unrelated metadata',()=>{
 const original={...snapshot,flashcardFolders:[]};
 const created=applyFlashcardCommand(original,{kind:'create-folder',subjectId:'m',name:'Revision'}).snapshot;
 const id=created.flashcardFolders[0].id;
 const assigned=applyFlashcardCommand(created,{kind:'assign-folder',deckId:'d',folderId:id}).snapshot;
 assert.deepEqual(assigned.flashcardFolders[0].deckIds,['d']);
 const renamed=applyFlashcardCommand(assigned,{kind:'rename-folder',folderId:id,name:'Mocks'}).snapshot;
 assert.equal(renamed.flashcardFolders[0].name,'Mocks');
 const removed=applyFlashcardCommand(renamed,{kind:'delete-folder',folderId:id}).snapshot;
 assert.equal(removed.flashcardFolders.length,0);assert.deepEqual(removed.flashcardDecks,original.flashcardDecks);
 assert.ok(applyFlashcardCommand(created,{kind:'assign-folder',deckId:'d',folderId:'invalid'}).error);
});
test('removing sections unassigns card placement instead of deleting cards',()=>{
 const base={...snapshot,flashcardDecks:[{...deck,sections:[{id:'s',name:'A',subs:[{id:'sub',name:'B'}]}],cards:[{...deck.cards[0],secId:'s',subId:'sub'}]}]};
 const sub=applyFlashcardCommand(base,{kind:'delete-section',deckId:'d',sectionId:'s',subId:'sub'}).snapshot;
 assert.equal(sub.flashcardDecks[0].cards[0].secId,'s');assert.equal(sub.flashcardDecks[0].cards[0].subId,undefined);
 const removed=applyFlashcardCommand(sub,{kind:'delete-section',deckId:'d',sectionId:'s'}).snapshot;
 assert.deepEqual(removed.flashcardDecks[0].cards,deck.cards);assert.deepEqual(removed.flashcardDecks[0].sections,[]);
});
