import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {buildControlReference,extractControls} from '../scripts/website-control-reference.ts';
import {controlReference,guideEntries,lookupWebsiteGuide} from '../preview/src/features/assistant/website-guide.ts';
import {buildSparkyRequest} from '../preview/src/features/assistant/sparky-model.ts';

test('static control extraction preserves labels, area and source location without handler code',()=>{
 const source='<NativeButton onClick={save}>Save dates</NativeButton>\n<Button aria-label="Delete series" onClick={()=>remove(privateRecord)}>×</Button>\n<NativeInput placeholder="Search subjects…" />\n<Button>{open?"Close":"Open settings"}</Button>';
 const rows=extractControls(source,'features/planner/LegacyTimetable.tsx');
 assert.ok(rows.some(x=>x.label==='Save dates'&&x.line===1&&x.action.includes('save')));
 assert.ok(rows.some(x=>x.label==='Delete series'&&x.line===2));
 assert.ok(rows.some(x=>x.label==='Search subjects…'));
 assert.ok(rows.some(x=>x.label==='Open settings'));
 assert.doesNotMatch(JSON.stringify(rows),/privateRecord|=>remove/);
 assert.equal(extractControls(source,'features/admin/AdminWorkspace.tsx').length,0);
});
test('real repository has a substantial current control inventory and LC restrictions',()=>{
 const rows=buildControlReference(fileURLToPath(new URL('../preview/src/',import.meta.url)));
 assert.ok(rows.length>200,'Control count: '+rows.length);
 assert.ok(rows.some(x=>x.label==='Add to timetable'));
 assert.ok(rows.some(x=>x.label==='Find grade combinations'&&x.lcOnly));
 assert.ok(rows.some(x=>x.label==='Confirm action'));
 assert.ok(!controlReference('jc',rows).some(x=>x.location.includes('/university-tools')));
 assert.ok(controlReference('lc',rows).some(x=>x.title==='Confirm action'));
});
test('technical queries find actual algorithm passages, not just feature summaries',()=>{
 const examples=[
 ['What is the weekly automatic self study target formula?','weekly-target'],
 ['How is the task deadline cushion calculated?','cushion-logic'],
 ['Explain the FSRS memory retrievability formula','fsrs'],
 ['What is the learning engine difficulty progression algorithm?','repair-transfer'],
 ['What is the adaptive learning activity priority formula?','activity-scores'],
 ['Which buttons edit a recurring timetable series?','controls-timetable']
 ];
 for(const [question,id] of examples){
  const found=lookupWebsiteGuide(question,'lc','',6000);
  assert.ok(found.some(x=>x.id===id),question+' => '+found.map(x=>x.id).join(','));
  assert.ok(JSON.stringify(found).length<=6000);
 }
 assert.ok(guideEntries('jc').some(x=>x.id==='weekly-target'));
 assert.ok(!guideEntries('jc').some(x=>x.id==='cao-math'));
 const request=buildSparkyRequest('Explain the weekly automatic self study scheduling target formula','2026-12-15',[]);
 const payload=JSON.parse(request.text);
 assert.ok(payload.websiteReference.some(x=>x.id==='weekly-target'));
 assert.equal(payload.studyContext,undefined);
 assert.ok(request.system.length+request.text.length<=22000);
});
