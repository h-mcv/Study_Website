import assert from 'node:assert/strict';
import test from 'node:test';
import { mobileDeckLibrary } from '../preview/src/features/mobile/mobile-library-model.ts';

const deck=(id,subjectId,topic,front,back)=>({
 id,subjectId,subject:subjectId==='maths'?'Mathematics':subjectId==='physics'?'Physics':'Other',
 topic,cards:[{id:id+'-card',front,back,sectionId:null,subId:null,answer:{kind:'term'}}],sections:[],keepOrder:true,skipped:0
});
const decks=[
 deck('a','maths','Algebra','Solve the equation','Two roots'),
 deck('b','physics','Mechanics','Velocity','Displacement divided by time'),
 deck('c','maths','Trigonometry','Sine','Opposite over hypotenuse'),
 deck('d','inactive','History','Date','1916'),
 deck('e',undefined,'General','Recall','Answer')
];
function fixture(){return {settings:{},subjects:[
 {id:'maths',name:'Mathematics'},{id:'physics',name:'Physics'},{id:'inactive',name:'History',active:false}
],flashcardDecks:[{id:'a',createdAt:1},{id:'b',createdAt:4},{id:'c',createdAt:3}],flashcardFolders:[
 {id:'m',name:'Maths revision',subjectId:'maths',deckIds:['a','c','missing','b']},
 {id:'empty',name:'Empty',subjectId:'physics',deckIds:[]}
]};}
test('mobile library uses legacy subject order, folder membership and newest-first deck order',()=>{
 const snapshot=fixture(),before=JSON.stringify(snapshot);
 const result=mobileDeckLibrary(snapshot,decks,{subjectId:'',search:''});
 assert.deepEqual(result.subjects.map(item=>item.id),['maths','physics']);
 assert.deepEqual(result.folders.map(folder=>folder.id),['m','empty']);
 assert.deepEqual(result.folders[0].decks.map(item=>item.id),['c','a']);
 assert.deepEqual(result.ungrouped.map(item=>item.id),['b','d','e']);
 assert.equal(result.count,decks.length);
 assert.equal(JSON.stringify(snapshot),before);
 assert.deepEqual(decks.map(item=>item.id),['a','b','c','d','e']);
});
test('subject chips and search use card fronts/answers; due-only excludes unrelated decks',()=>{
 const snapshot=fixture();
 const search=mobileDeckLibrary(snapshot,decks,{subjectId:'maths',search:'  HYpotenuse  '});
 assert.deepEqual(search.folders[0].decks.map(item=>item.id),['c']);
 assert.equal(search.count,1);
 assert.equal(mobileDeckLibrary(snapshot,decks,{subjectId:'maths',search:'velocity'}).count,0);
 const due=mobileDeckLibrary(snapshot,decks,{subjectId:'',search:'',dueIds:new Set(['b'])});
 assert.deepEqual(due.ungrouped.map(item=>item.id),['b']);
 assert.equal(due.folders.length,0);
 assert.equal(mobileDeckLibrary(snapshot,decks,{subjectId:'deleted',search:''}).subjectId,'');
});
test('ambiguous folders do not hide or duplicate readable decks',()=>{
 const snapshot=fixture();
 snapshot.flashcardFolders.push({id:'m2',name:'Another',subjectId:'maths',deckIds:['a']});
 const result=mobileDeckLibrary(snapshot,decks,{subjectId:'maths',search:''});
 assert.deepEqual(result.ungrouped.map(item=>item.id),['a']);
 assert.deepEqual(result.folders[0].decks.map(item=>item.id),['c']);
 assert.equal(result.count,2);
 snapshot.flashcardFolders.push({id:'m',name:'duplicate',subjectId:'maths',deckIds:['c']});
 const duplicate=mobileDeckLibrary(snapshot,decks,{subjectId:'maths',search:''});
 assert.equal(duplicate.count,2);
 assert.deepEqual(duplicate.ungrouped.map(item=>item.id),['c']);
 assert.deepEqual(duplicate.folders[0].decks.map(item=>item.id),['a']);
});
