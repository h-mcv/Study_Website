import test from 'node:test';
import assert from 'node:assert/strict';
import {readCourses,applyCourseCommand} from '../preview/src/features/cao/cao-records.ts';
const state={settings:{},caoCourses:[{id:'a',code:'AA001',name:'Example A',lastYearPoints:400,notes:'',order:0,extra:true},{id:'b',code:'BB002',name:'Example B',lastYearPoints:300,notes:'',order:1}],other:1};
test('CAO editing preserves IDs, fields and preference order',()=>{
 const before=JSON.stringify(state);
 const moved=applyCourseCommand(state,{kind:'move',id:'b',direction:-1});assert.deepEqual(readCourses(moved.snapshot).map(c=>c.id),['b','a']);
 const edited=applyCourseCommand(moved.snapshot,{kind:'save',id:'a',code:'AA001',name:'Edited',lastYearPoints:0,notes:'note'});
 assert.equal(edited.snapshot.caoCourses[0].extra,true);assert.equal(edited.snapshot.caoCourses[0].lastYearPoints,0);assert.equal(edited.snapshot.other,1);assert.equal(JSON.stringify(state),before);
 assert.ok('error' in applyCourseCommand(state,{kind:'save',code:'aa001',name:'Duplicate',lastYearPoints:0,notes:''}));
 assert.ok('error' in applyCourseCommand({...state,caoCourses:[...state.caoCourses,state.caoCourses[0]]},{kind:'move',id:'a',direction:1}));
});

test('removing a CAO choice preserves the remaining order, record metadata and unrelated fields',()=>{
 const result=applyCourseCommand(state,{kind:'delete',id:'a'});
 assert.deepEqual(result.snapshot,{...state,caoCourses:[state.caoCourses[1]]});
 assert.ok('error' in applyCourseCommand(state,{kind:'delete',id:'missing'}));
 assert.ok('error' in applyCourseCommand({...state,caoCourses:[...state.caoCourses,state.caoCourses[0]]},{kind:'delete',id:'a'}));
 assert.equal(state.caoCourses.length,2);
});
