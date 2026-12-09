import test from 'node:test';
import assert from 'node:assert/strict';
import {applyWordbankCommand,parseSynonyms} from '../preview/src/features/classes/wordbank-commands.ts';
const today='2026-12-08';
const snapshot={settings:{},subjects:[{id:'s',name:'Spanish',category:'language',taxonomyId:'spanish'},{id:'m',name:'Maths'}],wordbankVocab:[{id:'v',subjectId:'s',phrase:'hola',english:'hello',source:'photo',extra:1}],wordbankVerbs:[{id:'verb',subjectId:'s',infinitive:'ser',english:'be',conjugations:{present:{forms:[{pronoun:'yo',form:'soy'}]}}}],wordbankSynonyms:[{id:'syn',subjectId:'s',word:'bonito',synonyms:['bello'],other:true}],unrelated:{keep:true}};
test('wordbank additions retain legacy fields and edit preserves stable identity and metadata',()=>{
 const original=structuredClone(snapshot);
 const edit=applyWordbankCommand(snapshot,{kind:'vocab',subjectId:'s',id:'v',phrase:'hola',english:'hi'},today).snapshot;
 assert.deepEqual(edit.wordbankVocab[0],{...snapshot.wordbankVocab[0],english:'hi'});
 const added=applyWordbankCommand(edit,{kind:'verb',subjectId:'s',infinitive:'hablar',english:'to speak'},today).snapshot;
 assert.equal(added.wordbankVerbs[1].source,'manual');assert.equal(added.wordbankVerbs[1].addedDate,today);
 assert.deepEqual(added.wordbankVerbs[1].conjugations,{});
 const verb=applyWordbankCommand(added,{kind:'verb',subjectId:'s',id:'verb',infinitive:'ser',english:'to be'},today).snapshot;
 assert.deepEqual(verb.wordbankVerbs[0].conjugations,snapshot.wordbankVerbs[0].conjugations);
 const syn=applyWordbankCommand(verb,{kind:'synonyms',subjectId:'s',id:'syn',word:'bonito',synonyms:parseSynonyms('bello, Bello; hermoso')},today).snapshot;
 assert.equal(syn.wordbankSynonyms[0].other,true);assert.equal(syn.wordbankSynonyms[0].synonyms.length,2);
 assert.deepEqual(snapshot,original);assert.deepEqual(syn.unrelated,original.unrelated);
});
test('ambiguous, malformed, cross-subject and invalid entries are rejected without data loss',()=>{
 const command={kind:'vocab',subjectId:'s',id:'v',phrase:'hola',english:'hello'};
 for(const candidate of [{...snapshot,wordbankVocab:{}},{...snapshot,wordbankVocab:[...snapshot.wordbankVocab,...snapshot.wordbankVocab]},{...snapshot,wordbankVocab:[{...snapshot.wordbankVocab[0],subjectId:'other'}]}])assert.ok('error' in applyWordbankCommand(candidate,command,today));
 assert.ok('error' in applyWordbankCommand(snapshot,{...command,subjectId:'m'},today));
 assert.ok('error' in applyWordbankCommand(snapshot,{...command,english:''},today));
 assert.ok('error' in applyWordbankCommand(snapshot,{kind:'verb',subjectId:'s',id:'verb',infinitive:'estar',english:'be'},today));
 assert.ok('error' in applyWordbankCommand(snapshot,{kind:'synonyms',subjectId:'s',word:'x',synonyms:[]},today));
});

test('confirmed wordbank deletions affect only the exact category and subject entry',()=>{
 for(const [entryKind,field,id] of [['vocab','wordbankVocab','v'],['verb','wordbankVerbs','verb'],['synonyms','wordbankSynonyms','syn']]){
  const command={kind:'delete',entryKind,subjectId:'s',id};
  assert.deepEqual(applyWordbankCommand(snapshot,command,today).snapshot,{...snapshot,[field]:[]});
  assert.ok('error' in applyWordbankCommand(snapshot,{...command,id:'missing'},today));
  assert.ok('error' in applyWordbankCommand(snapshot,{...command,subjectId:'m'},today));
  assert.ok('error' in applyWordbankCommand({...snapshot,[field]:[...snapshot[field],...snapshot[field]]},command,today));
  assert.ok('error' in applyWordbankCommand({...snapshot,[field]:[{...snapshot[field][0],subjectId:'other'}]},command,today));
  assert.equal(snapshot[field].length,1);
 }
});

test('learned tense edits preserve unknown IDs, other subjects and saved conjugations',()=>{
 const original={...snapshot,wordbankLearnedTenses:{s:['present','custom-tense'],other:['future']}};
 const add=applyWordbankCommand(original,{kind:'learned-tense',subjectId:'s',tenseId:'future',learned:true},today);
 assert.deepEqual(add.snapshot,{...original,wordbankLearnedTenses:{s:['present','custom-tense','future'],other:['future']}});
 const remove=applyWordbankCommand(add.snapshot,{kind:'learned-tense',subjectId:'s',tenseId:'present',learned:false},today);
 assert.deepEqual(remove.snapshot.wordbankLearnedTenses.s,['custom-tense','future']);
 assert.deepEqual(remove.snapshot.wordbankVerbs,original.wordbankVerbs);
 assert.ok('error' in applyWordbankCommand(original,{kind:'learned-tense',subjectId:'s',tenseId:'habitual-past',learned:true},today));
 assert.ok('error' in applyWordbankCommand({...original,wordbankLearnedTenses:{s:'invalid'}},{kind:'learned-tense',subjectId:'s',tenseId:'future',learned:true},today));
 const irish={...original,subjects:[{id:'s',name:'Irish',category:'language',taxonomyId:'irish'}]};
 assert.ok('snapshot' in applyWordbankCommand(irish,{kind:'learned-tense',subjectId:'s',tenseId:'habitual-past',learned:true},today));
 assert.ok('error' in applyWordbankCommand(irish,{kind:'learned-tense',subjectId:'s',tenseId:'preterite',learned:true},today));
});
