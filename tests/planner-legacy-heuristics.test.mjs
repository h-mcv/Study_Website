import {applyPlannerCommand} from '../preview/src/features/planner/planner-commands.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {addDays,weekday,readTime} from '../preview/src/features/planner/planner-model.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
import {previewSelfStudy,needShares} from '../preview/src/features/planner/self-study-automation.ts';
import {generateSavedStudyPlan,previewStudyPlan,due} from '../preview/src/features/planner/study-plan-generation.ts';

const today='2026-12-07',monday=date=>addDays(date,-weekday(date));
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
function slice(start,end){
 const i=html.indexOf(start),j=html.indexOf(end,i+start.length);
 assert.ok(i>=0&&j>i,'Missing frozen legacy anchor: '+start+' / '+end);
 return html.slice(i,j);
}
const legacySource=[
 slice('function isHoliday(date)','// The Timetable page is a static'),
 slice('function plannedMinutes(subjectId, week)','function ageInDays(date)'),
 slice('function weeksUntil(fromDate, toDate)','// Official CAO Common Points Scale'),
 slice('const CAO_POINTS =','// The official State Examination Commission'),
 slice('function examCaoResults(examId)','// Rough guide for how strong'),
 slice('function weakResultThreshold()','// Puts any result'),
 slice('function subjectNeedsWork(subjectId, date)','// ----------------------------------------------------------------------------------'),
 slice('function pointsTargetMidpoint(rangeStr)','// Part 3: placement'),
 slice('function classTopicReviewInterval(ct)','// ---- "My own timetable"'),
 slice('function ensureStudyPlan(date)','function recordStudyTopic(date, subjectId, label)')
].join('\n');
function legacy(state){
 let counter=0;
 return runInNewContext(legacySource+'\n({computeWeeklySelfStudyTarget,computeSubjectNeedShares,ensureStudyPlan,isClassTopicDue})',{
  state,addDays,mins:readTime,mondayIndex:weekday,weekStart:monday,localDate:()=>today,
  dateFrom:d=>new Date(d+'T00:00:00Z'),range:(d,n)=>Array.from({length:n},(_,i)=>addDays(d,i)),
  subject:id=>state.subjects.find(s=>s.id===id),event:id=>state.events.find(e=>e.id===id),
  examSubjectsList:()=>state.subjects.filter(s=>s.active&&s.examSubject!==false),
  rampWeeksFor:kind=>['mock','jc','lc'].includes(kind)?9:kind==='test'?2:5,
  DEFAULT_SESSION_MIN:45,uid:()=>String(++counter),noTopicsLabel:s=>s.name+' — No topics created for this subject. Please create one.',
  customBlockKey:(d,b)=>weekday(d)+'|'+b.blockEventId+'|'+b.blockSlotId,
 });
}
const clone=value=>JSON.parse(JSON.stringify(value));
function fixture(i){
 const subjects=['Maths','Physics','Spanish','English','Music','Economics'].map((name,index)=>({id:'s'+index,name,active:true,examSubject:true,target:120+index*15,taxonomyId:index===0?'maths':name.toLowerCase(),lastReview:'2026-12-01'}));
 const sleep={id:'sleep',name:'Sleep',type:'sleep',date:'',slots:[{id:'night',days:[0,1,2,3,4,5,6],start:i%2?'23:30':'23:00',end:i%2?'06:00':'07:00'}]};
 const study=(id,start,end,extra={})=>({id,name:'Study '+id,type:'study',studyKind:'supervised',date:today,slots:[{id:id+'-slot',days:[],start,end}],...extra});
 return {
  settings:{yearGroup:'5th',studyPlanningMode:i%2?'subject':'topics',studyPreferences:{intensity:['light','moderate','intense'][i%3],sessionLength:i%2?'long':'short',pointsTarget:'600+'},...(i===3?{termStart:'2026-12-07',termEnd:'2027-01-31'}:{})},
  subjects,events:[sleep,study('early','09:00','10:30'),study('late','16:00','17:30'),study('manual','18:00','18:45',{studyKind:'self',subjectId:'s2'})],holidays:[],
  tasks:[{id:'a',title:'Problem set',type:'homework',subjectId:'s0',minutes:30,due:today,important:true},{id:'b',title:'Essay',type:'project',subjectId:'s3',minutes:45,due:'2026-12-09'},{id:'c',title:'Vocabulary test',type:'test',subjectId:'s2',minutes:20,due:'2026-12-08'}],
  classTopics:[{id:'t1',subjectId:'s0',label:'Algebra',status:'done',rating:'bad',lastStudied:'2026-12-01'},{id:'t2',subjectId:'s1',label:'Mechanics',status:'learning'},{id:'t3',subjectId:'s2',label:'Preterite',status:'done',rating:'good',lastStudied:today}],
  topics:[{id:'review',subjectId:'s4',label:'Cadences',nextReview:'2026-12-04'}],
  exams:[
   {id:'mock',name:'Mock exams',kind:'mock',start:'2026-11-18',end:'2026-11-20',sittings:subjects.map((s,index)=>({id:'exam-'+index,subjectId:s.id,date:'2026-11-19',result:{markingType:'lc',level:'H',band:1+(index+i)%5}}))},
   {id:'upcoming',name:'Physics test',kind:'test',start:'2026-12-14',end:'2026-12-14',sittings:[{id:'up',subjectId:'s1',date:'2026-12-14'}]},
  ],pastPapers:[],studyPlans:{},
 };
}
test('legacy differential: weekly targets and weighted subject need agree across intensity, results, sleep and term start',()=>{
 for(let i=0;i<6;i++){
  const state=fixture(i),old=legacy(clone(state)),data=readPlannerData(state);
  const target=old.computeWeeklySelfStudyTarget(today),proposal=previewSelfStudy(state,data,today,480);
  assert.ok(!proposal.error,proposal.error);
  assert.deepEqual([proposal.coreMinutes,proposal.stretchMinutes],[target.coreMinutes,target.stretchMinutes],'target '+i);
  const shares=needShares(state,data,state.subjects,today,today);
  const expected=Array.from(old.computeSubjectNeedShares(today)).sort((a,b)=>a.subjectId.localeCompare(b.subjectId));
  const actual=[...shares].sort((a,b)=>a.subject.id.localeCompare(b.subject.id));
  for(let n=0;n<actual.length;n++){assert.equal(actual[n].subject.id,expected[n].subjectId);assert.ok(Math.abs(actual[n].need-expected[n].need)<1e-10,'need '+i+' '+actual[n].subject.id);assert.ok(Math.abs(actual[n].share-expected[n].share)<1e-10);}
 }
});
test('legacy differential: new daily plans match candidate labels, order, allocation, links and interleaving',()=>{
 const strip=blocks=>clone(blocks).map(b=>({...b,items:b.items.map(({id,...item})=>item)}));
 for(let i=0;i<6;i++){
  const state=fixture(i);
  const old=legacy(clone(state)).ensureStudyPlan(today);
  const result=generateSavedStudyPlan(state,today,today);
  assert.ok(result.snapshot,result.error);
  assert.deepEqual(strip(result.snapshot.studyPlans[today].blocks),strip(old.blocks),'plan '+i);
 }
});
test('legacy differential: topic interval fuzz and exam tightening are stable for existing IDs',()=>{
 const state=fixture(0),old=legacy(clone(state));
 for(const rating of ['bad','ok','good'])for(let elapsed=0;elapsed<12;elapsed++)for(let boost=0;boost<=9;boost++){
  const topic={id:'topic-'+elapsed,rating,lastStudied:addDays(today,-elapsed)};
  assert.equal(due(topic,today,boost),old.isClassTopicDue(topic,today,Math.min(4,Math.round(boost/3))));
 }
});

test('native planner deliberately counts sleep entirely within a calendar day despite legacy newline-after-return bug',()=>{
 const state=fixture(1);
 state.events[0].slots[0].start='00:30';
 state.events[0].slots[0].end='07:00';
 const old=legacy(clone(state)).computeWeeklySelfStudyTarget(today);
 const proposal=previewSelfStudy(state,readPlannerData(state),today,480);
 assert.equal(old.sleepNote,null);
 assert.ok(proposal.notes.some(n=>n.includes('below seven hours')));
 assert.ok(proposal.stretchMinutes<old.stretchMinutes);
});

test('opening a projected study plan leaves source untouched and logging materializes it once',()=>{
 const state=fixture(0),before=clone(state);
 const projection=previewStudyPlan(state,today,today);
 const block=projection?.day?.blocks[0];
 const item=block?.items[0];
 assert.ok(item);
 assert.deepEqual(state,before);
 assert.equal(previewStudyPlan(state,today,today)?.day?.blocks[0]?.items[0]?.id,item.id);
 const command={kind:'log-study-item',date:today,eventId:block.eventId,slotId:block.slotId,itemId:item.id,actualLabel:'Synthetic study note',projected:true};
 const saved=applyPlannerCommand(state,command,today);
 assert.ok(saved.snapshot,saved.error);
 assert.equal(saved.snapshot.studyPlans[today].blocks[0].items[0].logged,true);
 assert.equal(saved.snapshot.studyPlans[today].blocks[0].items[0].loggedLabel,command.actualLabel);
 assert.ok(applyPlannerCommand(saved.snapshot,command,today).error);
 assert.ok(applyPlannerCommand(state,{...command,itemId:'missing'},today).error);
 assert.deepEqual(state,before);
});
