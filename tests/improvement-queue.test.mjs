import test from 'node:test';
import assert from 'node:assert/strict';
import {validImprovementRequest,improvementSurface,submitImprovementRequest,installImprovementReporter,improvementReporterReady,reportImprovementError} from '../preview/src/data/improvement-queue.ts';
test('validates input and fails closed before a verified account is connected',async()=>{
 assert.equal(improvementSurface('/Study_Website/maths-helper/'),'maths-helper');
 assert.equal(improvementSurface('/private/student-name/'),'other');
 assert.equal(validImprovementRequest({kind:'course_research',area:'course',course_code:'DN670'}),true);
 assert.equal(validImprovementRequest({kind:'course_research',area:'course',course_code:'../x'}),false);
 assert.equal(validImprovementRequest({kind:'feature',area:'dashboard',detail:'short'}),false);
 assert.equal(await submitImprovementRequest({kind:'feature',area:'dashboard',detail:'A useful feature idea'}),'sign-in');
});
test('submits metadata only, suppresses repeated errors, and stops on account switch',async()=>{
 const original=globalThis.window;
 const eventTarget=new EventTarget();
 globalThis.window=eventTarget;
 let snapshot={status:'account',accountId:'test-owner'};
 const rows=[];
 const client={from(table){assert.equal(table,'study_improvement_queue');return {async insert(row){rows.push(row);return {error:null};}};}};
 const session={getSnapshot:()=>snapshot,subscribe:()=>()=>{}};
 const cleanup=installImprovementReporter(client,session,'test-owner');
 try{
  assert.equal(improvementReporterReady(),true);
  assert.equal(await submitImprovementRequest({kind:'course_research',area:'course',course_code:'DN670'}),'submitted');
  reportImprovementError('ai','invalid-response');reportImprovementError('ai','invalid-response');
  eventTarget.dispatchEvent(new Event('error'));
  assert.deepEqual(rows,[{kind:'course_research',area:'course',course_code:'DN670',surface:'other'},{kind:'error',area:'ai',signal:'invalid-response',surface:'other'},{kind:'error',area:'runtime',signal:'runtime-error',surface:'other'}]);
  snapshot={status:'account',accountId:'other'};
  assert.equal(await submitImprovementRequest({kind:'feature',area:'dashboard',detail:'A different feature request'}),'sign-in');
  assert.equal(rows.length,3);
 }finally{cleanup();if(original===undefined)delete globalThis.window;else globalThis.window=original;}
 assert.equal(improvementReporterReady(),false);
});
