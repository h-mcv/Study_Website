import test from 'node:test';
import assert from 'node:assert/strict';
import {examScheduleBounds,examScheduleDays} from '../preview/src/features/assessments/exam-schedule-model.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
import {appendSupervisedDates,supervisedDateChoices} from '../preview/src/features/assessments/exam-setup-model.ts';
test('exam-specific display includes only selected period blocks with true sitting durations and bounded weeks',()=>{
 const snapshot={settings:{},subjects:[{id:'m',name:'Maths',color:'#123456'}],events:[
 {id:'regular',type:'class',name:'Regular class',slots:[{id:'r',days:[0],start:'09:00',end:'10:00'}]},
 {id:'linked',name:'Study during mocks',type:'study',studyKind:'supervised',examPeriodId:'e',date:'2027-03-08',slots:[{id:'s',days:[],start:'14:00',end:'15:30'}]},
 {id:'other',name:'Other period',type:'study',examPeriodId:'other',date:'2027-03-08',slots:[{id:'o',days:[],start:'16:00',end:'17:00'}]}],
 exams:[{id:'e',name:'Mocks',start:'2027-03-08',end:'2027-03-16',sittings:[{id:'p',subjectId:'m',date:'2027-03-08',time:'09:00',end:'11:30',notes:'Bring calculator'},{id:'bad',subjectName:'Unknown time',date:'2027-03-08',time:'bad'},{id:'outside',subjectId:'m',date:'2027-03-07',time:'10:00',end:'12:00'}]},{id:'other',name:'Other',start:'2027-03-08',end:'2027-03-09',sittings:[]}]};
 const before=JSON.stringify(snapshot),data=readPlannerData(snapshot),exam=data.exams[0];
 assert.deepEqual(examScheduleBounds(exam),{first:'2027-03-08',last:'2027-03-15'});
 const week=examScheduleDays(data,exam,'2027-03-08');
 assert.equal(week.length,7);
 assert.deepEqual(week[0].slots.map(s=>[s.title,s.start,s.end,s.event.type]),[['Maths exam',540,690,'examSitting'],['Study during mocks',840,930,'study']]);
 assert.equal(week[0].slots[0].event.notes,'Bring calculator');
 assert.equal(week[0].slots[0].event.color,'#123456');
 assert.deepEqual(examScheduleDays(data,exam,'2027-03-01'),[]);
 assert.deepEqual(examScheduleDays(data,exam,'2027-03-09'),[]);
 assert.deepEqual(examScheduleDays(data,{...exam,end:'invalid'},'2027-03-08'),[]);
 assert.equal(JSON.stringify(snapshot),before);
});

test('bulk supervised dates are atomic, bounded and do not overlap an existing sitting or study',()=>{
 const period={start:'2027-03-08',end:'2027-03-10'},sittings=[{date:'2027-03-08',start:'09:00',end:'11:30'}],existing=[{existingEventId:'existing',date:'2027-03-09',start:'14:00',end:'15:00'}];
 assert.deepEqual(supervisedDateChoices(period.start,period.end),['2027-03-08','2027-03-09','2027-03-10']);
 assert.deepEqual(supervisedDateChoices('2027-01-01','2029-01-01'),[]);
 assert.ok('error' in appendSupervisedDates(period,sittings,existing,['2027-03-08'],'10:00','12:00'));
 assert.ok('error' in appendSupervisedDates(period,sittings,existing,['2027-03-09'],'14:30','16:00'));
 assert.ok('error' in appendSupervisedDates(period,sittings,existing,['2027-03-11'],'16:00','17:00'));
 const result=appendSupervisedDates(period,sittings,existing,['2027-03-10','2027-03-08'],'16:00','17:00');
 assert.deepEqual(result.supervised,[...existing,{date:'2027-03-08',start:'16:00',end:'17:00'},{date:'2027-03-10',start:'16:00',end:'17:00'}]);
 assert.equal(existing.length,1);
});
