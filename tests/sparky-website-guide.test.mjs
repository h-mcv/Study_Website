import test from 'node:test';
import assert from 'node:assert/strict';
import {guideEntries,lookupWebsiteGuide,websiteGuide} from '../preview/src/features/assistant/website-guide.ts';
import {buildSparkyRequest,sparkyContext} from '../preview/src/features/assistant/sparky-model.ts';
import {assistantToolContext} from '../preview/src/features/assistant/assistant-tools.ts';
import {previewTools,toolVisible,toolAvailable} from '../preview/src/tools.ts';
test('reference covers every available registered tool and uses current visibility',()=>{
 for(const brand of ['lc','jc']){
  const entries=guideEntries(brand);
  assert.equal(new Set(entries.map(row=>row.id)).size,entries.length);
  for(const slug of Object.keys(previewTools)){
   const row=entries.find(x=>x.id==='tool-'+slug);
   assert.equal(Boolean(row),toolAvailable(slug,brand),slug);
   if(row)assert.equal(row.body.startsWith('Visible tool.'),toolVisible(slug,brand),slug);
  }
  assert.ok(entries.find(x=>x.id==='tool-index'));
  assert.ok(entries.find(x=>x.id==='settings-index'));
 }
 assert.ok(websiteGuide.length>=35);
 assert.ok(guideEntries('lc').some(x=>x.id==='courses'));
 assert.ok(!guideEntries('jc').some(x=>x.id==='courses'));
 assert.ok(!guideEntries('jc').some(x=>x.id==='tool-cao-points-calculator'));
});
test('retrieves relevant detailed guidance rather than the whole document',()=>{
 const samples=[
  ['How do I make the sidebar always collapsed?','appearance'],
  ['How do I change timetable to monochrome?','timetable-style'],
  ['Where do I recover deleted flashcard decks?','data'],
  ['How can I hide courses I am ineligible for?','courses'],
  ['How does the SUVAT calculator work?','tool-suvat-calculator'],
  ['How do I use my Garmin watch pairing code?','connections'],
  ['List all settings','settings-index'],
  ['List all tools on the website','tool-index']
 ];
 for(const [query,id] of samples){
  const found=lookupWebsiteGuide(query);
  assert.ok(found.some(row=>row.id===id),query+' => '+found.map(row=>row.id).join(', '));
  assert.ok(JSON.stringify(found).length<=4200);
  assert.ok(found.length<=8);
 }
 assert.equal(lookupWebsiteGuide('Hello').length,0);
 assert.ok(lookupWebsiteGuide('How do I do that?','lc','How do I pair my Garmin watch?').some(row=>row.id==='connections'));
 assert.equal(lookupWebsiteGuide('How do I use Maths Helper?','lc','',0).length,0);
});
test('website help works without private study context and remains read-only',()=>{
 const req=buildSparkyRequest('How do I change my theme?', '2026-12-15', []);
 const data=JSON.parse(req.text);
 assert.ok(data.websiteReference.some(row=>row.id==='appearance'));
 assert.equal(data.studyContext,undefined);
 assert.equal(data.toolContext,undefined);
 assert.match(req.system,/read-only/);
 assert.equal(data.websiteCycle,'lc');
 const jc=JSON.parse(buildSparkyRequest('List all tools and pages','2026-12-15',[],undefined,false,undefined,false,'jc').text);
 assert.equal(jc.websiteCycle,'jc');
 assert.ok(!jc.websiteReference.some(row=>row.id==='courses'||row.id==='points'||row.id==='tool-cao-points-calculator'));
});
test('reference and large shared account context stay inside the request limit',()=>{
 const snapshot={settings:{private:'SECRET PRIVATE SETTINGS'},subjects:[{id:'secret-subject',name:'Maths'}],tasks:Array.from({length:300},(_,i)=>({id:'secret-task-'+i,title:'Homework '+i+' '+ 'x'.repeat(100),subjectId:'secret-subject',type:'homework',due:'2026-12-20'}))};
 const question='How do I change the timetable appearance?';
 const req=buildSparkyRequest(question,'2026-12-15',[],sparkyContext(snapshot,'2026-12-15'),true,assistantToolContext(snapshot,question));
 assert.ok(req.system.length+req.text.length<=22000);
 assert.doesNotMatch(req.text,/SECRET PRIVATE SETTINGS|secret-subject|secret-task/);
});
