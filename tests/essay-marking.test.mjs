import assert from 'node:assert/strict';
import test from 'node:test';
import {readClassRecords} from '../preview/src/features/classes/class-records.ts';
import {decodeEssayFeedback,markEssay,applyEssayMark,readEssayHistory} from '../preview/src/features/classes/essay-marking.ts';
const text='Yo tieno un perro.';
const feedback={transcript:text,overallComment:'Review the first-person form of tener.',rating:'ok',spelling:[],grammar:[{mistake:'tieno',correction:'tengo',explanation:'First-person irregular form.'}],suggestions:[]};
const snapshot={settings:{},subjects:[{id:'s',name:'Spanish',category:'language',taxonomyId:'spanish'},{id:'f',name:'French',category:'language',taxonomyId:'french'}],classTopics:[{id:'t',subjectId:'s',label:'Family',status:'done',rating:'bad',extra:42},{id:'x',subjectId:'s',label:'Travel',status:'learning',rating:'good'},{id:'other',subjectId:'f',label:'Family',status:'done',rating:'bad'}],wordbankVocab:[{id:'v',subjectId:'s',phrase:'tengo',english:'I have'},{id:'foreign',subjectId:'f',phrase:'bonjour',english:'hello'}],essayMarks:[]};
test('typed feedback retains exact submitted text and rejects fabricated source snippets and invalid grades',()=>{
 assert.equal(decodeEssayFeedback({...feedback,transcript:'Yo tengo un perro.'},text),undefined);
 assert.equal(decodeEssayFeedback({...feedback,rating:'H1'},text),undefined);
 assert.equal(decodeEssayFeedback({...feedback,grammar:[{mistake:'invented',correction:'another',explanation:'why'}]},text),undefined);
 assert.equal(decodeEssayFeedback(feedback,text).text,text);
});
test('marking sends only selected language data and requires explicit save',async()=>{
 const subject=readClassRecords(snapshot).find(s=>s.id==='s');
 const result=await markEssay(subject,['t'],{text},async(input,decode)=>{
  const data=JSON.parse(input.text);assert.deepEqual(data.topics,['Family']);assert.deepEqual(data.wordbank,[{phrase:'tengo',english:'I have'}]);assert.equal(data.essay,text);
  return {status:'ready',value:decode(feedback)};
 },new AbortController().signal);
 assert.equal(result.status,'ready');assert.deepEqual(snapshot.essayMarks,[]);
 const saved=applyEssayMark(snapshot,result.command,'2026-12-09');assert.ok(saved.snapshot,saved.error);
 assert.equal(saved.snapshot.classTopics[0].rating,'ok');assert.equal(saved.snapshot.classTopics[0].extra,42);assert.deepEqual(saved.snapshot.classTopics.slice(1),snapshot.classTopics.slice(1));assert.equal(snapshot.classTopics[0].rating,'bad');
 assert.equal(readEssayHistory(saved.snapshot,'s')[0].text,text);assert.equal(readEssayHistory(saved.snapshot,'f').length,0);
 assert.ok(applyEssayMark(snapshot,{...result.command,topicIds:['other']},'2026-12-09').error);
 assert.ok(applyEssayMark(snapshot,{...result.command,topicIds:['t','t']},'2026-12-09').error);
 assert.ok(applyEssayMark({...snapshot,essayMarks:{}},result.command,'2026-12-09').error);
});
test('photo transcript is validated against its own source and remains a draft',async()=>{
 const subject=readClassRecords(snapshot).find(s=>s.id==='s');
 const image={mimeType:'image/jpeg',data:'/9j/'};
 const result=await markEssay(subject,[],{image},async(input,decode)=>{assert.deepEqual(input.image,image);assert.equal('essay'in JSON.parse(input.text),false);return {status:'ready',value:decode(feedback)};},new AbortController().signal);
 assert.equal(result.status,'ready');assert.equal(result.command.inputMode,'photo');assert.deepEqual(snapshot.essayMarks,[]);
});
test('essay history deletion is exact, leaves topic ratings intact, and rejects ambiguous or foreign selections',()=>{
 const {transcript,...details}=feedback;
 const result=applyEssayMark(snapshot,{...details,text:transcript,subjectId:'s',topicIds:['t'],inputMode:'text'},'2026-12-09');
 const saved=result.snapshot;
 const essay=saved.essayMarks[0];
 const other={...essay,id:'foreign-essay',subjectId:'f'};
 const populated={...saved,essayMarks:[essay,other]};
 assert.ok(applyEssayMark(populated,{kind:'delete',subjectId:'s',id:other.id}).error);
 assert.ok(applyEssayMark({...populated,essayMarks:[essay,{...essay}]},{kind:'delete',subjectId:'s',id:essay.id}).error);
 const removed=applyEssayMark(populated,{kind:'delete',subjectId:'s',id:essay.id});
 assert.deepEqual(removed.snapshot.essayMarks,[other]);
 assert.equal(removed.snapshot.classTopics,saved.classTopics);
 assert.equal(removed.snapshot.classTopics[0].rating,'ok');
 assert.deepEqual(populated.essayMarks,[essay,other]);
});
