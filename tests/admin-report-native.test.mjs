import test from 'node:test';
import assert from 'node:assert/strict';
import {adminUsersCsv,adminCsvColumns,adminMetric} from '../preview/src/data/admin-report.ts';
test('admin CSV uses reviewed user rows, legacy columns, escaped quotes and formula-safe cells',()=>{
 const csv=adminUsersCsv([{id:'one',email:'=formula()',createdAt:'date',metrics:{sessionCount:4,avgResultPct:72.4,taskCount:2},secret:'not-exported'},{id:'two',email:'quote,"test"',metrics:{sessionCount:-1}}]);
 assert.ok(csv.startsWith(adminCsvColumns.join(',')+'\r\n'));
 assert.ok(csv.includes('"\'=formula()"'));
 assert.ok(csv.includes('"quote,""test"""'));
 assert.ok(csv.includes('"-1"'));
 assert.ok(!csv.includes('not-exported'));
 assert.ok(!csv.includes('avgResultPct'));assert.ok(!csv.includes('resultCount'));assert.ok(!csv.includes('72.4'));
 assert.equal(adminUsersCsv([{email:'missing id'}]),null);
 assert.equal(adminMetric(null),'—');
 assert.equal(adminMetric(0),'0');
});

import {buildAdminUserReport,adminRecordedResults,filterAdminUsers} from '../preview/src/data/admin-user-report.ts';
test('report restores task, session, plan, card and activity counts without academic results or private content',()=>{
 const now=new Date('2026-12-10T12:00:00').getTime(),state={settings:{firstName:'Private name'},subjects:[{id:'m',name:'Maths'}],tasks:[{id:'a',type:'homework',subjectId:'m',due:'2026-12-09',done:false},{id:'b',type:'project',done:true}],topics:[{subjectId:'m',status:'done'}],classTopics:[{subjectId:'m',status:'learning'}],flashcardDecks:[{subjectId:'m',cards:[{front:'Private prompt'},{type:'graph'}],sections:[{}]}],studySessionLog:[{date:'2026-12-10',durationMinutes:60}],studyPlans:{'2026-12-10':{blocks:[{items:[{subjectId:'m',minutes:30,logged:true},{subjectId:'m',minutes:40,logged:false}]}]}},exams:[{name:'Private exam',end:'2026-12-09',sittings:[{subjectId:'m',result:{percent:80}},{subjectId:'m',result:{percent:120}},{subjectId:'m',result:{band:1}}]}]};
 const events=[{event:'save-task',created_at:'2026-12-10T09:00:00',meta:{secret:'Private detail'}},{event:'save-task',created_at:'2026-12-10T09:30:00'},{event:'view:study',created_at:'2026-12-10T10:01:00'}];
 const report=buildAdminUserReport(state,events,now);
 assert.equal(report.tasks.overdue,1);assert.equal(report.tasks.done,1);assert.equal(report.sessions.minutes,60);assert.equal(report.loggedMinutes,30);assert.equal(report.flash.cards,2);assert.equal(report.flash.typed,1);assert.equal(report.subjects[0].done,1);assert.equal(report.subjects[0].learning,1);assert.equal(report.usage.visits,2);assert.equal(report.usage.events,3);assert.equal(report.sessions.last30.length,30);
 assert.ok(!JSON.stringify(report).includes('Private'));assert.deepEqual(adminRecordedResults(state),[{label:'Private exam',subject:'Maths',date:'2026-12-09',percent:80}]);
 const damaged=buildAdminUserReport({...state,tasks:[null,...state.tasks],studyPlans:{bad:null}},[...events,{created_at:'invalid'}],now);assert.ok(damaged.excluded>=3);assert.equal(damaged.tasks.total,2);
 assert.equal(buildAdminUserReport(null,events,now),null);
});
test('directory search remains local, case-insensitive, newest first',()=>{
 const users=[{id:'a',email:'FIRST@example.test',createdAt:'2026-01-01'},{id:'b',email:'second@example.test',createdAt:'2026-12-10'}];
 assert.deepEqual(filterAdminUsers(users,' EXAMPLE ').users.map(u=>u.id),['b','a']);
 assert.deepEqual(filterAdminUsers(users,'first').users.map(u=>u.id),['a']);
 assert.equal(filterAdminUsers(users,'missing').users.length,0);
});
