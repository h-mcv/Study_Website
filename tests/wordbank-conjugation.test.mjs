import assert from 'node:assert/strict';
import test from 'node:test';
import {localConjugate} from '../preview/src/features/classes/local-conjugation.ts';
import {readClassRecords} from '../preview/src/features/classes/class-records.ts';
import {proposeVerbConjugations,applyVerbConjugations,decodeConjugations} from '../preview/src/features/classes/wordbank-conjugation.ts';
const fixture=()=>({settings:{},subjects:[{id:'s',name:'Spanish',category:'language',taxonomyId:'spanish'},{id:'f',name:'French',category:'language',taxonomyId:'french'}],wordbankLearnedTenses:{s:['present','future'],f:['present','preterite']},wordbankVerbs:[{id:'v',subjectId:'s',infinitive:'tener',english:'to have',conjugations:{present:{irregular:true,note:'Existing note',forms:[{pronoun:'yo',form:'tengo'}]}},other:'retained'},{id:'vf',subjectId:'f',infinitive:'être',english:'to be',conjugations:{}}]});
test('original local conjugation rules cover representative verbs and defer unsupported forms',()=>{
 assert.deepEqual(localConjugate('spanish','tener','future').forms.map(f=>f.form),['tendré','tendrás','tendrá','tendremos','tendréis','tendrán']);
 assert.equal(localConjugate('spanish','oír','present').forms[0].form,'oigo');
 assert.equal(localConjugate('french','être','present').forms[0].form,'suis');
 assert.equal(localConjugate('german','sein','present').forms[0].form,'bin');
 assert.equal(localConjugate('irish','bí','present').forms[0].form,'tá mé');
 assert.equal(localConjugate('irish','labhair','future'),null);
 assert.equal(localConjugate('spanish','levantarse','present'),null);
 assert.equal(localConjugate('irish','constructor','present'),null);
});
test('only missing learned tenses are proposed; corrections append without replacing existing tables',async()=>{
 const snapshot=fixture(),subject=readClassRecords(snapshot).find(s=>s.id==='s');
 const proposal=await proposeVerbConjugations(subject,'v',async()=>{throw Error('Local generation must not call AI');},new AbortController().signal);
 assert.equal(proposal.status,'ready');assert.deepEqual(proposal.command.tables.map(t=>t.tenseId),['future']);
 assert.equal(proposal.command.tables[0].source,'local');
 const result=applyVerbConjugations(snapshot,proposal.command);
 assert.ok(result.snapshot,result.error);
 assert.deepEqual(result.snapshot.wordbankVerbs[0].conjugations.present,snapshot.wordbankVerbs[0].conjugations.present);
 assert.equal(result.snapshot.wordbankVerbs[0].other,'retained');
 assert.deepEqual(result.snapshot.wordbankVerbs[1],snapshot.wordbankVerbs[1]);
 assert.ok(applyVerbConjugations(result.snapshot,proposal.command).error);
 const changed=fixture();changed.wordbankVerbs[0].english='changed';
 assert.ok(applyVerbConjugations(changed,proposal.command).error);
});
test('AI fallback only requests unsupported learned tenses and rejects malformed rows',async()=>{
 const snapshot=fixture(),subject=readClassRecords(snapshot).find(s=>s.id==='f');
 const result=await proposeVerbConjugations(subject,'vf',async(input,decode)=>{
  assert.deepEqual(JSON.parse(input.text).tenses.map(t=>t.id),['preterite']);
  const table={tenseId:'preterite',irregular:true,note:'Passé simple',forms:[{pronoun:'je',form:'fus'},{pronoun:'tu',form:'fus'},{pronoun:'il / elle',form:'fut'},{pronoun:'nous',form:'fûmes'},{pronoun:'vous',form:'fûtes'},{pronoun:'ils / elles',form:'furent'}]};
  assert.equal(decode({tenses:[{...table,tenseId:'invented'}]}),undefined);
  assert.equal(decodeConjugations({tenses:[{...table,forms:[{pronoun:'je',form:'fus'},{pronoun:'je',form:'fut'}]}]},['preterite']),undefined);
  return {status:'ready',value:decode({tenses:[table]})};
 },new AbortController().signal);
 assert.equal(result.status,'ready');assert.deepEqual(result.command.tables.map(t=>[t.tenseId,t.source]),[['present','local'],['preterite','ai']]);
 assert.ok(applyVerbConjugations(snapshot,result.command).snapshot);
});
