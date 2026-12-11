import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultQuizletOptions,parseQuizletPaste,extractQuizletTable,readQuizletPdf,readReviewedPairs} from '../preview/src/features/flashcards/quizlet-import.ts';
import {applyFlashcardCommand} from '../preview/src/features/flashcards/flashcard-commands.ts';
test('Quizlet exports support custom separators, multiline answers, commas, semicolons and original CRLF tabs',()=>{
 const parse=(text,opts={})=>parseQuizletPaste(text,{...defaultQuizletOptions,...opts});
 assert.deepEqual(parse('A\tB\r\nMore\r\nC\tD').cards,[{front:'A',back:'B\nMore'},{front:'C',back:'D'}]);
 assert.deepEqual(parse('A,B;C,D',{termSep:'comma',rowSep:'semicolon'}).cards,[{front:'A',back:'B'},{front:'C',back:'D'}]);
 assert.deepEqual(parse('A::B\n\nC::D',{termSep:'custom',termCustom:'::',rowSep:'custom'}).cards,[{front:'A',back:'B'},{front:'C',back:'D'}]);
 assert.deepEqual(parse('A — B',{termSep:'auto'}).cards,[{front:'A',back:'B'}]);
 assert.deepEqual(parse('A\tB\nunpaired',{joinOrphans:false}).invalid,[2]);
 assert.deepEqual(parse('\tB\nA\tC').invalid,[1]);
 assert.equal(parse('A::B',{termSep:'custom',termCustom:''}).invalid.length,1);
 assert.ok(parse(Array.from({length:201},(_,i)=>'Q'+i+'\tA').join('\n')).tooLarge);
});
const item=(str,x,y)=>({str,transform:[12,0,0,12,x,y]});
const table=[item('Study set',20,800),item('1',20,700),item('A',50,700),item('Answer',220,700),item('continued',220,685),item('2',20,640),item('B',50,640),item('Other',220,640),item('3',20,580),item('Image-only',50,580)];
test('PDF extraction uses local coordinates and reports unreadable and incomplete rows',async()=>{
 const expected=[{front:'A',back:'Answer\ncontinued'},{front:'B',back:'Other'}];
 assert.deepEqual(extractQuizletTable([table,[]]),{cards:expected,skipped:[3],unreadable:[2],tooLarge:false});
 let destroyed=0,cleaned=0;
 const open=async()=>({numPages:1,getPage:async()=>({getTextContent:async()=>({items:table}),cleanup(){cleaned++;}}),destroy:async()=>{destroyed++;}});
 const result=await readQuizletPdf(new TextEncoder().encode('%PDF-fixture'),new AbortController().signal,open);
 assert.deepEqual(result.cards,expected);assert.equal(destroyed,1);assert.equal(cleaned,1);
});
test('reviewed imports preserve exact IDs and fields, skip duplicates and refuse published or malformed decks',()=>{
 const rows=readReviewedPairs(JSON.stringify([{front:'A',back:'B',include:true},{front:'C',back:'',include:false}]));
 assert.equal(rows.length,2);
 const original={id:'d',isPrivate:true,topic:'Biology',cards:[{id:'original',front:'A',back:'B',other:42}],sections:[{id:'s',name:'Cells',subs:[]}]};
 const before={settings:{},flashcardDecks:[original]};
 const result=applyFlashcardCommand(before,{kind:'import-terms',deckId:'d',cards:[{front:'A',back:'B'},{front:'C',back:'D'}],placement:{sectionId:'s',subId:''}});
 assert.ok(result.snapshot,result.error);assert.deepEqual(result.snapshot.flashcardDecks[0].cards[0],original.cards[0]);
 assert.equal(result.snapshot.flashcardDecks[0].cards[1].secId,'s');assert.equal(original.cards.length,1);
 assert.ok(applyFlashcardCommand({...before,settings:{communityPublishedIds:['d']}},{kind:'import-terms',deckId:'d',cards:[{front:'C',back:'D'}]}).error);
});

test('reviewed Quizlet new-deck batch is atomic, private, deduplicated and subject validated',()=>{
 const snapshot={settings:{},subjects:[{id:'bio',name:'Biology'}],flashcardDecks:[]};
 const command={kind:'create-deck-terms',subjectId:'bio',topic:'Cells',cards:[{front:'A',back:'B'},{front:' A ',back:' B '},{front:'C',back:'D'}]};
 const result=applyFlashcardCommand(snapshot,command);
 assert.ok(result.snapshot,result.error);const deck=result.snapshot.flashcardDecks[0];assert.equal(deck.cards.length,2);assert.equal(deck.isPrivate,true);assert.equal(deck.subjectId,'bio');assert.equal(snapshot.flashcardDecks.length,0);
 assert.ok(applyFlashcardCommand(result.snapshot,command).error);
 assert.ok(applyFlashcardCommand(snapshot,{...command,subjectId:'missing'}).error);
 assert.ok(applyFlashcardCommand(snapshot,{...command,cards:[{front:'x',back:''}]}).error);
});
test('moving an identified deck preserves card/history identities and removes only its previous folder memberships',()=>{
 const deck={id:'d',subjectId:'old',topic:'Cells',isPrivate:true,cards:[{id:'c',front:'A',back:'B',custom:3}],aiQuiz:{questions:[{id:'q',dueAt:100}]}};
 const snapshot={settings:{},subjects:[{id:'old',name:'Old'},{id:'new',name:'New'}],flashcardDecks:[deck],flashcardFolders:[{id:'f',subjectId:'old',name:'Folder',deckIds:['d','other']}],reviewHistory:[{deckId:'d',cardId:'c'}]};
 const command={kind:'move-deck-subject',deckId:'d',subjectId:'new'};
 const result=applyFlashcardCommand(snapshot,command);assert.ok(result.snapshot,result.error);
 assert.equal(result.snapshot.flashcardDecks[0].subjectId,'new');assert.deepEqual(result.snapshot.flashcardDecks[0].cards,deck.cards);assert.deepEqual(result.snapshot.flashcardDecks[0].aiQuiz,deck.aiQuiz);assert.deepEqual(result.snapshot.reviewHistory,snapshot.reviewHistory);assert.deepEqual(result.snapshot.flashcardFolders[0].deckIds,['other']);assert.deepEqual(snapshot.flashcardFolders[0].deckIds,['d','other']);
 assert.ok(applyFlashcardCommand({...snapshot,flashcardDecks:[deck,{...deck,id:'other',subjectId:'new'}]},command).error);
 assert.ok(applyFlashcardCommand({...snapshot,flashcardFolders:'bad'},command).error);
});
