import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarActivity,weeklyActivity} from '../preview/src/features/account/google-integrations.ts';
import {applyGoogleImport} from '../preview/src/features/account/google-import.ts';

const event={id:'a',recurringEventId:'series',summary:'Football',start:{dateTime:'2026-07-06T17:00:00+01:00'},end:{dateTime:'2026-07-06T18:00:00+01:00'}};
test('recurring events use Dublin local time and omit private descriptions',()=>{
 assert.deepEqual(calendarActivity(event),{id:'a',series:'series',title:'Football',date:'2026-07-06',start:'17:00',end:'18:00'});
 assert.equal(calendarActivity({...event,visibility:'private'}).title,'Busy');
 assert.equal(calendarActivity({...event,recurringEventId:undefined}),null);
 assert.equal(calendarActivity({...event,status:'cancelled'}),null);
 assert.equal(calendarActivity({...event,transparency:'transparent'}),null);
 assert.equal(calendarActivity({...event,end:{dateTime:'2026-07-07T18:00:00+01:00'}}),null);
});
test('weekly copy only suggested for a consistent observed pattern',()=>{
 const rows=['2026-07-06','2026-07-13','2026-07-20','2026-07-27'].map(date=>({...calendarActivity(event),date}));
 assert.deepEqual(weeklyActivity(rows).weeklyDays,[0]);
 assert.equal(weeklyActivity(rows.filter((_,i)=>i!==1)),null);
 assert.equal(weeklyActivity(rows.slice(0,2)),null);
 assert.equal(weeklyActivity(rows.map((r,i)=>i===1?{...r,start:'16:00'}:r)),null);
});
test('reviewed imports preserve unrelated data and do not duplicate identical items',()=>{
 const source={settings:{firstName:'Old',theme:'dark'},subjects:[],tasks:[],events:[]};
 const review={profile:{firstName:'New'},subjects:['Physics'],tasks:[{id:'task1',title:'Worksheet',due:'2099-01-01',source:'Physics'}],activities:[{id:'weekly',series:'series',title:'Football',date:'',start:'17:00',end:'18:00',weeklyDays:[0]}]};
 const result=applyGoogleImport(source,review);
 assert.ok(result.snapshot,result.error);
 assert.equal(result.snapshot.settings.theme,'dark');
 assert.equal(result.snapshot.settings.firstName,'New');
 assert.equal(result.snapshot.events.length,1);
 assert.equal(result.snapshot.tasks.length,1);
 assert.equal(result.snapshot.tasks[0].subjectId,result.snapshot.subjects[0].id);
 const repeated=applyGoogleImport(result.snapshot,review);
 assert.equal(repeated.snapshot.events.length,1);
 assert.equal(repeated.snapshot.subjects.length,1);
 assert.equal(repeated.snapshot.tasks.length,1);
 assert.equal(source.events.length,0);
});
test('conflicting activity import is rejected without changing the original',()=>{
 const source={settings:{},subjects:[],events:[],tasks:[]};
 const first={id:'a',series:'a',title:'Training',date:'',start:'17:00',end:'18:00',weeklyDays:[0]};
 const result=applyGoogleImport(source,{activities:[first,{...first,id:'b',series:'b',title:'Lesson',start:'17:30'}]});
 assert.ok(result.error);
 assert.deepEqual(source.events,[]);
});

import {buildGoogleExport} from '../preview/src/features/account/google-calendar-export.ts';
test('calendar export includes only selected categories and uses local time and exclusive all-day ends',()=>{
 const snapshot={settings:{},subjects:[],events:[{id:'study',name:'Maths revision',type:'study',date:'2027-01-05',slots:[{id:'s',start:'17:00',end:'18:00',days:[]}]},{id:'private',name:'Training',type:'activity',date:'2027-01-05',slots:[{id:'a',start:'18:00',end:'19:00',days:[]}]}],tasks:[{id:'task',title:'Worksheet',due:'2027-01-06',type:'homework',done:false},{id:'done',title:'Complete',due:'2027-01-06',type:'homework',done:true}]};
 const events=buildGoogleExport(snapshot,'2027-01-05',7,['study','task']);
 assert.deepEqual(events.map(event=>event.summary),['Maths revision','Due: Worksheet']);
 assert.deepEqual(events[0].start,{dateTime:'2027-01-05T17:00:00',timeZone:'Europe/Dublin'});
 assert.deepEqual(events[1].end,{date:'2027-01-07'});
 assert.deepEqual(buildGoogleExport(snapshot,'bad',7,['study']),[]);
});

import {applyGoogleGradeChanges,readGoogleGrades,googleGradeSummary} from '../preview/src/features/account/google-grades.ts';
test('Classroom grades use explicit subject mapping, keep zero marks and remain separate from exams',()=>{
 const snapshot={settings:{theme:'dark'},subjects:[{id:'p',name:'Physics'}],exams:[{id:'old'}]};
 const first={id:'a',title:'Quiz',course:'Physics',date:'2026-12-10',earned:0,maximum:10,subjectId:'p'};
 const second={...first,id:'b',earned:16,maximum:20};
 assert.ok(applyGoogleGradeChanges(snapshot,[{...first,subjectId:'missing'}]).error);
 const result=applyGoogleGradeChanges(snapshot,[first,second]);
 assert.equal(result.snapshot.settings.theme,'dark');
 assert.deepEqual(result.snapshot.exams,snapshot.exams);
 assert.equal(googleGradeSummary(readGoogleGrades(result.snapshot)).percent,100*16/30);
 const updated=applyGoogleGradeChanges(result.snapshot,[{...first,earned:8}],['b']);
 assert.equal(readGoogleGrades(updated.snapshot).length,1);
 assert.equal(googleGradeSummary(readGoogleGrades(updated.snapshot)).percent,80);
 assert.equal(readGoogleGrades(snapshot).length,0);
});
test('one-off appointments require explicit opt-in and retain privacy masking',()=>{
 const single={...event,recurringEventId:undefined,visibility:'private'};
 assert.equal(calendarActivity(single),null);
 assert.equal(calendarActivity(single,true).title,'Busy');
 assert.equal(calendarActivity(single,true).series,'single:a');
});

test('reviewed repeat Google task imports refresh deadlines without duplicating or overwriting local edits',()=>{
 const snapshot={settings:{},subjects:[],tasks:[],events:[]};
 const task={provider:'tasks',id:'list:task',title:'Worksheet',due:'2027-01-05',source:'School'};
 const first=applyGoogleImport(snapshot,{tasks:[task]}).snapshot;
 assert.equal(first.tasks.length,1);
 const updated=applyGoogleImport(first,{tasks:[{...task,due:'2027-01-07'}]}).snapshot;
 assert.equal(updated.tasks.length,1);
 assert.equal(updated.tasks[0].id,first.tasks[0].id);
 assert.equal(updated.tasks[0].due,'2027-01-07');
 const edited={...updated,tasks:[{...updated.tasks[0],title:'My worksheet'}]};
 assert.ok(applyGoogleImport(edited,{tasks:[{...task,due:'2027-01-09'}]}).error);
 assert.equal(edited.tasks[0].title,'My worksheet');
});

import {applyGoogleTaskCompletion} from '../preview/src/features/account/google-tasks-sync.ts';
test('linked task completion updates only the reviewed local task with matching Google account',()=>{
 const key='a'.repeat(64),task={provider:'tasks',accountKey:key,id:'list:task',title:'Worksheet',due:'2027-01-05',source:'School'};
 const snapshot=applyGoogleImport({settings:{},subjects:[],tasks:[],events:[]},{tasks:[task]}).snapshot;
 const row={localId:snapshot.tasks[0].id,sourceId:task.id,accountKey:key,title:task.title,remoteTitle:task.title,localDone:false,remoteDone:true,etag:'v1'};
 assert.ok(applyGoogleTaskCompletion(snapshot,[{...row,accountKey:'b'.repeat(64)}]).error);
 const result=applyGoogleTaskCompletion(snapshot,[row]);
 assert.equal(result.snapshot.tasks[0].done,true);
 assert.equal(snapshot.tasks[0].done,false);
 assert.ok(applyGoogleTaskCompletion(result.snapshot,[row]).error);
});

import {applyBackgroundGoogle,googleDiscovery,googleProfileDefaults,readGoogleConnections} from '../preview/src/features/account/google-background-model.ts';
const connection=(snapshot,status='connected')=>({id:'c',generation:'g',updated_at:'2026-12-15T10:00:00Z',status,snapshot});
test('persistent discovery ignores failed services and fills only empty onboarding profile fields',()=>{
 const row=connection({profile:{firstName:'Google',lastName:'Student',dob:'2009-01-01'},tasks:[{id:'a',title:'Private task',due:'2027-01-01',provider:'tasks',accountKey:'a'.repeat(64)}],errors:['tasks']});
 assert.equal(readGoogleConnections([row,{id:'malformed'}]).length,1);
 assert.deepEqual(googleProfileDefaults([row],{firstName:'My name'}),{firstName:'My name',lastName:'Student',dob:'2009-01-01'});
 assert.equal(googleDiscovery(row).tasks.length,0);
 assert.equal(googleDiscovery(connection(row.snapshot,'reconnect')).profile.firstName,undefined);
});
test('automatic discovery imports matched work and grades once, never restores a deleted item or creates unmatched classes',()=>{
 const task={id:'course:assignment',title:'Worksheet',due:'2027-01-05',source:'Physics',provider:'classroom',accountKey:'a'.repeat(64)};
 const grade={id:'grade-a',title:'Quiz',course:'Physics',date:'2026-12-10',earned:8,maximum:10};
 const data=connection({classroom:{subjects:['Physics','Unknown course'],tasks:[task,{...task,id:'other',source:'Unknown course'}]},grades:[grade]});
 const snapshot={settings:{onboarded:true},subjects:[{id:'p',name:'Physics'}],tasks:[],events:[],exams:[]};
 const result=applyBackgroundGoogle(snapshot,[data],'2026-12-15').snapshot;
 assert.equal(result.tasks.length,1);
 assert.equal(result.tasks[0].subjectId,'p');
 assert.equal(result.subjects.length,1);
 assert.equal(readGoogleGrades(result).length,1);
 assert.equal(applyBackgroundGoogle(result,[data],'2026-12-15').snapshot,result);
 const removed={...result,tasks:[],settings:{...result.settings,googleClassroomGrades:[]}};
 assert.equal(applyBackgroundGoogle(removed,[data],'2026-12-15').snapshot,removed);
 assert.equal(applyBackgroundGoogle({...snapshot,settings:{}},[data]).snapshot.tasks.length,0);
});
test('calendar suggestions can be explicitly dismissed without changing the timetable',()=>{
 const snapshot={settings:{},subjects:[],tasks:[],events:[]};
 const reviewed=applyGoogleImport(snapshot,{reviewedCalendarKeys:['series-a']}).snapshot;
 assert.deepEqual(reviewed.settings.googleBackgroundCalendarReviewed,['series-a']);
 assert.deepEqual(reviewed.events,[]);
});
