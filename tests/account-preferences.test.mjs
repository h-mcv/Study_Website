import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAccountPreferences, readAccountPreferences, preferenceDefaults } from '../preview/src/features/account/account-preferences.ts';

test('legacy defaults are displayed without modifying unknown or absent stored settings',()=>{
 const settings={theme:'future-style',sidebarMode:'collapsed',flashcardTtsEnabled:false,themeAccentColor:'not-colour',extra:{keep:true}};
 const read=readAccountPreferences(settings);
 assert.deepEqual(read,{...preferenceDefaults,sidebarMode:'collapsed',flashcardTtsEnabled:false});
 const source={settings,subjects:[{id:'one'}],unknown:42};
 const result=applyAccountPreferences(source,{dyslexiaMode:true});
 assert.deepEqual(result.snapshot.settings,{...settings,dyslexiaMode:true});
 assert.deepEqual(result.snapshot.subjects,source.subjects);
 assert.equal(result.snapshot.unknown,42);
 assert.equal(source.settings.dyslexiaMode,undefined);
});

test('legacy colour mode switches timetable to monochrome and follows accent changes',()=>{
 const source={settings:{theme:'dark',themeAccentColor:'#123456',timetableStyle:'agenda',keep:true}};
 const colour=applyAccountPreferences(source,{theme:'color'}).snapshot;
 assert.equal(colour.settings.timetableStyle,'monochrome');
 assert.equal(colour.settings.timetableAccentColor,'#123456');
 const accent=applyAccountPreferences(colour,{themeAccentColor:'#112233'}).snapshot;
 assert.equal(accent.settings.timetableAccentColor,'#112233');
 const explicit=applyAccountPreferences(source,{theme:'color',timetableStyle:'clock',timetableAccentColor:'#334455'}).snapshot;
 assert.equal(explicit.settings.timetableStyle,'clock');
 assert.equal(explicit.settings.timetableAccentColor,'#334455');
 assert.equal(explicit.settings.keep,true);
 assert.equal(source.settings.theme,'dark');
});

test('invalid preferences cannot overwrite state or arbitrary legacy fields',()=>{
 const source={settings:{keep:true},tasks:[{id:'keep'}]};
 for(const patch of [{},{theme:'invalid'},{timetableStyle:'random'},{sidebarMode:'bad'},
  {flashcardTtsEnabled:'yes'},{themeAccentColor:'javascript:bad'},{notificationsEnabled:null},
  {theme:'dark',studyPreferences:{replace:true}},{onboarded:true}])
  assert.ok(applyAccountPreferences(source,patch).error);
 assert.deepEqual(source,{settings:{keep:true},tasks:[{id:'keep'}]});
});
