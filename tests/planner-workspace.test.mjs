import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { applyPlannerCommand } from '../preview/src/features/planner/planner-commands.ts';
import { createAccountPlannerRepository, createLocalPlannerRepository, createSnapshotPlannerRepository } from '../preview/src/features/planner/planner-repository.ts';
import { calendarSegments, weeklyTimetable } from '../preview/src/features/planner/planner-calendar.ts';
import { readPlannerData } from '../preview/src/features/planner/backup-planner.ts';
import { addDays, readTime, weekday } from '../preview/src/features/planner/planner-model.ts';
import { freeIntervals, taskCushions } from '../preview/src/features/planner/planner-availability.ts';

function scheduleEvent(id, name, start, end, extra = {}) {
  return { id, name, type: 'study', slots: [{ id: id + '-slot', start, end, days: [0, 1, 2, 3, 4, 5, 6] }], ...extra };
}

test('dated segments match legacy term, skips, holidays, weekend and overnight rules', async () => {
  const snapshot = {
    settings: { termStart: '2027-03-25', termEnd: '2027-03-31' },
    events: [
      scheduleEvent('sleep', 'Sleep', '23:00', '07:00', { type: 'sleep', skipDates: ['2027-03-25'] }),
      scheduleEvent('class', 'Class', '09:00', '10:00', { type: 'class' }),
      scheduleEvent('study', 'Study', '10:00', '11:00'),
      scheduleEvent('overnight', 'Activity', '22:30', '00:30', { type: 'activity' }),
      scheduleEvent('once', 'One-off', '13:00', '14:00', { date: '2027-04-04' })
    ],
    holidays: [
      { id: 'public', name: 'Holiday', start: '2027-03-26', end: '2027-03-26', kind: 'holiday' },
      { id: 'school', name: 'School day off', start: '2027-03-29', end: '2027-03-29', kind: 'dayoff' }
    ],
    exams: [{ id: 'exam', name: 'Mocks', start: '2027-04-01', end: '2027-04-03', sittings: [] }]
  };
  const page = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const relevant = page.slice(page.indexOf('function isHoliday(date)'), page.indexOf('// The Timetable page is a static'));
  const legacy = runInNewContext(relevant + '\nsegmentsForDate', {
    state: snapshot, addDays, mins: readTime, mondayIndex: weekday
  });
  const data = readPlannerData(snapshot);
  for (let date = '2027-03-24'; date <= '2027-04-04'; date = addDays(date, 1)) {
    const expected = Array.from(legacy(date), row => [row.event.id, row.start, row.end, row.sourceDate]);
    assert.deepEqual(calendarSegments(data, date).map(row => [row.eventId, row.start, row.end, row.sourceDate]), expected, date);
  }
  assert.equal(calendarSegments(data, '2027-03-25', true).find(row => row.eventId === 'sleep')?.skipped, true);
});

test('commands protect supervised skips, reject overnight clashes, and preserve fields and slot identity', () => {
  let snapshot = {
    settings: { theme: 'dark' }, future: { retained: true },
    events: [
      scheduleEvent('sleep', 'Sleep', '23:30', '07:00', { type: 'sleep', date: '2027-01-04', future: true }),
      scheduleEvent('study', 'Study hall', '16:00', '17:00', { studyKind: 'supervised' })
    ]
  };
  assert.match(applyPlannerCommand(snapshot, { kind: 'skip-event', id: 'study', date: '2027-01-04', skipped: true }).error, /Supervised/);
  const event = { slotIndex: 0, title: 'Early class', type: 'class', date: '2027-01-05',
    start: '06:00', end: '06:30', days: [], subjectId: '', location: '', notes: '', inSchool: false, supervised: false };
  assert.match(applyPlannerCommand(snapshot, { kind: 'save-event', event }).error, /overlaps with Sleep/);
  const changed = applyPlannerCommand(snapshot, {
    kind: 'save-event', event: { ...event, id: 'sleep', type: 'sleep', title: 'Rest', date: '2027-01-04', start: '23:45', end: '07:00' }
  }).snapshot;
  assert.equal(changed.events[0].slots[0].id, 'sleep-slot');
  assert.equal(changed.events[0].future, true);
  assert.deepEqual(changed.future, snapshot.future);
  assert.equal(snapshot.events[0].name, 'Sleep');
  snapshot = applyPlannerCommand(changed, { kind: 'skip-event', id: 'sleep', date: '2027-01-04', skipped: true }).snapshot;
  snapshot = applyPlannerCommand(snapshot, { kind: 'save-event', event }).snapshot;
  assert.match(applyPlannerCommand(snapshot, { kind: 'skip-event', id: 'sleep', date: '2027-01-04', skipped: false }).error, /Early class/);
  assert.equal(calendarSegments(readPlannerData(snapshot), '2027-01-05', true).find(row => row.eventId === 'sleep').skipped, true);
});

test('repositories protect stale revisions and failed reads and keep imports and accounts read-only', async () => {
  let raw;
  let writes = 0;
  let fail = false;
  const local = createLocalPlannerRepository({
    async read() { if (fail) throw new Error('Unavailable'); return raw; },
    async compareAndSwap(expected, next) {
      if ((raw?.revision ?? null) !== expected) return 'conflict';
      raw = next;
      writes++;
      return 'saved';
    }
  });
  assert.equal((await local.load()).revision, null);
  const subject = { kind: 'save-subject', title: 'Mathematics' };
  const results = await Promise.all([local.commit(null, subject), local.commit(null, { ...subject, title: 'French' })]);
  assert.deepEqual(results.map(result => result.status).sort(), ['conflict', 'saved']);
  assert.equal(writes, 1);
  const snapshot = raw.snapshot;
  const imported = createSnapshotPlannerRepository(snapshot);
  assert.deepEqual((await imported.load()).data, (await local.load()).data);
  assert.equal((await imported.commit(null, subject)).status, 'read-only');
  let session = { status: 'account', accountId: 'owner', cloud: { status: 'ready', ownerId: 'owner', revision: 'r1', snapshot } };
  const account = createAccountPlannerRepository({ getSnapshot: () => session, subscribe: () => () => {} });
  assert.deepEqual((await account.load()).data, (await local.load()).data);
  assert.equal((await account.commit('r1', subject)).status, 'read-only');
  session = { ...session, accountId: 'other' };
  assert.equal((await account.load()).status, 'unavailable');
  raw = { ...raw, snapshot: { settings: {}, events: 'damaged' } };
  assert.equal((await local.load()).status, 'invalid');
  assert.equal((await local.commit(raw.revision, subject)).status, 'invalid');
  fail = true;
  assert.equal((await local.commit(null, subject)).status, 'unavailable');
  assert.equal(writes, 1);
});

test('initializing a planner copies only planner domains and preserves original records and IDs', async () => {
  let raw;
  const local = createLocalPlannerRepository({
    async read() { return raw; },
    async compareAndSwap(expected, next) {
      if ((raw?.revision ?? null) !== expected) return 'conflict';
      raw = structuredClone(next);
      return 'saved';
    }
  });
  const scope = {
    settings: { theme: 'dark', termStart: '2027-01-04', termEnd: '2027-02-01' },
    tasks: [{ id: 'existing', title: 'Maths', due: '2027-01-06', future: { retained: true } }],
    flashcardDecks: [{ id: 'private' }]
  };
  assert.equal((await local.initializeFromBackup({ ...scope, events: null })).status, 'invalid');
  assert.equal(raw, undefined);
  const copied = await local.initializeFromBackup(scope);
  assert.equal(copied.status, 'saved');
  assert.deepEqual(raw.snapshot, { settings: { termStart: '2027-01-04', termEnd: '2027-02-01' }, tasks: scope.tasks });
  assert.equal((await local.initializeFromBackup({ ...scope, tasks: [] })).status, 'conflict');
  await local.commit(copied.revision, { kind: 'complete-task', id: 'existing', done: true });
  assert.equal(raw.snapshot.tasks[0].done, true);
  assert.equal(raw.snapshot.tasks[0].future.retained, true);
  assert.equal(scope.tasks[0].done, undefined);
});

test('deadline cushion excludes calendar events and exam sittings and counts outstanding estimates', () => {
  const snapshot = {
    settings: {}, subjects: [{ id: 'maths', name: 'Maths' }],
    events: [
      scheduleEvent('maths', 'Maths class', '10:00', '11:00', { type: 'class', subjectId: 'maths' }),
      scheduleEvent('meal', 'Breakfast', '08:00', '09:00', { type: 'meal' })
    ],
    exams: [{ id: 'exam', sittings: [{ date: '2027-01-04', time: '13:00', end: '14:00' }] }],
    tasks: [
      { id: 'a', title: 'Problems', due: '2027-01-04', subjectId: 'maths', minutes: 45 },
      { id: 'b', title: 'Report', due: '2027-01-04', minutes: 60, online: true },
      { id: 'c', title: 'Completed', due: '2027-01-04', minutes: 90, done: true }
    ]
  };
  const data = readPlannerData(snapshot);
  assert.deepEqual(freeIntervals(data, '2027-01-04'), [[420, 480], [540, 600], [660, 780], [840, 1380]]);
  assert.deepEqual([...taskCushions(data, '2027-01-04')], [['a', 75], ['b', 675]]);
});

test('exam period edits preserve unknown fields and sitting IDs, reject invalid ranges and overlapping sittings',()=>{
 const snapshot={settings:{},subjects:[{id:'m',name:'Maths'}],exams:[{id:'p',name:'Mocks',start:'2027-01-04',end:'2027-01-08',extra:{keep:true},sittings:[{id:'s',subjectId:'m',subjectName:'Maths',date:'2027-01-05',time:'09:00',end:'10:00',notes:'Keep',future:true}]}]};
 const edit={kind:'save-exam-period',id:'p',title:'Winter mocks',start:'2027-01-04',end:'2027-01-09'};
 const renamed=applyPlannerCommand(snapshot,edit).snapshot;
 assert.equal(renamed.exams[0].name,'Winter mocks');
 assert.deepEqual(renamed.exams[0].extra,{keep:true});
 assert.deepEqual(renamed.exams[0].sittings,snapshot.exams[0].sittings);
 assert.match(applyPlannerCommand(snapshot,{...edit,start:'2027-01-06'}).error,/include every/);
 assert.match(applyPlannerCommand({...snapshot,events:[{id:'link',examPeriodId:'p'}]},edit).error,/linked timetable/);
 const sitting={kind:'save-exam',title:'Winter mocks',periodId:'p',sittingId:'s',subjectId:'m',date:'2027-01-05',start:'09:00',end:'10:00',notes:'Updated'};
 const changed=applyPlannerCommand(renamed,sitting).snapshot;
 assert.equal(changed.exams[0].sittings[0].id,'s');
 assert.equal(changed.exams[0].sittings[0].future,true);
 assert.equal(changed.exams[0].sittings[0].notes,'Updated');
 assert.equal(snapshot.exams[0].sittings[0].notes,'Keep');
 assert.match(applyPlannerCommand(changed,{...sitting,sittingId:undefined}).error,/another exam/);
 assert.match(applyPlannerCommand(changed,{...sitting,date:'2027-01-10'}).error,/within the exam period/);
 assert.match(applyPlannerCommand(changed,{...sitting,sittingId:'missing'}).error,/unavailable/);
 const added=applyPlannerCommand(changed,{...sitting,sittingId:undefined,date:'2027-01-06'}).snapshot;
 assert.equal(added.exams.length,1);assert.equal(added.exams[0].sittings.length,2);
 const period=applyPlannerCommand(snapshot,{kind:'save-exam-period',title:'Summer',start:'2027-06-01',end:'2027-06-10'}).snapshot;
 assert.equal(period.exams.length,2);assert.deepEqual(period.exams[1].sittings,[]);
});

test('unverified exam-period commands never invoke the account writer',async()=>{
 const state={status:'account',accountId:'owner',cloud:{status:'ready',ownerId:'owner',revision:'r1',snapshot:{settings:{}}}};
 let writes=0;
 const repository=createAccountPlannerRepository({getSnapshot:()=>state,subscribe:()=>()=>{}},{commit:async()=>{writes++;throw Error('Unexpected account write');},refresh:()=>false});
 assert.equal((await repository.commit('r1',{kind:'save-exam-period',title:'Mocks',start:'2027-01-04',end:'2027-01-08'})).status,'rejected');
 assert.equal((await repository.commit('r1',{kind:'save-exam',periodId:'p',title:'Mocks',subjectId:'m',date:'2027-01-05',start:'09:00',end:'10:00',notes:''})).status,'rejected');
 assert.equal(writes,0);
});

test('task completion creates one real class reminder, manual reminders are occurrence-scoped and dismissal preserves records',()=>{
 const today='2027-01-04';
 const base={settings:{},subjects:[{id:'m',name:'Maths'}],events:[scheduleEvent('c','Maths class','09:00','10:00',{type:'class',subjectId:'m',skipDates:[today]}),scheduleEvent('sleep','Sleep','23:00','07:00',{type:'sleep'})],tasks:[{id:'t',type:'homework',title:'Algebra',subjectId:'m',done:false}],reminders:[{id:'keep',text:'Keep',future:true}]};
 const complete=applyPlannerCommand(base,{kind:'complete-task',id:'t',done:true},today).snapshot;
 assert.equal(complete.tasks[0].done,true);
 const r=complete.reminders[1];assert.equal(r.text,'Bring in: Algebra');assert.equal(r.eventId,'c');assert.equal(r.targetDate,'2027-01-05');assert.equal(r.taskId,'t');
 assert.deepEqual(complete.reminders[0],base.reminders[0]);assert.equal(base.tasks[0].done,false);
 const reopen=applyPlannerCommand(complete,{kind:'complete-task',id:'t',done:false},today).snapshot;
 assert.equal(applyPlannerCommand(reopen,{kind:'complete-task',id:'t',done:true},today).snapshot.reminders.length,2);
 const manual=applyPlannerCommand(complete,{kind:'add-reminder',eventId:'c',date:'2027-01-05',text:'Bring calculator',important:true},today).snapshot;
 const item=manual.reminders[2];assert.equal(item.importance,true);assert.equal(item.taskId,null);
 assert.equal(readPlannerData(manual).reminders.find(x=>x.id===item.id).important,true);
 const dismissed=applyPlannerCommand(manual,{kind:'dismiss-reminder',id:item.id},today).snapshot;
 assert.equal(dismissed.reminders[2].dismissed,true);assert.equal(dismissed.reminders[2].text,'Bring calculator');
 assert.ok('error' in applyPlannerCommand(base,{kind:'add-reminder',eventId:'c',date:today,text:'Invalid',important:false},today));
 assert.ok('error' in applyPlannerCommand(base,{kind:'add-reminder',eventId:'sleep',date:today,text:'Invalid',important:false},today));
 assert.ok('error' in applyPlannerCommand({...base,reminders:{}},{kind:'complete-task',id:'t',done:true},today));
 assert.ok('error' in applyPlannerCommand({...manual,reminders:[item,item]},{kind:'dismiss-reminder',id:item.id},today));
});

test('scoped planner deletions preserve other records, protect linked tasks and retain logged study',()=>{
 const today='2027-01-04',event=scheduleEvent('study','Study','10:00','11:00',{slots:[{id:'one',start:'10:00',end:'11:00',days:[0]},{id:'two',start:'12:00',end:'13:00',days:[1]}]});
 const state={settings:{},events:[event,{id:'linked',examPeriodId:'exam',type:'study',slots:[]}],tasks:[{id:'a',title:'Homework'},{id:'b',type:'project',title:'Milestone'}],examTasks:[{id:'course',milestones:[{taskId:'b'}]}],holidays:[{id:'holiday',name:'Away'},{id:'keep',name:'Other'}],studyPlans:{[today]:{blocks:[{items:[{logged:true},{logged:false}]}]}},reminders:[{id:'r',eventId:'study'}]};
 const slot=applyPlannerCommand(state,{kind:'delete-event',id:'study',slotId:'one'},today).snapshot;
 assert.deepEqual(slot.events[0].slots,[event.slots[1]]);assert.deepEqual(slot.studyPlans[today].blocks[0].items,[{logged:true}]);assert.deepEqual(slot.reminders,state.reminders);
 const series=applyPlannerCommand(slot,{kind:'delete-event',id:'study'},today).snapshot;
 assert.deepEqual(series.events,[state.events[1]]);
 assert.ok('error' in applyPlannerCommand(state,{kind:'delete-event',id:'linked'},today));
 assert.ok('error' in applyPlannerCommand(state,{kind:'delete-event',id:'study',slotId:'missing'},today));
 assert.ok('error' in applyPlannerCommand(state,{kind:'delete-task',id:'b'},today));
 const task=applyPlannerCommand(state,{kind:'delete-task',id:'a'},today).snapshot;
 assert.deepEqual(task.tasks,[state.tasks[1]]);assert.deepEqual(task.examTasks,state.examTasks);
 assert.deepEqual(applyPlannerCommand(state,{kind:'delete-holiday',id:'holiday'},today).snapshot.holidays,[state.holidays[1]]);
 assert.equal(state.events[0].slots.length,2);
});


test('series editor atomically adds multiple times, preserves slot identities and rejects partial series replacement',()=>{
 const snapshot={settings:{},events:[{id:'class',name:'Maths',type:'class',date:'',subjectId:'',teacher:'A',details:'old',inSchool:true,custom:{keep:true},slots:[{id:'a',start:'09:00',end:'10:00',days:[0],other:42},{id:'b',start:'11:00',end:'12:00',days:[1]}]}]};
 const original=snapshot.events[0],draft={id:'class',title:'Maths revised',type:'class',date:'',subjectId:'',location:'A',notes:'updated',inSchool:true,supervised:false,slots:[{id:'a',start:'09:30',end:'10:30',days:[0]},{id:'b',start:'11:00',end:'12:00',days:[1]},{start:'14:00',end:'15:00',days:[2]}]};
 const result=applyPlannerCommand(snapshot,{kind:'save-event-series',event:draft},'2026-12-09');
 assert.ok(result.snapshot,result.error);
 const saved=result.snapshot.events[0];assert.equal(saved.id,'class');assert.equal(saved.slots[0].id,'a');assert.equal(saved.slots[0].other,42);assert.equal(saved.slots[1].id,'b');assert.ok(saved.slots[2].id);assert.deepEqual(saved.custom,original.custom);
 assert.equal(original.slots.length,2);
 assert.ok(applyPlannerCommand(snapshot,{kind:'save-event-series',event:{...draft,slots:[draft.slots[0]]}},'2026-12-09').error);
 assert.ok(applyPlannerCommand(snapshot,{kind:'save-event-series',event:{...draft,slots:[draft.slots[0],draft.slots[1],{start:'10:00',end:'11:00',days:[0]}]}},'2026-12-09').error);
 const single=applyPlannerCommand(snapshot,{kind:'save-event-slot',eventId:'class',slot:{id:'b',start:'12:00',end:'13:00',days:[3]}},'2026-12-09');
 assert.ok(single.snapshot,single.error);assert.deepEqual(single.snapshot.events[0],{...original,slots:[original.slots[0],{...original.slots[1],start:'12:00',end:'13:00',days:[3]}]});
 for(const flag of [{periodBased:true},{presetKey:'study'},{examPeriodId:'exam'}]){
  const protectedState={...snapshot,events:[{...original,...flag}]};
  assert.ok(applyPlannerCommand(protectedState,{kind:'save-event-series',event:draft}).error);
  assert.ok(applyPlannerCommand(protectedState,{kind:'save-event-slot',eventId:'class',slot:{id:'b',start:'12:00',end:'13:00',days:[3]}}).error);
  assert.ok(applyPlannerCommand(protectedState,{kind:'delete-event',id:'class'}).error);
 }
});


test('local planner backup copy preserves managed timetable and appearance settings without importing unrelated account fields',async()=>{
 let raw;
 const local=createLocalPlannerRepository({async read(){return raw;},async compareAndSwap(expected,next){if((raw?.revision??null)!==expected)return 'conflict';raw=structuredClone(next);return 'saved';}});
 const source={settings:{schoolId:'st-andrews-college',yearGroup:'5th',periodAssignments:{0:{p1:'m'}},needsScheduleSync:false,timetableStyle:'clock',timetableAccentColor:'#123456',studyPlanningMode:'custom',customStudyTimetable:{slots:{}},firstName:'Not planner data',theme:'dark'},subjects:[{id:'m',name:'Maths'}],events:[{id:'e',name:'Maths',type:'class',subjectId:'m',periodBased:true,inSchool:true,slots:[{id:'s',days:[0],start:'08:55',end:'09:35'}]}],flashcardDecks:[{id:'private'}]};
 const result=await local.initializeFromBackup(source);assert.equal(result.status,'saved');
 assert.equal(result.data.schoolPeriods.assignments[0].p1,'m');
 assert.equal(result.data.timetableStyle,'clock');assert.equal(result.data.timetableAccent,'#123456');
 assert.equal(result.data.events[0].managedSchedule,true);assert.equal(raw.snapshot.settings.firstName,undefined);assert.equal(raw.snapshot.settings.theme,undefined);assert.equal(raw.snapshot.flashcardDecks,undefined);
 assert.ok(result.data.selfStudyPreview);
});


test('legacy differential: weekly templates, waking gaps and cumulative deadline cushions across mixed recurring schedules',async()=>{
 const today='2027-01-04';
 const page=await readFile(new URL('../index.html',import.meta.url),'utf8');
 const start=page.indexOf('function isHoliday(date)'),end=page.indexOf('function globalCushion()',start);
 assert.ok(start>=0&&end>start,'legacy planner anchor not found');
 const snapshots=Array.from({length:8},(_,i)=>({
  settings:{termStart:'2027-01-01',termEnd:'2027-01-31'},
  events:[
   scheduleEvent('sleep','Sleep',i%2?'22:30':'23:15',i%2?'07:30':'06:45',{type:'sleep',skipDates:i%3===0?['2027-01-06']:[]}),
   scheduleEvent('maths','Maths','09:00','10:00',{type:'class',subjectId:'m',slots:[{id:'m1',start:'09:00',end:'10:00',days:[0,1,3,4]}]}),
   scheduleEvent('activity','Activity','18:15','19:45',{type:'activity',slots:[{id:'a1',start:'18:15',end:'19:45',days:[i%7]}]}),
   scheduleEvent('study','Study','16:00','17:00',{studyKind:'supervised',inSchool:true,slots:[{id:'s1',start:'16:00',end:'17:00',days:[0,1,3]}]}),
   scheduleEvent('one','One-off','14:00','14:30',{date:'2027-01-05',type:'activity'}),
  ],
  holidays:[{id:'h',name:'Away',kind:i%2?'dayoff':'holiday',start:'2027-01-07',end:'2027-01-07'}],
  exams:[],
  tasks:[{id:'late',title:'Late task',due:'2027-01-03',type:'homework',minutes:15},{id:'a',title:'Maths work',due:'2027-01-04',subjectId:'m',type:'homework',minutes:20+i*10},{id:'b',title:'Report',due:'2027-01-06',type:'project',minutes:70,online:true},{id:'done',title:'Done',due:'2027-01-06',minutes:10,done:true},{id:'c',title:'Other work',due:'2027-01-11',type:'homework',minutes:60}]
 }));
 for(const snapshot of snapshots){
  const legacy=runInNewContext(page.slice(start,end)+'\n({freeIntervals,templateSegmentsForDate,cushions})',{state:snapshot,addDays,mins:readTime,mondayIndex:weekday,localDate:()=>today});
  const data=readPlannerData(snapshot),template=weeklyTimetable(data);
  for(let i=0;i<7;i++){
   const date=addDays(today,i);
   assert.deepEqual(freeIntervals(data,date),JSON.parse(JSON.stringify(legacy.freeIntervals(date))),date);
   assert.deepEqual(template[i].map(s=>[s.eventId,s.start,s.end]),Array.from(legacy.templateSegmentsForDate(date),s=>[s.event.id,s.start,s.end]),date);
  }
  assert.deepEqual(Object.fromEntries(taskCushions(data,today)),JSON.parse(JSON.stringify(legacy.cushions())));
 }
});

test('guest settings share the planner revision and cannot overwrite a concurrent planner change',async()=>{
 let raw;const storage={async read(){return structuredClone(raw);},async compareAndSwap(expected,next){if((raw?.revision??null)!==expected)return 'conflict';raw=structuredClone(next);return 'saved';}};
 const one=createLocalPlannerRepository(storage),two=createLocalPlannerRepository(storage);
 const initial=await one.readWorkspace();
 assert.equal(initial.revision,null);
 const saved=await one.commitWorkspace(initial.revision,current=>({snapshot:{...current,settings:{...current.settings,theme:'dark'},future:{retained:true}}}));
 assert.equal(saved.status,'saved');
 assert.equal((await two.commitWorkspace(initial.revision,current=>({snapshot:{...current,settings:{theme:'light'}}}))).status,'conflict');
 const next=await two.commit(saved.revision,{kind:'save-subject',title:'Mathematics'});
 assert.equal(next.status,'saved');
 assert.equal((await one.commitWorkspace(saved.revision,current=>({snapshot:{...current,settings:{theme:'light'}}}))).status,'conflict');
 const reviewed=await one.readWorkspace();assert.equal(reviewed.snapshot.settings.theme,'dark');
 assert.equal(reviewed.snapshot.subjects.length,1);assert.deepEqual(reviewed.snapshot.future,{retained:true});
 reviewed.snapshot.subjects.length=0;assert.equal((await one.readWorkspace()).snapshot.subjects.length,1);
 assert.equal((await one.commitWorkspace(reviewed.revision,current=>({snapshot:{...current,events:null}}))).status,'rejected');
 assert.equal((await one.readWorkspace()).revision,reviewed.revision);
});

test('general reminders persist independently of tasks and timetable events',()=>{
 const snapshot={settings:{},reminders:[],tasks:[],events:[]};
 const today='2026-12-15';
 const added=applyPlannerCommand(snapshot,{kind:'save-general-reminder',date:today,time:'17:30',text:'Bring guitar',important:false},today).snapshot;
 assert.ok(added);
 assert.equal(added.tasks.length,0);
 const [reminder]=readPlannerData(added).reminders;
 assert.equal(reminder.general,true);
 assert.equal(reminder.time,'17:30');
 assert.equal(reminder.text,'Bring guitar');
 const updated=applyPlannerCommand(added,{kind:'save-general-reminder',id:reminder.id,date:today,time:'',text:'Bring guitar book',important:true},today).snapshot;
 assert.equal(readPlannerData(updated).reminders[0].time,undefined);
 assert.ok(applyPlannerCommand(updated,{kind:'save-general-reminder',date:today,time:'25:00',text:'Invalid',important:false},today).error);
 const done=applyPlannerCommand(updated,{kind:'dismiss-reminder',id:reminder.id},today).snapshot;
 assert.equal(readPlannerData(done).reminders[0].dismissed,true);
 assert.deepEqual(snapshot.reminders,[]);
});
