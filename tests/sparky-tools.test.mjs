import test from 'node:test';
import assert from 'node:assert/strict';
import {assistantToolContext,decodeAssistantTool,prepareAssistantTool,applyAssistantTool,toolReferencesVisible,assistantToolDescriptions} from '../preview/src/features/assistant/assistant-tools.ts';
import {buildSparkyRequest,decodeSparkyAnswer,sparkyContext} from '../preview/src/features/assistant/sparky-model.ts';
const today='2026-12-15';
const base={settings:{private:'SECRET'},subjects:[{id:'secret-subject',name:'Maths'}],tasks:[{id:'secret-task',title:'Algebra',subjectId:'secret-subject',type:'homework',due:'2026-12-20',minutes:30,details:'SECRET NOTES',done:false,custom:{keep:true}}],flashcardDecks:[{id:'secret-deck',subjectId:'secret-subject',topic:'Algebra',isPrivate:true,cards:[{id:'secret-card',front:'SECRET FRONT',back:'SECRET BACK'}]}],caoCourses:[{id:'secret-course',code:'DN670',name:'Economics and Finance',order:0,lastYearPoints:625,notes:'SECRET COURSE NOTES'}],unrelated:{keep:true}};
const call=(name,args)=>({name,args});
test('registered tools are small named calls, not arbitrary patches or snapshots',()=>{
 assert.ok(assistantToolDescriptions.split('\n').length>=30);
 for(const bad of [call('replace_state',{state:base}),call('delete_task',{task:'secret-task'}),call('delete_task',{task:'t1',state:base}),call('set_task_priority',{task:'t1',important:'yes'}),call('create_reminder',{text:'x',date:'2026-02-31',time:'',important:false}),call('add_flashcards',{deck:'d1',cards:[{front:'a',back:'b',id:'secret-card'}]})]){
  assert.equal(decodeAssistantTool(bad),undefined);
  assert.ok('error' in applyAssistantTool(base,bad,today));
 }
 assert.equal(decodeSparkyAnswer({reply:'Bad',proposal:null,tool:call('replace_state',{})}),undefined);
});
test('bounded opt-in projection hides IDs, notes, existing cards, settings and unrelated data',()=>{
 const context=assistantToolContext(base);
 assert.equal(context.tasks[0].ref,'t1');
 assert.equal(context.subjects[0].ref,'s1');
 assert.doesNotMatch(JSON.stringify(context),/SECRET|secret-|unrelated/);
 assert.equal(toolReferencesVisible(call('delete_task',{task:'t2'}),context),false);
 assert.equal(toolReferencesVisible(call('delete_task',{task:'t1'}),context),true);
 const large={...base,tasks:Array.from({length:200},(_,i)=>({...base.tasks[0],id:String(i),title:'x'.repeat(160)+i}))};
 assert.ok(JSON.stringify(assistantToolContext(large)).length<=6000);
 const input=buildSparkyRequest('Rename Algebra',today,[],sparkyContext(base,today),true,context);
 assert.match(input.system,/rename_task/);
 assert.ok(input.system.length+input.text.length<=22000);
 assert.equal(JSON.parse(buildSparkyRequest('Hello',today,[]).text).toolContext,undefined);
});
test('one task edit preserves all unrelated records and custom fields',()=>{
 const initial=structuredClone(base);
 const request=call('rename_task',{task:'t1',title:'Quadratic equations'});
 const prepared=prepareAssistantTool(request,base,today);
 assert.match(prepared.label,/Algebra/);
 const result=applyAssistantTool(base,request,today);
 assert.ok('snapshot' in result);
 assert.equal(result.snapshot.tasks[0].title,'Quadratic equations');
 assert.deepEqual(result.snapshot.tasks[0].custom,{keep:true});
 assert.equal(result.snapshot.tasks[0].details,'SECRET NOTES');
 assert.deepEqual(result.snapshot.flashcardDecks,base.flashcardDecks);
 assert.deepEqual(result.snapshot.settings,base.settings);
 assert.deepEqual(result.snapshot.caoCourses,base.caoCourses);
 assert.deepEqual(base,initial);
 assert.ok('error' in applyAssistantTool(base,call('rename_task',{task:'t99',title:'No'}),today));
});
test('reminder creation does not change task, deck or course records',()=>{
 const result=applyAssistantTool(base,call('create_reminder',{text:'Bring guitar',date:'2026-12-16',time:'08:15',important:true}),today);
 assert.ok('snapshot' in result);
 assert.equal(result.snapshot.reminders[0].text,'Bring guitar');
 assert.equal(result.snapshot.reminders[0].time,'08:15');
 assert.deepEqual(result.snapshot.tasks,base.tasks);
 assert.deepEqual(result.snapshot.flashcardDecks,base.flashcardDecks);
});
test('flashcard batch and CAO tools use existing domain writers',()=>{
 const created=applyAssistantTool(base,call('create_flashcard_deck',{subject:'s1',topic:'Calculus',cards:[{front:'Derivative of x²',back:'2x'},{front:'Integral of 1',back:'x+C'}]}),today);
 assert.ok('snapshot' in created);
 assert.equal(created.snapshot.flashcardDecks.length,2);
 assert.deepEqual(created.snapshot.flashcardDecks[0],base.flashcardDecks[0]);
 assert.deepEqual(created.snapshot.tasks,base.tasks);
 const favourite=applyAssistantTool(base,call('favourite_cao_course',{code:'DN670',selected:true}),today);
 assert.ok('snapshot' in favourite);
 assert.deepEqual(favourite.snapshot.caoFavourites,['DN670']);
 assert.deepEqual(favourite.snapshot.tasks,base.tasks);
 assert.ok('error' in applyAssistantTool(base,call('favourite_cao_course',{code:'DN670',selected:true}),today,false));
});
test('invalid data rejects rather than replaces a broken collection',()=>{
 assert.ok('error' in applyAssistantTool({...base,tasks:{invalid:true}},call('create_reminder',{text:'test',date:today,time:'',important:false}),today));
});

test('relevance search can target old records without sending the entire collection',()=>{
 const state={...base,tasks:Array.from({length:200},(_,i)=>({...base.tasks[0],id:'task-'+i,title:i===199?'Specific calculus assignment':'Generic assignment '+i}))};
 const context=assistantToolContext(state,'Rename Specific calculus assignment');
 const target=context.tasks.find(row=>row.title==='Specific calculus assignment');
 assert.equal(target.ref,'t200');
 assert.ok(toolReferencesVisible(call('rename_task',{task:target.ref,title:'Calculus exercises'}),context));
 const result=applyAssistantTool(state,call('rename_task',{task:target.ref,title:'Calculus exercises'}),today);
 assert.ok('snapshot' in result);
 assert.equal(result.snapshot.tasks[199].title,'Calculus exercises');
 assert.deepEqual(result.snapshot.tasks.slice(0,199),state.tasks.slice(0,199));
});
test('notebook creation and append use native commands and never flatten rich documents',()=>{
 const created=applyAssistantTool(base,call('create_note',{subject:'s1',section:'',title:'Calculus notes',text:'First line'}),today);
 assert.ok('snapshot' in created);
 const appended=applyAssistantTool(created.snapshot,call('append_note_text',{note:'w1',text:'Second line'}),today);
 assert.ok('snapshot' in appended);
 assert.equal(appended.snapshot.subjectNotes[0].html,'<p>First line</p><p>Second line</p>');
 assert.deepEqual(appended.snapshot.flashcardDecks,base.flashcardDecks);
 const rich={...created.snapshot,subjectNotes:[{...created.snapshot.subjectNotes[0],html:'<p><b>Original rich content</b></p>'}]};
 assert.ok('error' in applyAssistantTool(rich,call('append_note_text',{note:'w1',text:'No'}),today));
});
test('subject targets, topics and vocabulary reuse their native domain validation',()=>{
 const changed=applyAssistantTool(base,call('set_subject_target',{subject:'s1',minutes:300}),today);
 assert.ok('snapshot' in changed);
 assert.equal(changed.snapshot.subjects[0].target,300);
 const topic=applyAssistantTool(base,call('create_topic',{subject:'s1',title:'Differentiation'}),today);
 assert.ok('snapshot' in topic);
 assert.equal(topic.snapshot.classTopics[0].label,'Differentiation');
 const language={...base,subjects:[{id:'secret-spanish',name:'Spanish',category:'language',taxonomyId:'spanish'}]};
 const word=applyAssistantTool(language,call('add_vocabulary',{subject:'s1',phrase:'hola',english:'hello'}),today);
 assert.ok('snapshot' in word);
 assert.equal(word.snapshot.wordbankVocab[0].phrase,'hola');
 assert.ok('error' in applyAssistantTool(base,call('add_vocabulary',{subject:'s1',phrase:'hola',english:'hello'}),today));
});
