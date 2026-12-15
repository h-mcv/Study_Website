import {checkFoundationComponents} from './stage-one-foundations.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {build,preview} from 'vite';

// Dedicated synthetic, local-only scenario. Use a fresh browser context per brand.
// The lead-owned shared browser runner can import checkPlannerParity.
const today='2027-01-04';
const fixture={
 settings:{schoolId:'st-andrews-college',yearGroup:'5th',needsScheduleSync:true,periodAssignments:{},termStart:'2027-01-01',termEnd:'2027-01-31',timetableStyle:'boxes'},
 subjects:[{id:'m',name:'Maths',active:true,examSubject:true,target:180},{id:'p',name:'Physics',active:true,examSubject:true,target:180}],
 events:[
  {id:'class',name:'Maths class',type:'class',subjectId:'m',inSchool:true,teacher:'Original teacher',details:'Original notes',date:'',skipDates:[],slots:[{id:'class-slot',days:[0],start:'08:55',end:'09:35'}],extra:'retain'},
  {id:'self',name:'Independent study',type:'study',subjectId:'m',studyKind:'self',skippable:true,date:'',skipDates:[],slots:[{id:'self-slot',days:[1],start:'16:00',end:'17:00'}]},
  {id:'school-study',name:'Evening Study',type:'study',studyKind:'supervised',skippable:false,inSchool:true,date:'',skipDates:[],slots:[{id:'school-slot',days:[0],start:'16:15',end:'17:30'}]},
 ],
 tasks:[
  {id:'maths-task',title:'Algebra worksheet',subjectId:'m',type:'homework',due:'2027-01-05',minutes:30,important:true},
  {id:'physics-task',title:'Physics reading',subjectId:'p',type:'homework',due:'2027-01-10',minutes:25},
 ],
};
async function stored(page,variant){
 return page.evaluate(async brand=>new Promise((resolve,reject)=>{
  const request=indexedDB.open('studylc-react-preview-planner',1);
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{
   const db=request.result,transaction=db.transaction('planners','readonly'),read=transaction.objectStore('planners').get(brand);
   read.onsuccess=()=>resolve(read.result);
   read.onerror=()=>reject(read.error);
   transaction.oncomplete=()=>db.close();transaction.onabort=()=>db.close();
  };
 }),variant);
}
const accept=page=>page.once('dialog',dialog=>dialog.accept());
export async function checkPlannerParity(page,origin,variant){
 await page.clock.install({time:new Date(today+'T08:00:00Z')});
 await page.goto(origin);
 await page.getByLabel('Open study backup').setInputFiles({name:'planner-fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});
 await page.getByRole('navigation',{name:'Backup sections'}).getByRole('button',{name:'Planner',exact:true}).click();
 await page.getByRole('button',{name:'Copy to local planner',exact:true}).click();
 await page.getByText('Copied to the local planner.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Clear backup',exact:true}).click();
 const panel=page.getByRole('region',{name:'Local study planner'});
 const nav=panel.getByRole('navigation',{name:'Planner views'});
 const view=name=>nav.getByRole('button',{name,exact:true}).click();
 const saved=()=>panel.getByText('Saved on this device.',{exact:true}).waitFor();
 await view('Timetable');
 await panel.getByText("School period timetable · St Andrew's College",{exact:true}).click();
 const sync=panel.getByRole('button',{name:'Apply school matches',exact:true});
 await sync.waitFor();accept(page);await sync.click();await saved();
 let state=(await stored(page,variant)).snapshot;
 assert.equal(state.settings.needsScheduleSync,false);
 assert.equal(state.settings.periodAssignments[0].p1,'m');
 assert.deepEqual(state.events.find(e=>e.id==='class'),{...fixture.events[0],periodBased:true});
 assert.equal(state.events.find(e=>e.id==='school-study').presetKey,'evening-study');
 await panel.getByLabel('Timetable day',{exact:true}).selectOption({label:'Monday'});
 const monday=panel.getByRole('region',{name:'Monday',exact:true});
 await monday.getByRole('button',{name:'Edit teacher or notes',exact:true}).first().click();
 await panel.getByLabel('Room or teacher',{exact:true}).fill('Room 12');
 await panel.getByRole('button',{name:'Save event details',exact:true}).click();await saved();
 state=(await stored(page,variant)).snapshot;
 assert.equal(state.events.find(e=>e.id==='class').teacher,'Room 12');
 assert.equal(state.events.find(e=>e.id==='class').slots[0].id,'class-slot');

 await view('Calendar');
 await panel.getByLabel('Planner date').fill('2027-01-05');
 await panel.getByRole('button',{name:'Move this occurrence',exact:true}).click();
 await panel.getByLabel('New date',{exact:true}).fill('2027-01-06');
 await panel.getByLabel('New start',{exact:true}).fill('18:00');
 await panel.getByLabel('New end',{exact:true}).fill('19:00');
 await panel.getByRole('button',{name:'Move occurrence',exact:true}).click();await saved();
 state=(await stored(page,variant)).snapshot;
 assert.deepEqual(state.events.find(e=>e.id==='self').skipDates,['2027-01-05']);
 const replacement=state.events.find(e=>e.replacesEventId==='self');
 assert.equal(replacement.replacesDate,'2027-01-05');assert.equal(replacement.date,'2027-01-06');
 await panel.getByLabel('Planner date').fill('2027-01-06');
 const restore=panel.getByRole('button',{name:'Restore original time',exact:true});
 await restore.waitFor();accept(page);await restore.click();await saved();
 state=(await stored(page,variant)).snapshot;
 assert.deepEqual(state.events.find(e=>e.id==='self'),fixture.events[1]);
 assert.ok(!state.events.some(e=>e.id===replacement.id));

 // Printing is a read-only operation and must use the exact selected schedule.
 await view('Timetable');
 const beforePrint=await stored(page,variant);
 await panel.getByRole('button',{name:'Print weekly pattern',exact:true}).click();
 const sheet=panel.getByRole('region',{name:'Schedule print preview',exact:true});
 await sheet.getByRole('heading',{name:'Regular weekly timetable',exact:true}).waitFor();
 await page.evaluate(()=>{window.print=()=>{window.__plannerPrintedText=document.querySelector('[data-print-active]')?.textContent??'';};});
 await sheet.getByRole('button',{name:'Print / Save as PDF',exact:true}).click();
 assert.match(await page.evaluate(()=>window.__plannerPrintedText),/Maths class/);
 assert.equal(await page.locator('[data-print-active]').count(),0);
 await sheet.getByRole('button',{name:'Close print preview',exact:true}).click();
 await panel.getByRole('button',{name:'Print this week’s schedule',exact:true}).click();
 await sheet.getByText('No saved study activities.',{exact:true}).first().waitFor();
 await sheet.getByRole('button',{name:'Print / Save as PDF',exact:true}).click();
 assert.match(await page.evaluate(()=>window.__plannerPrintedText),/Timetable · week of/);
 await sheet.getByRole('button',{name:'Close print preview',exact:true}).click();
 assert.deepEqual(await stored(page,variant),beforePrint);

 for(const style of ['outline','monochrome','table','periods','agenda','day','subject','gantt','clock','boxes']){
  await view('Planner settings');
  await panel.getByLabel('Timetable style',{exact:true}).selectOption(style);
  await panel.getByRole('button',{name:'Save timetable appearance',exact:true}).click();await saved();
  assert.equal((await stored(page,variant)).snapshot.settings.timetableStyle,style);
  await view('Timetable');
  await panel.getByLabel('Timetable day',{exact:true}).selectOption({label:'Monday'});
  const visual=panel.getByRole('region',{name:'Visual timetable',exact:true});
  if(style==='agenda'){assert.equal(await visual.count(),0);continue;}
  await visual.waitFor();
  const chip=visual.getByRole('button',{name:/View timetable details: Monday.*Maths class/}).first();
  await chip.waitFor();await chip.focus();await chip.press('Enter');
  assert.match(await page.evaluate(()=>document.activeElement?.id??''),/^planner-event-/);
 }

 await view('Tasks and study plan');
 await panel.getByLabel('Filter by subject',{exact:true}).selectOption('m');
 await panel.getByLabel('Important tasks only',{exact:true}).check();
 assert.equal(await panel.getByText('Physics reading',{exact:true}).count(),0);
 await panel.getByRole('button',{name:'Reschedule Algebra worksheet',exact:true}).click();
 await panel.getByLabel('New due date',{exact:true}).fill('2027-01-07');
 await panel.getByRole('button',{name:'Save new deadline',exact:true}).click();await saved();
 assert.equal((await stored(page,variant)).snapshot.tasks.find(t=>t.id==='maths-task').due,'2027-01-07');

 await view('Recommended study');
 await panel.getByRole('button',{name:'Recommend study session',exact:true}).click();
 const recommendation=panel.getByRole('region',{name:'Recommended session',exact:true});
 await recommendation.waitFor();
 const beforeBooking=(await stored(page,variant)).snapshot;
 const book=recommendation.getByRole('button',{name:'Book reviewed study blocks',exact:true});
 await book.waitFor();accept(page);await book.click();await saved();
 state=(await stored(page,variant)).snapshot;
 assert.deepEqual(state.tasks,beforeBooking.tasks);
 const newBookings=state.events.filter(e=>e.studyRecommendation);
 assert.ok(newBookings.length>0&&newBookings.every(e=>e.studyKind==='self'&&e.autoGenerated===false));
 assert.ok(newBookings.every(e=>e.date===today));
 
 await view('Study plan');
 await panel.getByText('Weekly self-study automation',{exact:true}).click();
 await panel.getByRole('button',{name:'Refresh weekly proposal',exact:true}).click();
 await panel.getByText('Proposal refreshed.',{exact:true}).waitFor();
 const apply=panel.getByRole('button',{name:'Apply reviewed self-study plan',exact:true});
 await apply.waitFor();accept(page);await apply.click();await saved();
 state=(await stored(page,variant)).snapshot;
 assert.ok(state.events.some(e=>e.autoGenerated===true&&e.studyKind==='self'));
 assert.equal(state.events.find(e=>e.id==='school-study').slots[0].id,'school-slot');

 await view('Focus timer');
 const guided=panel.getByRole('region',{name:'Guided study mode'});
 await guided.getByRole('button',{name:'Start manual timer instead',exact:true}).click();
 await guided.getByRole('button',{name:'Minimise guided study',exact:true}).click();
 const compact=panel.getByRole('region',{name:'Active guided study',exact:true});
 await compact.getByRole('timer',{name:'Overall guided study clock',exact:true}).waitFor();
 await page.clock.fastForward(60000);
 await view('Calendar');
 await compact.getByRole('button',{name:'Return to guided study',exact:true}).click();
 await guided.getByRole('button',{name:'Finish task',exact:true}).click();
 await guided.getByRole('button',{name:'Take a break, then next task',exact:true}).click();
 await guided.getByRole('button',{name:'Play a quick game',exact:true}).click();
 const breakGames=guided.getByRole('region',{name:'Study break games',exact:true});
 await breakGames.getByRole('button',{name:'2048',exact:true}).click();
 await breakGames.getByRole('group',{name:'2048 board',exact:true}).waitFor();
 await page.clock.fastForward(120000);
 await guided.getByRole('button',{name:'Start Task 2',exact:true}).click();
 assert.equal(await breakGames.count(),0);
 await guided.getByRole('button',{name:'Finish task',exact:true}).click();
 await guided.getByRole('button',{name:'Finish session',exact:true}).click();
 await guided.getByRole('group',{name:'How did the session go?',exact:true}).getByRole('button',{name:'Good',exact:true}).click();
 await guided.getByLabel('Algebra worksheet · Maths',{exact:true}).check();
 await guided.getByLabel('Physics reading · Physics',{exact:true}).check();
 // A checklist selection can become obsolete while reviewing a session.
 // Finish that homework separately, without silently dropping the other selection.
 await guided.getByRole('button',{name:'Minimise session review',exact:true}).click();
 await view('Tasks and study plan');
 await panel.getByRole('button',{name:'Complete Physics reading',exact:true}).click();await saved();
 await compact.getByRole('button',{name:'Return to guided study',exact:true}).click();
 const saveLog=guided.getByRole('button',{name:'Save study session log',exact:true});
 await guided.getByText('Some selected homework or topics are no longer available.',{exact:false}).waitFor();
 assert.equal(await saveLog.isDisabled(),true);
 assert.equal(await guided.getByLabel('Physics reading · Physics',{exact:true}).count(),0);
 await guided.getByRole('button',{name:'Remove unavailable selections',exact:true}).click();
 assert.equal(await guided.getByLabel('Algebra worksheet · Maths',{exact:true}).isChecked(),true);
 assert.equal(await saveLog.isEnabled(),true);
 await saveLog.click();await saved();
 state=(await stored(page,variant)).snapshot;
 assert.equal(state.tasks.find(t=>t.id==='maths-task').done,true);
 assert.equal(state.tasks.find(t=>t.id==='physics-task').done,true);
 assert.equal(state.studySessionLog.length,1);assert.equal(state.studySessionLog[0].overallRating,'good');
 assert.ok(state.studySessionLog[0].durationMinutes>=1&&state.studySessionLog[0].durationMinutes<3,'Break-game time is not focused study');
 await page.reload();
 await panel.getByRole('button',{name:'Open local planner',exact:true}).click();
 await view('Tasks and study plan');
 await panel.getByLabel('Show tasks').selectOption('done');
 await panel.getByText('Algebra worksheet',{exact:false}).first().waitFor();
 assert.equal((await stored(page,variant)).snapshot.studySessionLog.length,1);
 // Keep the focus screen open across a wall-clock change; the scheduled
 // option must be refreshed and stop at 17:30, not one minute after starting.
 await view('Focus timer');
 await page.clock.setSystemTime(new Date(today+'T17:29:30Z'));
 await page.clock.fastForward(1000);
 const scheduled=guided.getByRole('button',{name:'Start scheduled manual timer',exact:true});
 await scheduled.waitFor();
 await scheduled.click();
 await guided.getByRole('timer',{name:'Current task elapsed',exact:true}).waitFor();
 await page.clock.fastForward(32000);
 await guided.getByRole('heading',{name:'What did you study?',exact:true}).waitFor();
 accept(page);
 await guided.getByRole('button',{name:'Discard session',exact:true}).click();
 await guided.getByRole('button',{name:'Start timed study',exact:true}).waitFor();
 assert.equal((await stored(page,variant)).snapshot.studySessionLog.length,1);
}

async function main(){
 const temporary=await fs.mkdtemp(path.join(os.tmpdir(),'planner-parity-'));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.STUDY_CHROME_BIN});
  for(const variant of ['lc','jc']){
   process.env.SITE_VARIANT=variant;
   const outDir=path.join(temporary,variant);
   await build({build:{outDir}});
   const server=await preview({build:{outDir},preview:{host:'127.0.0.1',port:0,strictPort:true}});
   const origin='http://127.0.0.1:'+server.httpServer.address().port;
   const context=await browser.newContext({viewport:variant==='lc'?{width:1280,height:900}:{width:390,height:844}});
   try{
    const unexpected=[],errors=[];
    await context.route('**/*',route=>{if(new URL(route.request().url()).origin===origin)return route.continue();unexpected.push(route.request().url());return route.abort();});
    const page=await context.newPage();page.setDefaultTimeout(10000);page.on('pageerror',error=>errors.push(error.message));
    await checkPlannerParity(page,origin,variant);
    assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
    console.log(variant+': planner parity scenarios passed');
   }finally{await context.close();await new Promise((resolve,reject)=>server.httpServer.close(err=>err?reject(err):resolve()));}
  }
 }finally{await browser?.close();await fs.rm(temporary,{recursive:true,force:true});}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){await main();await checkFoundationComponents();}
