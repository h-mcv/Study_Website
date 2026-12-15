import test from 'node:test';
import assert from 'node:assert/strict';
import {validateQuestionMark} from '../preview/src/features/papers/verified-question-mark.mjs';
const rubric={version:'fixture-v1',max:6,criteria:[{id:'a',label:'method',max:6,allowedAwards:[0,2,4,6],schemeExcerpt:'approved scale'}]};
const answer={kind:'text',text:'working'};
const proposal={status:'ready',points:[{id:'a',awarded:4,feedback:'partial credit',answerExcerpt:'working'}]};
test('accept the reviewed scale and compute the total from evidence',()=>{
 assert.equal(validateQuestionMark(rubric,answer,proposal).earned,4);
 assert.equal(validateQuestionMark(rubric,answer,proposal).points[0].schemeExcerpt,'approved scale');
});
test('refuse marks outside the scale and fabricated quotations',()=>{
 assert.throws(()=>validateQuestionMark(rubric,answer,{...proposal,points:[{...proposal.points[0],awarded:3}]}));
 assert.throws(()=>validateQuestionMark(rubric,answer,{...proposal,points:[{...proposal.points[0],answerExcerpt:'invented'}]}));
});
test('keep unclear work pending and deliberately blank work at zero',()=>{
 assert.equal(validateQuestionMark(rubric,answer,{status:'review'}).status,'review');
 assert.equal(validateQuestionMark(rubric,{kind:'blank',text:''},null).earned,0);
 assert.throws(()=>validateQuestionMark(rubric,{kind:'blank',text:'not blank'},null));
});
test('visual marks are explicitly provisional',()=>{
 assert.equal(validateQuestionMark(rubric,{kind:'image',text:''},proposal).visualEvidenceUnverified,true);
});
