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
 flashcardDecks:[],
 settings:{schoolId:'st-andrews-college',yearGroup:'5th',needsScheduleSync:true,periodAssignments:{},termStart:'2027-01-01',termEnd:'2027-01-31',timetableStyle:'boxes'},
 subjects:[{id:'m',name:'Maths',active:true,examSubject:true,target:180},{id:'p',name:'Physics',active:true,examSubject:true,target:180},{id:'mu',name:'Music',active:true,examSubject:true,target:60}],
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
 // Empty subject has no assigned work or covered material. A failed
 // automatic start must neither count timer time nor persist a session.
 await guided.getByLabel('Subjects for this session',{exact:true}).selectOption('mu');
 const preview=guided.getByRole('region',{name:'Starting activity recommendation',exact:true});
 await preview.getByRole('heading',{name:'Ready when you are',exact:true}).waitFor();
 const beforeEmpty=await stored(page,variant);
 await guided.getByRole('button',{name:'Start timed study',exact:true}).click();
 await guided.getByText('No eligible activity fits this session.',{exact:false}).waitFor();
 assert.equal(await guided.getByRole('timer',{name:'Current task elapsed'}).count(),0);
 assert.deepEqual(await stored(page,variant),beforeEmpty);
 await guided.getByRole('button',{name:'Start manual timer instead',exact:true}).click();
 await guided.getByRole('timer',{name:'Current task elapsed'}).waitFor();
 accept(page);await guided.getByRole('button',{name:'Finish guided session',exact:true}).click();
 accept(page);await guided.getByRole('button',{name:'Discard session',exact:true}).click();
 assert.deepEqual(await stored(page,variant),beforeEmpty);
 await guided.getByLabel('Subjects for this session',{exact:true}).selectOption('');
 await preview.getByRole('heading',{name:'Suggested starting activity',exact:true}).waitFor();

 await guided.getByText('Experimental recall scheduling',{exact:true}).click();
 const listPilot=guided.getByLabel('Use experimental FSRS scheduling for eligible list recall',{exact:true}),timelinePilot=guided.getByLabel('Use experimental FSRS scheduling for eligible timeline ordering',{exact:true});
 assert.equal(await listPilot.isChecked(),false);assert.equal(await timelinePilot.isChecked(),false);
 accept(page);await timelinePilot.click();await guided.getByText('Scheduling preference saved. Existing due dates remain unchanged.',{exact:true}).waitFor();await saved();
 state=(await stored(page,variant)).snapshot;
 assert.equal(state.settings.recallPilotV1.timelineEnabled,true);assert.equal(state.settings.recallPilotV1.enabled,false);
 const timelineEpoch=state.settings.recallPilotV1.timelineEpoch;
 const typedPilot=guided.getByLabel('Use experimental FSRS scheduling for approved exact typed answers',{exact:true});
 assert.equal(await typedPilot.isChecked(),false);
 accept(page);await typedPilot.click();await guided.getByText('Scheduling preference saved. Existing due dates remain unchanged.',{exact:true}).waitFor();await saved();
 state=(await stored(page,variant)).snapshot;
 assert.equal(state.settings.recallPilotV1.typedEnabled,true);assert.equal(state.settings.recallPilotV1.timelineEpoch,timelineEpoch);
 await typedPilot.click();await guided.getByText('Scheduling preference saved. Existing due dates remain unchanged.',{exact:true}).waitFor();await saved();
 accept(page);await listPilot.click();await guided.getByText('Scheduling preference saved. Existing due dates remain unchanged.',{exact:true}).waitFor();await saved();
 state=(await stored(page,variant)).snapshot;
 assert.equal(state.settings.recallPilotV1.enabled,true);assert.equal(state.settings.recallPilotV1.timelineEpoch,timelineEpoch);
 await timelinePilot.click();await guided.getByText('Scheduling preference saved. Existing due dates remain unchanged.',{exact:true}).waitFor();await saved();
 state=(await stored(page,variant)).snapshot;
 assert.equal(state.settings.recallPilotV1.timelineEnabled,false);assert.equal(state.settings.recallPilotV1.enabled,true);
 await listPilot.click();await guided.getByText('Scheduling preference saved. Existing due dates remain unchanged.',{exact:true}).waitFor();await saved();
 assert.deepEqual((await stored(page,variant)).snapshot.flashcardDecks??[],[]);
 await guided.getByRole('button',{name:'Start timed study',exact:true}).click();
 await guided.getByRole('button',{name:'Minimise guided study',exact:true}).click();
 const compact=panel.getByRole('region',{name:'Active guided study',exact:true});
 await compact.getByRole('timer',{name:'Overall guided study clock',exact:true}).waitFor();
 await page.clock.fastForward(60000);
 await view('Calendar');
 await compact.getByRole('button',{name:'Return to guided study',exact:true}).click();
 await guided.getByRole('button',{name:'Finish task',exact:true}).click();
 await guided.getByRole('button',{name:'Finish session',exact:true}).click();
 await guided.getByLabel('How did the session go?',{exact:true}).selectOption('good');
 await guided.getByText('Homework or projects completed',{exact:true}).click();
 await guided.getByLabel('Algebra worksheet · Maths',{exact:true}).check();
 await guided.getByRole('button',{name:'Save study session log',exact:true}).click();await saved();
 state=(await stored(page,variant)).snapshot;
 assert.equal(state.tasks.find(t=>t.id==='maths-task').done,true);
 assert.equal(state.studySessionLog.length,1);assert.equal(state.studySessionLog[0].overallRating,'good');
 assert.ok(state.studySessionLog[0].durationMinutes>=1);
 await page.reload();
 await panel.getByRole('button',{name:'Open local planner',exact:true}).click();
 await view('Tasks and study plan');
 await panel.getByLabel('Show tasks').selectOption('done');
 await panel.getByText('Algebra worksheet',{exact:false}).first().waitFor();
 assert.equal((await stored(page,variant)).snapshot.studySessionLog.length,1);

 // Use a reviewed chapter in the same local-only planner. The exercise
 // player must not expose a self-check before the first attempt.
 await view('Focus timer');
 const openSetup=async()=>{const summary=guided.getByText('Manage study materials and class progress',{exact:true});if(!await summary.evaluate(el=>el.parentElement.open))await summary.click();};
 const coverage=guided.getByRole('region',{name:'What we covered in class'});
 await openSetup();
 await coverage.getByText('Add chapter or textbook section outline',{exact:true}).click();
 await coverage.getByLabel('Subject',{exact:true}).selectOption('p');
 await coverage.getByLabel('Book or source name',{exact:true}).fill('Test textbook');
 await coverage.getByLabel('Chapter title or number',{exact:true}).fill('Motion');
 await coverage.getByLabel('Section headings, one per line',{exact:true}).fill('Speed\nAcceleration');
 await coverage.getByRole('button',{name:'Add chapter outline',exact:true}).click();await saved();
 await coverage.getByText('Physics · Motion · 0/2 covered',{exact:true}).click();
 await coverage.getByLabel('Class progress for Speed',{exact:true}).selectOption('covered');await saved();
 await guided.getByLabel('Subjects for this session',{exact:true}).selectOption('p');
 await guided.getByRole('button',{name:'Start timed study',exact:true}).click();
 await guided.getByRole('button',{name:'Skip activity',exact:true}).click();
 await guided.getByRole('button',{name:'Choose next activity',exact:true}).click();
 const practice=guided.getByRole('region',{name:'Covered section practice',exact:true});
 await practice.getByRole('heading',{name:'Motion · Speed',exact:true}).waitFor();
 assert.equal(await guided.getByText('Why this activity?',{exact:true}).count(),0);
 await practice.getByText('Change study method',{exact:true}).click();
 await practice.getByRole('radio',{name:'Recall from memory (blurting)',exact:true}).check();
 await practice.getByRole('radio',{name:'Type my response',exact:true}).check();
 const submit=practice.getByRole('button',{name:'Finish attempt and self-check',exact:true});
 assert.equal(await submit.isEnabled(),false);
 assert.equal(await practice.getByText('Compare and correct',{exact:true}).count(),0);
 await practice.getByLabel('My first attempt',{exact:true}).fill('Speed is distance divided by time.');
 await guided.getByRole('button',{name:'Minimise guided study',exact:true}).click();
 await compact.getByRole('button',{name:'Return to guided study',exact:true}).click();
 await practice.getByLabel('My first attempt',{exact:true}).waitFor();
 assert.equal(await practice.getByLabel('My first attempt',{exact:true}).inputValue(),'Speed is distance divided by time.');
 assert.equal(await practice.getByText('Compare and correct',{exact:true}).count(),0);
 await page.reload();
 await panel.getByRole('button',{name:'Open local planner',exact:true}).click();
 await view('Focus timer');
 await guided.getByRole('button',{name:'Resume session',exact:true}).click();
 await practice.getByLabel('My first attempt',{exact:true}).waitFor();
 assert.equal(await practice.getByLabel('My first attempt',{exact:true}).inputValue(),'Speed is distance divided by time.');
 assert.equal(await practice.getByText('Compare and correct',{exact:true}).count(),0);
 assert.equal(JSON.stringify((await stored(page,variant)).snapshot).includes('Speed is distance divided by time.'),false);
 await submit.click();
 await guided.getByRole('button',{name:'Minimise guided study',exact:true}).click();
 await compact.getByRole('button',{name:'Return to guided study',exact:true}).click();
 await practice.getByText('Compare and correct',{exact:true}).waitFor();
 assert.equal(await submit.count(),0);
 await practice.getByText('Compare and correct',{exact:true}).waitFor();
 await practice.getByLabel('I have compared my attempt with my materials and corrected any gaps',{exact:true}).check();
 await practice.getByText('Self-check complete.',{exact:false}).waitFor();
 // The session must not destroy the currently open answer at the deadline.
 await page.clock.fastForward(46*60000);
 await guided.getByText('Time is up. Finish or skip this activity. Extra time is not counted.',{exact:true}).waitFor();
 await practice.getByText('Compare and correct',{exact:true}).waitFor();
 await guided.getByRole('button',{name:'Finish task',exact:true}).click();
 await guided.getByRole('heading',{name:'What did you study?',exact:true}).waitFor();
 await guided.getByRole('button',{name:'Save study session log',exact:true}).click();await saved();
 state=(await stored(page,variant)).snapshot;
 assert.equal(state.studySessionLog.length,2);
 assert.equal(state.studySessionLog[1].learningActivitiesV1.find(a=>a.kind==='chapter-review').practiceMethod,'recall');
 assert.equal(await page.evaluate(()=>Object.keys(sessionStorage).filter(k=>k.endsWith(':answer-draft-v1')).length),0);
 assert.notEqual(state.tasks.find(t=>t.id==='physics-task').done,true);
 // Music listening uses a local recording; the binary never enters the
 // persisted planner snapshot or an AI request.
 await view('Focus timer');
 await openSetup();
 await coverage.getByText('Add chapter or textbook section outline',{exact:true}).click();
 await coverage.getByLabel('Subject',{exact:true}).selectOption('mu');
 await coverage.getByLabel('Book or source name',{exact:true}).fill('Class music materials');
 await coverage.getByLabel('Chapter title or number',{exact:true}).fill('Listening');
 await coverage.getByLabel('Section headings, one per line',{exact:true}).fill('Rhythm');
 await coverage.getByRole('button',{name:'Add chapter outline',exact:true}).click();await saved();
 await coverage.getByText('Music · Listening · 0/1 covered',{exact:true}).click();
 await coverage.getByLabel('Class progress for Rhythm',{exact:true}).selectOption('covered');await saved();
 await guided.getByLabel('Subjects for this session',{exact:true}).selectOption('mu');
 await guided.getByRole('button',{name:'Start timed study',exact:true}).click();
 const audio=guided.getByRole('region',{name:'Local listening recording',exact:true});
 await audio.waitFor();
 const input=audio.getByLabel('Choose local audio recording',{exact:true});
 assert.equal(await input.isEnabled(),false);
 await audio.getByLabel('I confirm the recording is appropriate for this covered section and I can use it',{exact:true}).check();
 // One second of silence in a valid PCM WAV file; no copyrighted media.
 const wav=Buffer.alloc(44+16000);wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
 wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);
 wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(16000,40);
 await input.setInputFiles({name:'local-test.wav',mimeType:'audio/wav',buffer:wav});
 await audio.locator('audio[src^="blob:"]').waitFor();
 assert.equal(JSON.stringify((await stored(page,variant)).snapshot).includes('local-test.wav'),false);
 await audio.getByRole('button',{name:'Remove recording',exact:true}).click();
 assert.equal(await audio.locator('audio').count(),0);
 await guided.getByRole('button',{name:'Skip activity',exact:true}).click();
 // The remaining candidate may be a deck-creation suggestion; explicitly
 // skip any such task before asserting that the automatic session is exhausted.
 for(let i=0;i<4;i++){
  await guided.getByRole('button',{name:'Choose next activity',exact:true}).click();
  const skip=guided.getByRole('button',{name:'Skip activity',exact:true});
  const ended=guided.getByText('No more activities fit.',{exact:false});
  await skip.or(ended).waitFor();
  if(await ended.count())break;
  await skip.click();
 }
 await guided.getByText('No more activities fit.',{exact:false}).waitFor();
 assert.equal(await guided.getByRole('timer',{name:'Current task elapsed'}).count(),0);
 accept(page);await guided.getByRole('button',{name:'Discard session',exact:true}).click();
 // Indexed PDF-only practice, including a multi-page marking scheme. Use
 // deterministic local route fixtures rather than live copyrighted PDFs.
 const archiveRoot='https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/';
 const paperPath='jc/maths/2025/paper-higher-level-ev.pdf',schemePath='jc/maths/2025/sec-marking-schemes/JC003ALP000EV.pdf';
 const manifest=[{level:'jc',subjectId:'maths',subjectName:'Mathematics',year:2025,label:'Higher Level',language:'english-version',file:paperPath,bytes:100},{level:'jc',subjectId:'maths',subjectName:'Mathematics',year:2025,label:'Marking Scheme - Higher Level',language:'english-version',file:schemePath,bytes:100}];
 const headers={'access-control-allow-origin':'*'};
 let paperReads=0,schemeReads=0;
 await page.route(archiveRoot+'manifest.json',r=>r.fulfill({json:manifest,headers}));
 await page.route(archiveRoot+paperPath,r=>{paperReads++;return r.fulfill({contentType:'application/pdf',body:'%PDF-1.7 synthetic test fixture',headers});});
 await page.route(archiveRoot+schemePath,r=>{schemeReads++;return r.fulfill({contentType:'application/pdf',body:'%PDF-1.7 synthetic test fixture',headers});});
 await page.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/pdf.min.mjs',r=>r.fulfill({contentType:'application/javascript',headers,body:`export const GlobalWorkerOptions={};export function getDocument(){return {destroy:async()=>{},promise:Promise.resolve({numPages:28,destroy:async()=>{},getPage:async n=>({getViewport:({scale})=>({width:200*scale,height:280*scale}),render:({canvas})=>{const c=canvas.getContext('2d');c.fillRect(20,20,40,40);return {promise:Promise.resolve(),cancel(){}};},cleanup(){},getTextContent:async()=>({items:[{str:'Synthetic page '+n,hasEOL:true}]})})})};}`}));
 await openSetup();
 await coverage.getByText('Add chapter or textbook section outline',{exact:true}).click();
 await coverage.getByLabel('Subject',{exact:true}).selectOption('m');
 await coverage.getByLabel('Book or source name',{exact:true}).fill('Synthetic geometry outline');
 await coverage.getByLabel('Chapter title or number',{exact:true}).fill('Geometry');
 await coverage.getByLabel('Section headings, one per line',{exact:true}).fill('Area\nRatio\nProportion\nVolume of a cylinder\nUnit conversion');
 await coverage.getByRole('button',{name:'Add chapter outline',exact:true}).click();await saved();
 await coverage.getByText('Maths · Geometry · 0/5 covered',{exact:true}).click();
 const geometry=coverage.locator('details').filter({hasText:'Maths · Geometry · 0/5 covered'});
 const areaRow=geometry.locator('.sl-row').filter({has:page.getByLabel('Class progress for Area',{exact:true})});
 await areaRow.getByRole('button',{name:'Edit topic labels',exact:true}).click();
 await geometry.getByLabel('Reviewed topic labels, one per line',{exact:true}).fill('Area of shapes');
 await geometry.getByLabel('I checked these labels against this section',{exact:true}).check();
 await geometry.getByRole('button',{name:'Save reviewed topic labels',exact:true}).click();await saved();
 assert.deepEqual((await stored(page,variant)).snapshot.settings.learningCoverageV1.chapters.find(c=>c.title==='Geometry').sections.find(s=>s.title==='Area').topicTags,['Area of shapes']);
 for(const title of ['Area','Ratio','Proportion','Volume of a cylinder','Unit conversion']){
  await coverage.getByLabel('Class progress for '+title,{exact:true}).selectOption('covered');await saved();
 }
 const library=guided.getByRole('region',{name:'Private study materials',exact:true});
 await openSetup();
 await library.getByText('Add a private material source',{exact:true}).click();
 await library.getByLabel('Subject',{exact:true}).selectOption('m');
 await library.getByLabel('Source type',{exact:true}).selectOption('sec-paper');
 await library.getByLabel('Source title',{exact:true}).fill('Synthetic SEC practice');
 await library.getByLabel('I am authorised to use this material privately',{exact:true}).check();
 await library.getByRole('button',{name:'Save material source',exact:true}).click();await saved();
 await openSetup();
 await library.getByText('Batch question import',{exact:true}).click();
 await library.getByLabel('Batch material source',{exact:true}).selectOption({label:'Synthetic SEC practice'});
 const batch=library.getByRole('region',{name:'Indexed exam question batch',exact:true});
 await batch.getByLabel('Indexed exam cycle',{exact:true}).selectOption('jc');
 await batch.getByRole('button',{name:'Load indexed exam catalogue',exact:true}).click();
 await batch.getByLabel('Search indexed questions',{exact:true}).fill('2025 area');
 await batch.getByLabel('2025 · Question 7 · Area · 60 marks',{exact:true}).check();
 await batch.getByRole('button',{name:'Prepare 1 question drafts',exact:true}).click();
 await batch.getByRole('button',{name:'Prepare blank drafts for original-PDF self-check',exact:true}).click();
 await batch.getByRole('button',{name:'Add exact section and topic-label matches across unreviewed drafts',exact:true}).click();
 await batch.getByText('Needs review · 2025 · Question 7',{exact:true}).click();
 assert.equal(await batch.getByLabel('Original question',{exact:true}).count(),0);
 await batch.getByLabel('I verified the question, source, marks and complete required scope against the original',{exact:true}).check();
 await page.waitForFunction(()=>Object.keys(sessionStorage).some(k=>k.includes(':indexed-import-v1:')));
 await page.reload();
 await panel.getByRole('button',{name:'Open local planner',exact:true}).click();
 await view('Focus timer');
 await openSetup();
 await library.getByText('Batch question import',{exact:true}).click();
 await library.getByLabel('Batch material source',{exact:true}).selectOption({label:'Synthetic SEC practice'});
 await batch.getByRole('button',{name:'Recover saved import drafts',exact:true}).click();
 await batch.getByText('Recovered 1 draft(s); 0 already saved. Review each again.',{exact:true}).waitFor();
 await batch.getByText('Needs review · 2025 · Question 7',{exact:true}).click();
 assert.equal(await batch.getByLabel('Use original PDF only (self-check, no AI marking)',{exact:true}).isChecked(),true);
 assert.equal(await batch.getByLabel('I verified the question, source, marks and complete required scope against the original',{exact:true}).isChecked(),false);
 await batch.getByLabel('I verified the question, source, marks and complete required scope against the original',{exact:true}).check();
 await batch.getByRole('button',{name:'Save 1 reviewed question together',exact:true}).click();await saved();
 await page.waitForFunction(()=>!Object.keys(sessionStorage).some(k=>k.includes(':indexed-import-v1:')));
 state=(await stored(page,variant)).snapshot;
 const q=state.settings.studyMaterialsV1.questions.find(q=>q.reference==='Question 7');
 assert.equal(q.referenceOnly,true);assert.equal(q.sectionIds.length,5);
 assert.equal(q.archive.paperEndPage,16);assert.equal(q.archive.schemeEndPage,16);
 assert.equal(q.solution,'');assert.equal(paperReads,0);assert.equal(schemeReads,0);
 await guided.getByLabel('Subjects for this session',{exact:true}).selectOption('m');
 await guided.getByRole('button',{name:'Start timed study',exact:true}).click();
 const reviewed=guided.getByRole('region',{name:'Reviewed material question',exact:true});
 await reviewed.getByRole('img',{name:'Rendered PDF page 14',exact:true}).waitFor();
 assert.equal(await reviewed.getByRole('region',{name:'Original marking scheme review',exact:true}).count(),0);
 assert.equal(schemeReads,0);
 await reviewed.getByRole('button',{name:'Next question page',exact:true}).click();
 await reviewed.getByRole('img',{name:'Rendered PDF page 15',exact:true}).waitFor();
 await reviewed.getByRole('button',{name:'Next question page',exact:true}).click();
 await reviewed.getByRole('img',{name:'Rendered PDF page 16',exact:true}).waitFor();
 assert.equal(await reviewed.getByRole('button',{name:'Next question page',exact:true}).isEnabled(),false);
 assert.equal(await reviewed.getByRole('button',{name:'Mark my attempt',exact:true}).count(),0);
 await reviewed.getByLabel('I finished my attempt on paper',{exact:true}).check();
 await reviewed.getByRole('button',{name:'Submit for self-check',exact:true}).click();
 const schemeReview=reviewed.getByRole('region',{name:'Original marking scheme review',exact:true});
 await schemeReview.getByRole('link',{name:'Open marking scheme PDF page 16',exact:true}).waitFor();
 assert.equal(await schemeReview.getByRole('link').count(),3);
 assert.equal(await schemeReview.getByRole('link',{name:'Open marking scheme PDF page 14',exact:true}).getAttribute('href'),archiveRoot+schemePath+'#page=14');
 assert.equal(schemeReads,0);assert.ok(paperReads>0);
 await reviewed.getByRole('radio',{name:'I compared my work and need another attempt tomorrow',exact:true}).check();
 await guided.getByRole('button',{name:'Minimise guided study',exact:true}).click();
 await compact.getByRole('button',{name:'Return to guided study',exact:true}).click();
 assert.equal(await reviewed.getByRole('radio',{name:'I compared my work and need another attempt tomorrow',exact:true}).isChecked(),true);
 await page.clock.fastForward(60000);
 await guided.getByRole('button',{name:'Finish task',exact:true}).click();
 await guided.getByRole('button',{name:'Finish session',exact:true}).click();
 await guided.getByRole('button',{name:'Save study session log',exact:true}).click();await saved();
 state=(await stored(page,variant)).snapshot;
 assert.equal(state.settings.studyMaterialsV1.attempts.length,0);
 assert.ok(state.studySessionLog.at(-1).learningActivitiesV1.some(a=>a.id==='material:'+q.id&&a.outcome==='finished'));
 assert.deepEqual(state.studySessionLog.at(-1).learningActivitiesV1.find(a=>a.id==='material:'+q.id).materialCheck,{result:'retry',reviewedAt:q.reviewedAt,scopeKey:JSON.stringify([...q.sectionIds].sort())});

 // Opted-in single-question recovery works without an AI provider.
 await openSetup();
 await library.getByText('Add a private material source',{exact:true}).click();
 await library.getByLabel('Subject',{exact:true}).selectOption('p');
 await library.getByLabel('Source type',{exact:true}).selectOption('school-exam');
 await library.getByLabel('Source title',{exact:true}).fill('Synthetic class test');
 await library.getByLabel('I am authorised to use this material privately',{exact:true}).check();
 await library.getByRole('button',{name:'Save material source',exact:true}).click();await saved();
 await openSetup();
 await library.getByText('Add a reviewed question',{exact:true}).click();
 await library.getByLabel('Source',{exact:true}).selectOption({label:'Synthetic class test'});
 await library.getByLabel('Keep this unfinished question in this browser tab',{exact:true}).check();
 await library.getByLabel('Page, question and subpart reference',{exact:true}).fill('Synthetic Q1');
 await library.getByLabel('Original question wording',{exact:true}).fill('State the relationship between speed, distance and time.');
 await library.getByLabel('Reviewed solution or marking guidance (optional)',{exact:true}).fill('Speed equals distance divided by time.');
 await library.getByLabel('Original student workings (optional)',{exact:true}).fill('Synthetic previous response');
 await library.getByLabel('Maximum marks (optional)',{exact:true}).fill('4');
 await library.getByLabel('Teacher-awarded marks (optional)',{exact:true}).fill('2');
 await library.getByLabel('Motion · Speed (covered)',{exact:true}).check();
 await library.getByLabel('I checked the wording, source, required sections and any recorded marks against the original',{exact:true}).check();
 await page.waitForFunction(()=>Object.keys(sessionStorage).some(k=>k.includes(':question-import-v1:')&&sessionStorage.getItem(k).includes('Synthetic previous response')));
 assert.equal(JSON.stringify((await stored(page,variant)).snapshot).includes('Synthetic previous response'),false);
 await page.reload();
 await panel.getByRole('button',{name:'Open local planner',exact:true}).click();
 await view('Focus timer');
 await openSetup();
 await library.getByText('Add a reviewed question',{exact:true}).click();
 await library.getByLabel('Source',{exact:true}).selectOption({label:'Synthetic class test'});
 await library.getByRole('button',{name:'Recover unfinished question',exact:true}).click();
 assert.equal(await library.getByLabel('Original student workings (optional)',{exact:true}).inputValue(),'Synthetic previous response');
 assert.equal(await library.getByLabel('Teacher-awarded marks (optional)',{exact:true}).inputValue(),'2');
 assert.equal(await library.getByLabel('Motion · Speed (covered)',{exact:true}).isChecked(),true);
 assert.equal(await library.getByLabel('I checked the wording, source, required sections and any recorded marks against the original',{exact:true}).isChecked(),false);
 await library.getByLabel('I checked the wording, source, required sections and any recorded marks against the original',{exact:true}).check();
 await library.getByRole('button',{name:'Save reviewed question',exact:true}).click();await saved();
 await page.waitForFunction(()=>!Object.keys(sessionStorage).some(k=>k.includes(':question-import-v1:')));
 state=(await stored(page,variant)).snapshot;
 const recovered=state.settings.studyMaterialsV1.questions.find(q=>q.reference==='Synthetic Q1');
 assert.equal(recovered.teacherMarks,2);assert.equal(recovered.originalWorkings,'Synthetic previous response');
 // A reviewed section dependency persists without changing class coverage.
 await openSetup();
 const dependency=coverage.getByText('Reviewed section prerequisites (0)',{exact:true});
 await dependency.click();
 await coverage.getByLabel('Prerequisite subject',{exact:true}).selectOption('p');
 await coverage.getByLabel('Section needed first',{exact:true}).selectOption({label:'Motion · Speed'});
 await coverage.getByLabel('Section that depends on it',{exact:true}).selectOption({label:'Motion · Acceleration'});
 await coverage.getByLabel('I reviewed this prerequisite relationship',{exact:true}).check();
 await coverage.getByRole('button',{name:'Save section prerequisite',exact:true}).click();
 await coverage.getByText('Reviewed section prerequisites (1)',{exact:true}).waitFor();await saved();
 state=(await stored(page,variant)).snapshot;
 const motion=state.settings.learningCoverageV1.chapters.find(c=>c.title==='Motion');
 assert.deepEqual(state.settings.learningCoverageV1.dependencies,[{before:motion.sections[0].id,after:motion.sections[1].id}]);
 assert.equal(motion.sections[1].status,'unseen');
 accept(page);await coverage.getByRole('button',{name:'Remove prerequisite',exact:true}).click();
 await coverage.getByText('Reviewed section prerequisites (0)',{exact:true}).waitFor();await saved();
 assert.equal((await stored(page,variant)).snapshot.settings.learningCoverageV1.dependencies,undefined);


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
