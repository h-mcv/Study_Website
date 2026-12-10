import assert from 'node:assert/strict';
import test from 'node:test';
import {studyNotices,claimNoticeDay,localNoticeDate} from '../preview/src/features/account/study-notifications.ts';
import {tourChapters,tourDelay} from '../preview/src/features/account/workspace-tour.ts';
import {upcomingCaoDeadlines} from '../preview/src/features/cao/cao-deadlines.ts';
test('study reminders honour preferences, actual dated sittings and completed results',()=>{
 const state={settings:{onboarded:true,notificationsEnabled:true,yearGroup:'6th'},subjects:[{id:'m',name:'Maths'}],exams:[{name:'Mocks',start:'2027-01-29',end:'2027-02-03',sittings:[{subjectId:'m',date:'2027-01-31'},{date:'2027-02-01'},{date:'2027-01-31',result:{percent:80}}]},{name:'Test',start:'2027-01-31',end:'2027-01-31',sittings:[]}]};
 assert.deepEqual(studyNotices(state,'2027-01-30',true),[{kind:'assessment',label:'Mocks · Maths',date:'2027-01-31'},{kind:'assessment',label:'Test',date:'2027-01-31'},{kind:'cao',label:'Normal application closes (17:00 Irish time; verify with CAO)',date:'2027-02-01'}]);
 assert.equal(studyNotices(state,'2027-01-30',false).length,2);
 assert.deepEqual(studyNotices({...state,settings:{...state.settings,notificationsEnabled:false}},'2027-01-30',true),[]);
 assert.deepEqual(studyNotices(state,'bad',true),[]);
 assert.deepEqual(upcomingCaoDeadlines('2028-01-01'),[]);
 assert.equal(localNoticeDate(new Date('2027-07-01T23:30:00Z')),'2027-07-02');
});
test('daily marker stores only the date and respects the old saved check',()=>{
 const rows=new Map(),storage={getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v)};
 assert.equal(claimNoticeDay(storage,'account-a','2027-01-30','2027-01-30'),false);
 assert.equal(claimNoticeDay(storage,'account-a','2027-01-30',null),true);
 assert.equal(claimNoticeDay(storage,'account-a','2027-01-30',null),false);
 assert.equal(claimNoticeDay(storage,'account-b','2027-01-30',null),true);
 assert.equal(claimNoticeDay(storage,'account-a','2027-01-31',null),true);
 assert.deepEqual([...rows.values()],['2027-01-31','2027-01-30']);
 assert.equal(claimNoticeDay({getItem(){throw Error('blocked')},setItem(){}},'a','2027-01-30',null),false);
});
test('tour contains all legacy chapters, conditionally offers CAO, and doubles slower timing',()=>{
 assert.equal(tourChapters(true,'6th').length,20);assert.equal(tourChapters(true,'5th').length,19);assert.equal(tourChapters(false,'6th').some(c=>c.id==='cao'),false);assert.equal(tourDelay(true),tourDelay(false)*2);
 assert.equal(new Set(tourChapters(true,'6th').map(c=>c.id)).size,20);
});
