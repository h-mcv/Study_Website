import test from 'node:test';
import assert from 'node:assert/strict';
import * as legacy from '../study-prep/content.js';
import * as native from '../preview/src/features/exam-prep/reference-content.ts';
import {topicPages} from '../preview/src/features/exam-prep/reference-topics.ts';
import {topicPages as oldTopics} from '../study-prep/pages.js';
import {examCalendar} from '../preview/src/features/exam-prep/calendar-export.ts';
import {examCalendar as oldCalendar} from '../study-prep/model.js';
import * as verbs from '../preview/src/features/tools/verb-engine.ts';
import * as oldVerbs from '../study-prep/verbs.js';
test('reference content, languages and assessment presets retain all original values',()=>{
 for(const key of ['topics','topicAliases','firstRevisedExam','courseworkDates','examSources','topicExamples','languages','courseworkSource'])assert.deepEqual(native[key],legacy[key]);
 assert.deepEqual(topicPages,oldTopics);
 for(const cycle of ['lc','jc'])for(const year of [2026,2027,2028])assert.deepEqual(native.officialExams(cycle,year),legacy.officialExams(cycle,year));
 for(const subject of ['spanish','french','maths','accounting','art','economics','physical-education','physics','biology','chemistry','business','unknown'])for(const year of [2026,2027,2028,2029,2030])for(const level of ['H','O'])assert.deepEqual(native.assessmentPreset(subject,year,level),legacy.assessmentPreset(subject,year,level));
});
test('calendar content is unchanged including UTF-8 folding and Dublin offsets',()=>{
 const rows=[...native.officialExams('lc',2026),{id:'all-day',date:'2027-01-02',title:'É'.repeat(100)+';\nÉ'}];
 const withoutStamp=s=>s.replace(/DTSTAMP:[^\r\n]+/g,'DTSTAMP:fixture');
 assert.equal(withoutStamp(examCalendar(rows)),withoutStamp(oldCalendar(rows)));
});
test('typed verbs preserve known forms across tenses',()=>{
 for(const v of oldVerbs.irishVerbs)assert.deepEqual(verbs.irishForms(v),oldVerbs.irishForms(v));
 for(const v of ['hablar','comer','vivir','ser','ir','ver','tener','hacer'])for(const tense of ['present','preterite','imperfect','future']){
  let expected;try{expected=oldVerbs.spanishForms(v,tense,true);}catch{assert.throws(()=>verbs.spanishForms(v,tense,true));continue;}
  assert.deepEqual(verbs.spanishForms(v,tense,true),expected);
 }
});
