import assert from 'node:assert/strict';
import {test} from 'node:test';
import {dailyStudyWindows,recommendDailyStudy} from '../preview/src/features/planner/daily-study.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
const date='2027-01-04';
const data=readPlannerData({settings:{},subjects:[{id:'m',name:'Maths'}],tasks:[
 {id:'a',title:'Worksheet',subjectId:'m',due:date,type:'homework',minutes:50},
 {id:'b',title:'Project',due:'2027-01-20',type:'project',minutes:40},
 {id:'c',title:'No estimate',type:'homework'},
 {id:'d',title:'Completed',done:true,minutes:20}
],events:[{id:'e',name:'Class',type:'class',slots:[{start:'09:00',end:'10:00',days:[0]}]}],
 exams:[{id:'exam',name:'Mocks',start:'2027-01-10',end:'2027-01-10',sittings:[{id:'s',subjectId:'m',subjectName:'Maths',date:'2027-01-10',time:'09:00',end:'10:00'}]}]});
const options={date,nowMinute:480,start:480,end:540,minutes:60,blockMinutes:25,breakMinutes:5,prioritySubject:'',includeExamRevision:true};
test('recommendations use the existing free intervals and preserve deadlines and breaks',()=>{
 assert.deepEqual(dailyStudyWindows(data,date,480)[0],{start:480,end:540});
 const result=recommendDailyStudy(data,options);
 assert.equal(result.blocks[0].title,'Worksheet');
 assert.equal(result.studyMinutes+result.breakMinutes+result.unusedMinutes,result.availableMinutes);
 assert.ok(result.blocks.every((b,i)=>b.start>=480&&b.end<=540&&(i===0||b.start>=result.blocks[i-1].end+5)));
 assert.ok(result.unestimated.includes('No estimate'));
 assert.ok(!result.blocks.some(b=>b.title==='Completed'));
 assert.ok(result.blocks.every(b=>!b.reasons.some(r=>r.includes('evidence gap'))));
 assert.throws(()=>recommendDailyStudy(data,{...options,end:570}));
 assert.throws(()=>recommendDailyStudy(data,{...options,nowMinute:481}));
});
test('empty data and opt-out do not generate fake learning activities',()=>{
 const empty=readPlannerData({settings:{}});
 assert.equal(recommendDailyStudy(empty,options).blocks.length,0);
 const result=recommendDailyStudy({...data,tasks:[]},{...options,includeExamRevision:false});
 assert.equal(result.blocks.length,0);
 const revision=recommendDailyStudy({...data,tasks:[]},options);
 assert.equal(revision.studyMinutes,25);
 assert.equal(revision.blocks[0].source,'exam');
 assert.equal(recommendDailyStudy({...data,exams:[]},{...options,minutes:5}).essentialMinutesUnscheduled,45);
});
