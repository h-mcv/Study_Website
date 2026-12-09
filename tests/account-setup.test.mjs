import test from 'node:test';
import assert from 'node:assert/strict';
import {parseSetupSubjects,setupSubjects} from '../preview/src/features/account/account-setup.ts';

test('initial setup creates independent subjects and preserves existing study records',()=>{
 const source={settings:{theme:'dark'},subjects:[],tasks:[{id:'old'}],extra:{preserve:true}};
 const result=setupSubjects(source,[' Maths ','English']);
 assert.deepEqual(result.snapshot.subjects.map(s=>s.name),['Maths','English']);
 assert.equal(new Set(result.snapshot.subjects.map(s=>s.id)).size,2);
 assert.equal(result.snapshot.settings.onboarded,true);
 assert.equal(result.snapshot.settings.theme,'dark');
 assert.deepEqual(result.snapshot.tasks,source.tasks);
 assert.deepEqual(result.snapshot.extra,source.extra);
 assert.deepEqual(source.subjects,[]);
 assert.ok(setupSubjects(result.snapshot,['Physics']).error);
 assert.ok(setupSubjects(source,['Maths','maths']).error);
 assert.ok(setupSubjects({...source,subjects:[{id:'existing'}]},['Physics']).error);
 assert.ok(setupSubjects({...source,subjects:{}},['Physics']).error);
});

test('setup accepts separate lines on Windows and mobile browsers',()=>{assert.deepEqual(parseSetupSubjects(' Maths \r\n\nEnglish\n Physics '),['Maths','English','Physics']);});
