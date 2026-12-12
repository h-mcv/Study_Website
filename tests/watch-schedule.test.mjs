import test from 'node:test';
import assert from 'node:assert/strict';
import {buildItemsForDate,readWatchDate} from '../supabase/functions/watch-schedule/schedule.ts';
import {calendarSegments} from '../preview/src/features/planner/planner-calendar.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
import {addDays} from '../preview/src/features/planner/planner-model.ts';
const event=(id,start,end,extra={})=>({id,name:id,type:'study',slots:[{start,end,days:[0,1,2,3,4,5,6]}],...extra});
test('watch calendar agrees with React across term, holidays, weekend, exam windows, overnight, one-off and skipped blocks',()=>{
 const snapshot={settings:{termStart:'2027-03-25',termEnd:'2027-04-04'},events:[
  event('Sleep','23:00','07:00',{type:'sleep',skipDates:['2027-03-25']}),
  event('Class','09:00','10:00',{type:'class',inSchool:true}),
  event('Saturday','10:00','12:00',{inSchool:true,studyKind:'supervised',presetKey:'saturday-study'}),
  event('Midnight','22:00','00:00'),event('Study','14:00','15:00'),
  event('Exam study','08:00','09:00',{examPeriodId:'exam',inSchool:true}),
  event('Outside window','15:00','16:00',{examPeriodId:'exam',date:'2027-03-25'}),
  event('One off','16:00','17:00',{date:'2027-04-09',type:'activity'}),
  event('Bad slot','25:00','26:00'),event('Duplicate','11:00','12:00'),event('Duplicate','12:00','13:00')
 ],holidays:[{id:'h',start:'2027-03-26',end:'2027-03-26',kind:'holiday'},{id:'off',start:'2027-04-03',end:'2027-04-03',kind:'dayoff'}],exams:[{id:'exam',start:'2027-04-05',end:'2027-04-07',sittings:[]}]};
 const planner=readPlannerData(snapshot);
 for(let date='2027-03-24';date<='2027-04-10';date=addDays(date,1)){
  assert.deepEqual(buildItemsForDate(snapshot,date).map(x=>[x.name,x.start,x.end,x.type]),calendarSegments(planner,date).map(x=>[x.title,x.start,x.end,x.event.type]),date);
 }
 assert.equal(buildItemsForDate(snapshot,'2027-03-27').some(x=>x.name==='Saturday'),true);
 assert.equal(buildItemsForDate(snapshot,'2027-04-03').some(x=>x.name==='Saturday'),false);
});
test('exam sittings use saved duration and subject, with bounded fallback and unknown time',()=>{
 const snapshot={settings:{},subjects:[{id:'m',name:'Maths',color:'#123456'}],exams:[{id:'exam',name:'Mocks',sittings:[
  {date:'2027-04-01',subjectId:'m',time:'09:00',end:'11:30'},
  {date:'2027-04-01',subjectName:'Physics',time:'23:00'},
  {date:'2027-04-01',subjectName:'English'},
  {date:'2027-04-02',subjectId:'m',time:'12:00'}
 ]}]};
 const rows=buildItemsForDate(snapshot,'2027-04-01');
 assert.deepEqual(rows.map(x=>[x.name,x.start,x.end]),[['English exam',-1,-1],['Maths exam',540,690],['Physics exam',1380,1440]]);
 assert.equal(rows[1].color,'#123456');
 assert.equal(rows[1].type,'examSitting');
 assert.equal(readWatchDate('2027-02-29'),null);
 assert.equal(readWatchDate('2028-02-29'),'2028-02-29');
 assert.throws(()=>buildItemsForDate(snapshot,'2027-02-30'),/Invalid calendar date/);
});
