import test from 'node:test';
import assert from 'node:assert/strict';
import {applyTopicCommand} from '../preview/src/features/classes/class-topic-commands.ts';
const today='2026-12-08';
const snapshot={settings:{},subjects:[{id:'s',active:true,name:'Maths'}],classTopics:[{id:'t',subjectId:'s',label:'Algebra',status:'learning',extra:'keep'}],studyPlans:{'2026-12-07':{blocks:[{items:[{id:'old',logged:false}]}]},[today]:{extra:1,blocks:[{id:'block',items:[{id:'logged',logged:true},{id:'suggestion',logged:false}]}]}},unrelated:{a:1}};
test('topic transitions preserve ids, unknown fields, past study and logged work',()=>{
 const before=JSON.stringify(snapshot);
 const result=applyTopicCommand(snapshot,{kind:'status',subjectId:'s',id:'t',status:'done'},today);
 assert.ok('snapshot' in result);
 const s=result.snapshot;assert.equal(s.classTopics[0].id,'t');assert.equal(s.classTopics[0].extra,'keep');assert.equal(s.classTopics[0].completedDate,today);assert.equal(s.classTopics[0].rating,'ok');
 assert.deepEqual(s.studyPlans[today].blocks[0].items,[{id:'logged',logged:true}]);assert.equal(s.studyPlans[today].extra,1);
 assert.deepEqual(s.studyPlans['2026-12-07'],snapshot.studyPlans['2026-12-07']);assert.deepEqual(s.unrelated,snapshot.unrelated);assert.equal(JSON.stringify(snapshot),before);
 const rated=applyTopicCommand(s,{kind:'rating',subjectId:'s',id:'t',rating:'good'},today);assert.equal(rated.snapshot.classTopics[0].rating,'good');
 const back=applyTopicCommand(rated.snapshot,{kind:'status',subjectId:'s',id:'t',status:'learning'},today);assert.equal(back.snapshot.classTopics[0].completedDate,null);
 const added=applyTopicCommand(back.snapshot,{kind:'add',subjectId:'s',label:'Geometry'},today);assert.equal(added.snapshot.classTopics.length,2);assert.equal(added.snapshot.classTopics[1].label,'Geometry');
});
test('reject invalid transitions, duplicate ids, foreign topics and unreadable plans',()=>{
 const command={kind:'rename',subjectId:'s',id:'t',label:'New'};
 for(const candidate of [{...snapshot,classTopics:[...snapshot.classTopics,...snapshot.classTopics]},{...snapshot,studyPlans:{[today]:{blocks:[{items:[{logged:'unknown'}]}]}}},{...snapshot,classTopics:[{...snapshot.classTopics[0],subjectId:'other'}]}])assert.ok('error' in applyTopicCommand(candidate,command,today));
 assert.ok('error' in applyTopicCommand(snapshot,{kind:'rating',subjectId:'s',id:'t',rating:'good'},today));
});

test('topic deletion is scoped to one subject and retains logged and past study items',()=>{
 const other={id:'other',subjectId:'s',label:'Geometry',status:'done',extra:true};
 const original={...snapshot,classTopics:[...snapshot.classTopics,other]};
 const result=applyTopicCommand(original,{kind:'delete',subjectId:'s',id:'t'},today);
 assert.deepEqual(result.snapshot.classTopics,[other]);
 assert.deepEqual(result.snapshot.studyPlans[today].blocks[0].items,[{id:'logged',logged:true}]);
 assert.deepEqual(result.snapshot.studyPlans['2026-12-07'],original.studyPlans['2026-12-07']);
 assert.deepEqual(result.snapshot.unrelated,original.unrelated);
 for(const candidate of [{...original,classTopics:[...original.classTopics,original.classTopics[0]]},{...original,classTopics:[{...original.classTopics[0],subjectId:'other'}]},{...original,studyPlans:{[today]:{blocks:[{items:[{logged:'unknown'}]}]}}}])assert.ok('error' in applyTopicCommand(candidate,{kind:'delete',subjectId:'s',id:'t'},today));
 assert.equal(original.classTopics.length,2);
});

test('difficulty check-ins append only to the exact topic and leave study plans intact',()=>{
 const prior={...snapshot.classTopics[0],difficultyRatings:[{date:'2026-12-07',rating:'easy',custom:'keep'}]};
 const original={...snapshot,classTopics:[prior]};
 const command={kind:'difficulty',subjectId:'s',id:'t',rating:'challenging'};
 const result=applyTopicCommand(original,command,today);
 assert.deepEqual(result.snapshot,{...original,classTopics:[{...prior,difficultyRatings:[...prior.difficultyRatings,{date:today,rating:'challenging'}]}]});
 assert.ok('error' in applyTopicCommand(original,{...command,rating:'invalid'},today));
 assert.ok('error' in applyTopicCommand({...original,classTopics:[{...prior,difficultyRatings:[{date:'unknown',rating:'easy'}]}]},command,today));
 assert.ok('error' in applyTopicCommand({...original,classTopics:[prior,prior]},command,today));
 assert.equal(prior.difficultyRatings.length,1);
});
