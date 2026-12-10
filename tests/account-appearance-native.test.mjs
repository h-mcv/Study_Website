import test from 'node:test';
import assert from 'node:assert/strict';
import {readAccountAppearance,accountColourTokens} from '../preview/src/features/account/account-appearance.ts';
import {reviewAdminSchool} from '../preview/src/features/account/admin-school-choice.ts';
test('appearance only projects verified explicit preferences and owned mascot themes',()=>{
 const state={settings:{theme:'dark',sidebarMode:'collapsed',themeAccentColor:'#FFFF00',private:'not-projected'},coins:1,unlockedColors:['classic','berry'],equippedColor:'berry'};
 const p=readAccountAppearance(state);
 assert.equal(p.theme,'dark');assert.equal(p.sidebarMode,'collapsed');assert.match(p.mascotFilter,/hue-rotate/);assert.ok(!JSON.stringify(p).includes('private'));
 assert.equal(readAccountAppearance({settings:{},equippedColor:'berry'}).mascotFilter,'none');
 assert.equal(readAccountAppearance({settings:{theme:'invalid'}}).theme,'light');
 for(const color of ['#FFFFFF','#000000','#FFFF00','#123456','bad']){
  const tokens=accountColourTokens(color);
  assert.match(tokens['--sl-accent'],/^#[0-9a-f]{6}$/);
  assert.equal(tokens['--sl-on-accent'],'#ffffff');
  const lum=h=>h.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
  assert.ok((lum(tokens['--surface'])+.05)/(lum(tokens['--sl-accent'])+.05)>=4.5);
 }
});
test('admin school assignment shares the student command and revision guard',()=>{
 const revision='2026-12-10T12:00:00.123456+00:00',state={settings:{schoolId:'other',yearGroup:'5th',unrelated:42},events:[{id:'one',type:'class'}],tasks:[{id:'keep'}]};
 const reviewed=reviewAdminSchool(state,revision,'st-andrews-college',new Date('2026-12-10'));
 assert.equal(reviewed.status,'ready');assert.equal(reviewed.review.revision,revision);
 assert.deepEqual(Object.keys(reviewed.review.patch),['settings']);assert.equal(reviewed.review.patch.settings.unrelated,42);assert.equal(reviewed.review.patch.settings.needsScheduleSync,true);
 assert.equal(reviewAdminSchool(state,'bad','st-andrews-college').status,'invalid');
 assert.equal(reviewAdminSchool({...state,events:[{id:'one',periodBased:true}]},revision,'st-andrews-college').status,'invalid');
 assert.equal(reviewAdminSchool(state,revision,'fake-school').status,'invalid');assert.equal(state.settings.schoolId,'other');
});
