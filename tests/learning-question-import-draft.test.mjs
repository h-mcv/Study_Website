import assert from 'node:assert/strict';
import test from 'node:test';
import {initialQuestionDraft,questionDraftHasContent,questionDraftIdentity,questionDraftKey,decodeQuestionDraft,inspectQuestionDraft,writeQuestionDraft,clearQuestionDraft,checkQuestionDraft} from '../preview/src/features/learning/question-import-draft.ts';
const material={id:'source',subjectId:'p',kind:'school-exam',createdAt:100,title:'Test',edition:'2025',permission:'private-authorised'};
const owner=questionDraftIdentity('lc:account-one',material);
const draft={...initialQuestionDraft(),reference:'Q2',prompt:'Question',solution:'Answer',workings:'Student workings',sections:['one','old'],minutes:'',max:'10',earned:'7',losses:[{category:'slip',marks:3,description:'Wrong sign'}]};
const storage=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k),map};};
test('single-question recovery keeps incomplete edits and strips confirmation and file metadata',()=>{
 const s=storage();assert.equal(questionDraftHasContent(initialQuestionDraft()),false);
 assert.equal(writeQuestionDraft(s,owner,{...draft,reviewed:true,file:{name:'private.pdf'},suggestion:'private'}),true);
 const read=inspectQuestionDraft(s,owner);
 assert.equal(read.status,'ready');assert.deepEqual(read.value,draft);
 assert.equal(read.value.reviewed,undefined);assert.equal(read.value.file,undefined);
 assert.equal(inspectQuestionDraft(s,{...owner,subjectId:'different'}).status,'unreadable');
 assert.equal(inspectQuestionDraft(s,{...owner,ownerKey:'jc:account-one'}).status,'empty');
 assert.equal(writeQuestionDraft(s,owner,initialQuestionDraft()),true);assert.equal(inspectQuestionDraft(s,owner).status,'empty');
 assert.equal(writeQuestionDraft(s,owner,draft),true);
 const key=questionDraftKey(owner.ownerKey,owner.materialId),before=s.getItem(key);
 assert.equal(writeQuestionDraft(s,owner,{...draft,prompt:'x'.repeat(6001)}),false);assert.equal(s.getItem(key),before);
 assert.equal(clearQuestionDraft(s,owner),true);
});
test('recovery cannot duplicate a saved question or silently accept another subject',()=>{
 assert.equal(checkQuestionDraft(draft,material,[],'Physics'),'ready');
 assert.equal(checkQuestionDraft(draft,material,[{materialId:'source',reference:' q2 ',prompt:'question'}],'Physics'),'already-saved');
 assert.equal(checkQuestionDraft(draft,material,[{materialId:'different',reference:'Q2',prompt:'Question'}],'Physics'),'ready');
 const sec={...material,kind:'sec-paper'},secOwner=questionDraftIdentity('lc:account-one',sec);
 const archive={paperId:'lc/physics/2024/paper.pdf',schemeId:'lc/physics/2024/scheme.pdf',paperPage:4,paperEndPage:5,schemePage:8,schemeEndPage:9,subjectKey:'physics',paperYear:2024};
 const referenceOnly={...initialQuestionDraft(),reference:'Question 2',referenceOnly:true,archive};
 assert.deepEqual(decodeQuestionDraft({version:1,owner:secOwner,draft:referenceOnly},secOwner),referenceOnly);
 assert.equal(checkQuestionDraft(referenceOnly,sec,[],'Maths'),'incompatible');
 assert.equal(checkQuestionDraft(referenceOnly,sec,[{materialId:'different',archive,reference:'Question 2',prompt:'Transcribed question'}],'Physics'),'already-saved');
 assert.equal(decodeQuestionDraft({version:1,owner:secOwner,draft:{...referenceOnly,solution:'Hidden solution'}},secOwner),null);
 assert.equal(decodeQuestionDraft({version:1,owner,draft:{...draft,archive}},owner),null);
});
test('corrupt records are distinguishable from missing storage',()=>{
 const s=storage();s.setItem(questionDraftKey(owner.ownerKey,owner.materialId),'not JSON');
 assert.equal(inspectQuestionDraft(s,owner).status,'unreadable');
 assert.equal(inspectQuestionDraft({getItem(){throw Error('blocked');}},owner).status,'unavailable');
});
