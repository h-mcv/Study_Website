import test from 'node:test';
import assert from 'node:assert/strict';
import {curriculumTransitions,resolveCurriculum,curriculumSubjects,findCurriculumSubject,curriculumAssessments,resolveCurriculumAssessment} from '../preview/src/data/curriculum-cohorts.ts';
import {courseSpecs} from '../preview/src/features/classes/course-catalogue.ts';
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
  assert.equal(resolveCurriculum('lc',t.subjectId,2030).versionId,null);
 }
 assert.equal(new Set(curriculumTransitions.map(t=>t.subjectId)).size,curriculumTransitions.length);
 assert.equal(curriculumTransitions.length,12);
});
test('directory covers all archived LC subjects and official JC routes without implying archive applicability',()=>{
 assert.equal(new Set(curriculumSubjects.map(s=>s.id)).size,curriculumSubjects.length);
 for(const spec of courseSpecs){
  const s=curriculumSubjects.find(s=>s.id===spec.id);
  assert.ok(s,spec.id);assert.equal(s.cycle,'lc');assert.ok(s.schedule);
  assert.equal(findCurriculumSubject('lc',spec.name)?.id,s.id);
 }
 assert.equal(findCurriculumSubject('jc','Higher Level Maths')?.id,'jc-mathematics');
 assert.equal(findCurriculumSubject('jc','Spanish')?.officialUrl,'https://www.curriculumonline.ie/junior-cycle/junior-cycle-subjects/modern-foreign-languages/');
 assert.equal(findCurriculumSubject('lc','Mandarin Chinese')?.id,'lc-chinese');
 assert.equal(findCurriculumSubject('jc','Business Studies')?.id,'jc-business');
 assert.equal(findCurriculumSubject('jc','Physics'),null);
 assert.equal(findCurriculumSubject('lc','toString'),null);
});
test('unknown, later, invalid, delayed and wrong-cycle data never select an unverified version',()=>{
 assert.equal(resolveCurriculum('lc','lc-physics',2028).status,'expected-revised-cohort');
 assert.equal(resolveCurriculum('lc','lc-physics',2028).versionId,null);
 for(const year of ['2027',null,NaN,Infinity,2027.5,2201]){
  const result=resolveCurriculum('lc','lc-physics',year);assert.equal(result.examYear,null);assert.equal(result.versionId,null);
 }
 assert.equal(resolveCurriculum('jc','lc-physics',2027).status,'unverified');
 assert.equal(resolveCurriculum('jc','jc-mathematics',2027).versionId,null);
 for(const id of ['lc-mathematics','lc-english','lc-accounting','lc-music','lc-climate-action','lc-hebrew']){
  const r=resolveCurriculum('lc',id,2029);assert.equal(r.status,'planned-transition');assert.equal(r.versionId,null);assert.equal(r.transition,null);
 }
 assert.equal(findCurriculumSubject('lc','Maths').schedule.year,2028);
 assert.equal(findCurriculumSubject('lc','English').schedule.year,2028);
});
test('assessment components only resolve for an exact sourced version and level',()=>{
 for(const a of curriculumAssessments){assert.equal(a.components.reduce((sum,c)=>sum+c.weightPercent,0),100);assert.match(a.sourceUrl,/^https:\/\/(www\.)?curriculumonline\.ie\//);}
 const r=resolveCurriculum('lc','lc-physics',2027);
 for(const level of ['H','O'])assert.deepEqual(resolveCurriculumAssessment(r,level).components.map(c=>c.weightPercent),[60,40]);
 for(const level of ['higher','',null,'F'])assert.equal(resolveCurriculumAssessment(r,level),null);
 assert.equal(resolveCurriculumAssessment(resolveCurriculum('lc','lc-physics',2026),'H'),null);
 assert.equal(resolveCurriculumAssessment(resolveCurriculum('lc','lc-physics',2028),'H'),null);
 assert.deepEqual(resolveCurriculumAssessment(resolveCurriculum('lc','lc-chemistry',2027),'H').components.map(c=>c.weightPercent),[60,40]);
 for(const row of curriculumTransitions){const cohort=resolveCurriculum('lc',row.subjectId,row.firstRevisedExamYear);const level=row.subjectId==='lc-lcvp'?'common':'H';assert.ok(resolveCurriculumAssessment(cohort,level),row.subjectId);}
 const arabic=resolveCurriculum('lc','lc-arabic',2027);
 assert.deepEqual(resolveCurriculumAssessment(arabic,'H').components.map(c=>c.weightPercent),[30,25,25,20]);
 assert.deepEqual(resolveCurriculumAssessment(arabic,'O').components.map(c=>c.weightPercent),[25,30,30,15]);
 const lcw=resolveCurriculum('lc','lc-lcvp',2028);assert.equal(resolveCurriculumAssessment(lcw,'H'),null);assert.deepEqual(resolveCurriculumAssessment(lcw,'common').components.map(c=>c.weightPercent),[40,60]);
 assert.deepEqual(resolveCurriculumAssessment(resolveCurriculum('lc','lc-construction-technology',2028),'H').components.map(c=>c.weightPercent),[50,30,20]);
});
