import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {setupCheckpoint,setupTourPages} from '../preview/src/features/account/setup-assistant.ts';

test('Sparky resumes at the class or sleep checkpoint using the saved event types',()=>{
 const status=events=>setupCheckpoint({settings:{},events});
 assert.equal(status(undefined),'need-classes');
 assert.equal(status({type:'class'}),'need-classes');
 assert.equal(status([null,{type:'sleep'}]),'need-classes');
 assert.equal(status([null,{type:'class'},{type:'study'}]),'need-sleep');
 assert.equal(status([{type:'sleep'},{type:'class'}]),'setup-good');
});

test('the setup page tour retains the original navigation order',()=>{
 assert.deepEqual(setupTourPages.map(step=>step.path),['/','/timetable','/classes','/tests-and-exams','/study','/tasks']);
});
