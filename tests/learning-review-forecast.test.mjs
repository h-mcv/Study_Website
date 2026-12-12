import assert from 'node:assert/strict';
import test from 'node:test';
import {DAY} from '../preview/src/features/learning/engine.ts';
import {fsrsReview,fsrsProposedDue} from '../preview/src/features/learning/fsrs-memory.ts';
import {forecastReviews,forecastFromMemory} from '../preview/src/features/learning/review-forecast.ts';
const now=1800000000000;
const memory=fsrsReview(null,3,now-7*DAY);
const item={id:'q',memory,dueAt:fsrsProposedDue(memory),minutes:2};
test('repeat review forecast is deterministic, read-only and accounts for future reviews',()=>{
 const before=structuredClone(item);
 const result=forecastReviews([item],now,20);
 assert.deepEqual(result,forecastReviews([item],now,20));
 assert.equal(result.days.length,14);
 assert.equal(result.modelled,1);
 assert.ok(result.days[0].expectedMinutes>=2);
 assert.ok(result.days.slice(1).some(d=>d.expectedReviews>0));
 assert.ok(result.total>=2);
 assert.deepEqual(item,before);
 assert.equal(result.forecastComplete,false);
});
test('hypothetical new content includes acquisition time and later reviews without mutation',()=>{
 const result=forecastReviews([],now,1,20);
 assert.equal(result.days[0].expectedMinutes,40);
 assert.ok(result.days.slice(1).some(d=>d.newReviews>0));
 assert.ok(result.total>40);
 assert.equal(result.fitsReserve,false);
 assert.equal(result.newCount,20);
});
test('invalid inputs do not produce a misleading forecast',()=>{
 assert.equal(forecastReviews([item,item],now,20),null);
 assert.equal(forecastReviews([{...item,memory:{...memory,version:'unknown'}}],now,20),null);
 assert.equal(forecastReviews([{...item,minutes:0}],now,20),null);
 assert.equal(forecastReviews([],now,0),null);
 assert.equal(forecastReviews([],now,20,101),null);
 assert.equal(forecastReviews([],now,20,0).total,0);
});

test('shadow forecast respects projected question-specific timing rather than a fixed two-minute cost',()=>{
 const row={id:'q',label:'Recall',memory,proposedDue:item.dueAt,existingDue:item.dueAt,observations:1,recall:.8};
 const short=forecastFromMemory([{...row,minutes:1}],now,20,0),long=forecastFromMemory([{...row,minutes:3}],now,20,0);
 assert.ok(short.total>0);
 assert.ok(Math.abs(long.total-short.total*3)<1e-8);
 assert.deepEqual(short.days.map(d=>d.expectedReviews),long.days.map(d=>d.expectedReviews));
});
