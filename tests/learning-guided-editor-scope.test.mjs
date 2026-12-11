import assert from 'node:assert/strict';
import test from 'node:test';
import {applyClassCoverage,readClassCoverage,deckCoverageStamp,embeddedDeckAllowed} from '../preview/src/features/learning/class-coverage.ts';
import {guidedEditorAllowed,guidedEditorDecks,applyGuidedFlashcardCommand,confirmGuidedDeckScope} from '../preview/src/features/learning/guided-editor-scope.ts';
const fixture=()=>({settings:{},subjects:[{id:'p',name:'Physics',active:true},{id:'m',name:'Maths',active:true}],flashcardDecks:[{id:'d',subjectId:'p',topic:'Motion',isPrivate:true,cards:[{id:'c',front:'Define speed',back:'Distance per unit time'}]},{id:'other',subjectId:'m',topic:'Maths',isPrivate:true,cards:[{id:'mc',front:'Square two',back:'4'}]},{id:'public',subjectId:'p',topic:'Shared',isPrivate:false,cards:[{id:'pc',front:'Force',back:'Mass times acceleration'}]}]});
function setup(){
 let s=fixture();
 s=applyClassCoverage(s,{kind:'add-learning-chapter',subjectId:'p',book:'Physics',edition:'2025',title:'Motion',sections:['Speed','Acceleration']}).snapshot;
 const c=readClassCoverage(s).chapters[0];
 s=applyClassCoverage(s,{kind:'set-learning-section',chapterId:c.id,sectionId:c.sections[0].id,status:'in-progress'}).snapshot;
 return {s,c,scope:{subjectId:'p',kind:'flashcard-create',chapterId:c.id,sectionId:c.sections[0].id}};
}
test('guided creation uses existing private editor and cannot edit another subject or delete a deck',()=>{
 const {s,c,scope}=setup();
 assert.equal(guidedEditorAllowed(s,scope),true);
 assert.deepEqual(guidedEditorDecks(s,scope).map(d=>d.raw.id),['d']);
 assert.ok(applyGuidedFlashcardCommand(s,scope,{kind:'create-deck',topic:'New',subjectId:'m',front:'Q',back:'A'}).error);
 assert.ok(applyGuidedFlashcardCommand(s,scope,{kind:'save-card',deckId:'other',cardId:'mc',front:'Changed',back:'Changed'}).error);
 assert.ok(applyGuidedFlashcardCommand(s,scope,{kind:'delete-deck',deckId:'d'}).error);
 assert.ok(applyGuidedFlashcardCommand(s,scope,{kind:'save-card',deckId:'public',front:'Q',back:'A'}).error);
 const created=applyGuidedFlashcardCommand(s,scope,{kind:'create-deck',topic:'Speed',subjectId:'p',front:'Speed units?',back:'m/s'});
 assert.ok(created.snapshot,created.error);assert.equal(created.snapshot.flashcardDecks.length,4);assert.equal(s.flashcardDecks.length,3);
 assert.equal(embeddedDeckAllowed(created.snapshot,created.snapshot.flashcardDecks.at(-1).id,'p'),false);
 const unseen={...scope,sectionId:c.sections[1].id};
 assert.equal(guidedEditorAllowed(s,unseen),false);
 assert.ok(applyGuidedFlashcardCommand(s,unseen,{kind:'create-deck',subjectId:'p',topic:'Acceleration',front:'Q',back:'A'}).error);
});
test('audit is restricted to the selected deck and confirmation checks the exact current content',()=>{
 const {s,c,scope}=setup(),audit={subjectId:'p',kind:'flashcard-audit',deckId:'d'};
 const request={deckId:'d',chapterId:c.id,sectionIds:[scope.sectionId],stamp:deckCoverageStamp(s.flashcardDecks[0]),reviewed:true};
 assert.ok(applyGuidedFlashcardCommand(s,audit,{kind:'create-deck',subjectId:'p',topic:'Duplicate',front:'Q',back:'A'}).error);
 assert.ok(confirmGuidedDeckScope(s,scope,{...request,sectionIds:[c.sections[1].id]}).error);
 assert.ok(confirmGuidedDeckScope(s,audit,{...request,reviewed:false}).error);
 const linked=confirmGuidedDeckScope(s,audit,request);
 assert.ok(linked.snapshot,linked.error);
 assert.equal(embeddedDeckAllowed(linked.snapshot,'d','p'),false);
 const covered=applyClassCoverage(linked.snapshot,{kind:'set-learning-section',chapterId:c.id,sectionId:scope.sectionId,status:'covered'}).snapshot;
 assert.equal(embeddedDeckAllowed(covered,'d','p'),true);
 const edited=applyGuidedFlashcardCommand(covered,audit,{kind:'save-card',deckId:'d',cardId:'c',front:'Define speed',back:'Distance travelled per unit time'});
 assert.ok(edited.snapshot,edited.error);
 assert.equal(embeddedDeckAllowed(edited.snapshot,'d','p'),false);
 assert.ok(confirmGuidedDeckScope(edited.snapshot,audit,request).error);
 const confirmed=confirmGuidedDeckScope(edited.snapshot,audit,{...request,stamp:deckCoverageStamp(edited.snapshot.flashcardDecks[0])});
 assert.ok(confirmed.snapshot,confirmed.error);
 assert.equal(embeddedDeckAllowed(confirmed.snapshot,'d','p'),true);
 assert.deepEqual(confirmed.snapshot.flashcardDecks[1],s.flashcardDecks[1]);
});
