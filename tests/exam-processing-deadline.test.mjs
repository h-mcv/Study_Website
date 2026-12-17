import test from 'node:test';
import assert from 'node:assert/strict';
import {examStage,ExamStageTimeout} from '../preview/src/features/assessments/exam-processing-deadline.ts';
test('a permanently pending operation times out and aborts its child signal',async()=>{
 const parent=new AbortController();let child;
 await assert.rejects(examStage('Rendering page 1',15,parent.signal,signal=>{child=signal;return new Promise(()=>{});}),e=>e instanceof ExamStageTimeout&&e.stage==='Rendering page 1');
 assert.equal(child.aborted,true);assert.equal(parent.signal.aborted,false);
});
test('cancellation ends non-cooperative work and disposes resources returned later',async()=>{
 const parent=new AbortController();let finish,child,disposed;
 const work=examStage('Opening PDF',5000,parent.signal,signal=>{child=signal;return new Promise(resolve=>{finish=resolve;});},value=>{disposed=value;});
 await Promise.resolve();parent.abort();await assert.rejects(work,/Cancelled/);
 assert.equal(child.aborted,true);
 finish('late PDF');await new Promise(resolve=>setTimeout(resolve,0));assert.equal(disposed,'late PDF');
});
test('successful work returns normally and pre-cancelled work never runs',async()=>{
 const parent=new AbortController();let child;
 assert.equal(await examStage('Reading page',1000,parent.signal,async signal=>{child=signal;return 42;}),42);
 assert.equal(child.aborted,false);parent.abort();
 await assert.rejects(examStage('Rendering page',1000,parent.signal,async()=>assert.fail('must not dispatch')),/Cancelled/);
});
