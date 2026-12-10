import test from 'node:test';
import assert from 'node:assert/strict';
import {curriculumTransitions,resolveCurriculum} from '../preview/src/data/curriculum-cohorts.ts';
test('official cohort boundaries distinguish last legacy and first revised cohorts',()=>{
 for(const t of curriculumTransitions){
  assert.equal(t.firstRevisedExamYear,t.introductionYear+2);
  assert.equal(t.lastLegacyExamYear+1,t.firstRevisedExamYear);
  assert.equal(t.verifiedAt,'2026-12-10');
  assert.match(t.sourceUrl,/^https:\/\/www\.curriculumonline\.ie\//);
  const old=resolveCurriculum('lc',t.subjectId,t.lastLegacyExamYear);
  const next=resolveCurriculum('lc',t.subjectId,t.firstRevisedExamYear);
  assert.equal(old.status,'last-legacy-cohort');assert.equal(next.status,'first-revised-cohort');
  assert.notEqual(old.versionId,next.versionId);
  assert.equal(resolveCurriculum('lc',t.subjectId,t.lastLegacyExamYear-1).versionId,null);
  assert.equal(resolveCurriculum('lc',t.subjectId,2029).versionId,null);
 }
 assert.equal(new Set(curriculumTransitions.map(t=>t.subjectId)).size,curriculumTransitions.length);
});
test('unknown, later, invalid and wrong-cycle data never select an unverified version',()=>{
 assert.equal(resolveCurriculum('lc','lc-physics',2028).status,'expected-revised-cohort');
 assert.equal(resolveCurriculum('lc','lc-physics',2028).versionId,null);
 for(const year of ['2027',null,NaN,Infinity,2027.5,2201]){
  const result=resolveCurriculum('lc','lc-physics',year);assert.equal(result.examYear,null);assert.equal(result.versionId,null);
 }
 assert.equal(resolveCurriculum('jc','lc-physics',2027).status,'unverified');
 assert.equal(resolveCurriculum('lc','lc-mathematics',2027).status,'unverified');
 assert.equal(resolveCurriculum('lc','lc-mathematics',2027).transition,null);
});
