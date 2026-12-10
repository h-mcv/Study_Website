import test from 'node:test';
import assert from 'node:assert/strict';
import {readDeckDiagram,mergeDeckDiagram,correctDiagramLabel} from '../preview/src/features/flashcards/deck-diagram.ts';
import {applyFlashcardCommand} from '../preview/src/features/flashcards/flashcard-commands.ts';
import {readStudyDecks} from '../preview/src/features/flashcards/backup-decks.ts';
import {readEditorDraft,emptyEditorValues} from '../preview/src/features/flashcards/editor-draft-store.ts';
const image='data:image/png;base64,iVBORw0KGgo=';
const diagram={imageDataUrl:image,points:[{id:'p',x:25,y:75,label:'Cell',legacy:42}],custom:'retain'};
const base=()=>({settings:{},flashcardDecks:[{id:'d',topic:'Biology',isPrivate:true,cards:[{id:'c',front:'Cell',back:'Unit of life'}],diagram}],other:{keep:true}});
test('legacy diagram edits preserve image, point identity, original metadata and unrelated data',()=>{
 const before=base(),parsed=readDeckDiagram(diagram);
 assert.equal(parsed.points[0].label,'Cell');
 const next={...parsed,points:[{id:'p',x:20,y:80,label:'Nucleus'},{id:'q',x:10,y:15,label:'Membrane'}]};
 const r=applyFlashcardCommand(before,{kind:'save-diagram',deckId:'d',diagram:next});
 assert.ok(r.snapshot,r.error);assert.deepEqual(r.snapshot.flashcardDecks[0].diagram.points[0],{id:'p',x:20,y:80,label:'Nucleus',legacy:42});
 assert.equal(r.snapshot.flashcardDecks[0].diagram.custom,'retain');assert.deepEqual(r.snapshot.flashcardDecks[0].cards,before.flashcardDecks[0].cards);
 assert.equal(before.flashcardDecks[0].diagram.points[0].x,25);
 assert.deepEqual(readStudyDecks(r.snapshot).decks[0].diagram,next);
 assert.ok(correctDiagramLabel(' Nucleus ','nucleus'));assert.equal(correctDiagramLabel('Nucleus','other'),false);
});
test('unsafe image, invalid point, damaged prior diagram and published deck fail closed',()=>{
 for(const bad of [{...diagram,imageDataUrl:'https://example.test/a.png'},{...diagram,points:[{id:'p',x:101,y:0,label:'x'}]},{...diagram,points:[diagram.points[0],diagram.points[0]]}]){
  assert.equal(readDeckDiagram(bad),null);assert.ok(applyFlashcardCommand(base(),{kind:'save-diagram',deckId:'d',diagram:bad}).error);
 }
 const damaged=base();damaged.flashcardDecks[0].diagram={imageDataUrl:image,points:'broken'};
 assert.equal(mergeDeckDiagram(damaged.flashcardDecks[0].diagram,diagram),null);
 assert.ok(applyFlashcardCommand(damaged,{kind:'save-diagram',deckId:'d',diagram}).error);
 const published=base();published.settings.communityPublishedIds=['d'];assert.ok(applyFlashcardCommand(published,{kind:'save-diagram',deckId:'d',diagram}).error);
});
test('diagram draft uses existing owner, brand and revision-bound recovery format',()=>{
 const record={version:1,id:'11111111-1111-4111-8111-111111111111',owner:'fixture',brand:'lc',deckId:'d',deckStamp:null,editor:{kind:'diagram',revision:'r1'},values:{...emptyEditorValues(),fields:{diagram:JSON.stringify(readDeckDiagram(diagram))}},savedAt:1};
 const json=JSON.stringify(record);assert.ok(readEditorDraft(json,'fixture','lc'));assert.equal(readEditorDraft(json,'other','lc'),null);assert.equal(readEditorDraft(json,'fixture','jc'),null);
 record.values.fields.diagram='{"imageDataUrl":"https://example.test/","points":[]}';assert.equal(readEditorDraft(JSON.stringify(record),'fixture','lc'),null);
});
