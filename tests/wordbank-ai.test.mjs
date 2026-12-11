import assert from 'node:assert/strict';
import test from 'node:test';
import {readClassRecords} from '../preview/src/features/classes/class-records.ts';
import {lookupWordbank,decodeAlternatives,prepareWordbankSearch,decodeWordbankSearch,searchWordbank} from '../preview/src/features/classes/wordbank-ai.ts';
import {decodeVocabularyPhoto} from '../preview/src/features/classes/vocabulary-photo.ts';
import {applyWordbankCommand} from '../preview/src/features/classes/wordbank-commands.ts';
const subject=readClassRecords({settings:{},subjects:[{id:'s',name:'Spanish',category:'language',taxonomyId:'spanish'}]})[0];
test('translation lookup preserves the provided side and validates the missing side',async()=>{
 const signal=new AbortController().signal;
 const result=await lookupWordbank(subject,'verb',{front:'hablar',back:''},async(input,decode)=>{
  assert.equal(JSON.parse(input.text).front,'hablar');
  assert.equal(decode({front:'comer',back:'to eat'}),undefined);
  assert.equal(decode({front:'hablar',back:''}),undefined);
  return {status:'ready',value:decode({front:'hablar',back:'to speak'})};
 },signal);
 assert.deepEqual(result,{status:'ready',pair:{front:'hablar',back:'to speak'}});
 assert.equal((await lookupWordbank(subject,'verb',{front:'hablar',back:'to speak'},async()=>{throw Error('unexpected AI call')},signal)).status,'error');
});
test('alternatives and semantic search accept only distinct valid entries and exact source aliases',async()=>{
 const original={front:'creo que',back:'I think that'};
 assert.equal(decodeAlternatives({items:[original]},'vocab',original),undefined);
 assert.deepEqual(decodeAlternatives({items:[{front:'opino que',back:'I am of the opinion that'}]},'vocab',original),[{front:'opino que',back:'I am of the opinion that'}]);
 const entries=[{id:'1',...original},{id:'2',front:'diría que',back:'I would say that'}],plan=prepareWordbankSearch(entries,'I think that');
 assert.equal(plan.candidates[0].id,'1');
 assert.equal(decodeWordbankSearch({aliases:['invented'],note:''},plan.candidates),undefined);
 assert.equal(decodeWordbankSearch({aliases:['w1','w1'],note:''},plan.candidates),undefined);
 const result=await searchWordbank(subject,entries,'I think that',async(input,decode)=>{
  const candidates=JSON.parse(input.text).candidates;
  assert.equal('id' in candidates[0],false);
  return {status:'ready',value:decode({aliases:['w2','w1'],note:'Similar essay phrases'})};
 },new AbortController().signal);
 assert.deepEqual(result,{status:'ready',ids:['2','1'],note:'Similar essay phrases',checked:2,total:2});
 assert.ok(prepareWordbankSearch(Array.from({length:200},(_,i)=>({id:String(i),front:'palabra '+i,back:'word '+i})),'word').candidates.length<=160);
});

test('photo import validates complete pairs and atomically skips existing duplicates',()=>{
 const existing={id:'old',subjectId:'s',phrase:'hola',english:'hello',other:true},other={id:'other',subjectId:'f',phrase:'adiós',english:'goodbye'};
 const snapshot={settings:{},subjects:[{id:'s',name:'Spanish',category:'language',taxonomyId:'spanish'}],wordbankVocab:[existing,other]};
 assert.equal(decodeVocabularyPhoto({items:[{phrase:'hola',english:''}]}),undefined);
 const items=decodeVocabularyPhoto({items:[{phrase:'HOLA',english:'hello'},{phrase:'adiós',english:'goodbye'},{phrase:'adiós',english:'goodbye'}]});
 assert.equal(items.length,2);
 const result=applyWordbankCommand(snapshot,{kind:'photo-vocab',subjectId:'s',items},'2026-12-09');
 assert.ok(result.snapshot,result.error);
 assert.deepEqual(result.snapshot.wordbankVocab.slice(0,2),[existing,other]);
 assert.equal(result.snapshot.wordbankVocab.length,3);
 assert.equal(result.snapshot.wordbankVocab[2].source,'photo');
 assert.equal(result.snapshot.wordbankVocab[2].subjectId,'s');
 assert.equal(snapshot.wordbankVocab.length,2);
 assert.ok(applyWordbankCommand(snapshot,{kind:'photo-vocab',subjectId:'s',items:[{phrase:'valid',english:'valid'},{phrase:'',english:'bad'}]},'2026-12-09').error);
});
