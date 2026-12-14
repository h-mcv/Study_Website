import assert from 'node:assert/strict';
import test from 'node:test';
import {subjectPracticeMethods,recommendPracticeMethod,recommendGuidedPracticeMethod,rotatePracticeMethods,sectionPracticeMethods,isPracticeMethodId} from '../preview/src/features/learning/subject-practice-methods.ts';
import {studyActivityCandidates,chooseStudyActivity,flashcardCreationPolicy} from '../preview/src/features/learning/study-activities.ts';
const ids=(name,profile)=>subjectPracticeMethods(name,profile).map(m=>m.id);
test('subject methods follow exact taxonomy identity and preserve general retrieval alternatives',()=>{
 const expected={
  Maths:'problem','Applied Mathematics':'problem',Physics:'problem',Biology:'diagram',Science:'problem',
  English:'essay',History:'essay',Geography:'source',Spanish:'language-writing',Irish:'language-writing',
  French:'language-writing',Music:'music-listening',Economics:'economics',Accounting:'accounting',
  'Computer Science':'code',DCG:'design'
 };
 for(const [name,first] of Object.entries(expected)){
  const methods=subjectPracticeMethods(name);
  assert.equal(methods[0].id,first,name);
  assert.equal(new Set(methods.map(m=>m.id)).size,methods.length);
  assert.ok(methods.every(m=>m.minimum<=m.minutes&&m.attempt&&m.check));
  assert.ok(methods.some(m=>m.id==='recall'));
 }
 assert.deepEqual(ids('Advanced Physics workshop'),['exercise','recall','explain']);
 assert.deepEqual(ids('Physics',{taxonomyId:'custom-physics'}),['exercise','recall','explain']);
 assert.equal(ids('My renamed subject',{taxonomyId:'spanish'})[0],'language-writing');
 assert.ok(ids('Spanish').includes('listening'));
 assert.ok(ids('Spanish').includes('speaking'));
 assert.ok(!ids('English').includes('speaking'));
 assert.ok(ids('Music').includes('composition'));
});
test('recommendation fits the remaining activity budget and does not assume access to media',()=>{
 const methods=subjectPracticeMethods('Maths');
 assert.equal(recommendPracticeMethod(methods,20).id,'problem');
 assert.equal(recommendPracticeMethod(methods,10).id,'diagram');
 assert.equal(recommendPracticeMethod(subjectPracticeMethods('English'),10).id,'source');
 assert.equal(subjectPracticeMethods('Spanish').find(m=>m.id==='speaking').medium,'offline');
 assert.match(subjectPracticeMethods('Music').find(m=>m.id==='music-listening').attempt,/authorised recording/);
});
test('only covered sections receive subject-aware recommendations, with generic fallback for custom subjects',()=>{
 const data={subjects:[{id:'lang',name:'Spanish'},{id:'other',name:'Custom'}],tasks:[],exams:[],learningCoverage:{version:1,links:[],chapters:[
  {id:'c',subjectId:'lang',book:'Textbook',edition:'',title:'Unit 1',sections:[{id:'s',title:'Introductions',status:'covered'},{id:'u',title:'Unseen',status:'unseen'},{id:'p',title:'Partial',status:'in-progress'}]},
  {id:'d',subjectId:'other',book:'Notes',edition:'',title:'Unit',sections:[{id:'v',title:'Basics',status:'covered'}]}
 ]}};
 const rows=studyActivityCandidates(data,undefined,{date:'2026-12-11'});
 assert.equal(rows.length,2);
 assert.equal(rows.find(a=>a.sectionId==='s').practiceMethod.id,'language-writing');
 assert.equal(rows.find(a=>a.sectionId==='v').practiceMethod.id,'exercise');
 assert.ok(!rows.some(a=>a.sectionId==='u'||a.sectionId==='p'));
});

test('shortened blocks recalculate the suggested method instead of retaining a long exercise',()=>{
 const methods=subjectPracticeMethods('English');
 const a={id:'section:s',kind:'chapter-review',subjectId:'en',title:'Practise: Text',minutes:20,minimum:10,priority:45,essential:false,reason:'Covered',instructions:'Practise',practiceMethods:methods,practiceMethod:recommendPracticeMethod(methods,20)};
 assert.equal(chooseStudyActivity([a],20,new Set()).practiceMethod.id,'essay');
 const short=chooseStudyActivity([a],10,new Set());
 assert.equal(short.minutes,10);assert.equal(short.practiceMethod.id,'source');
});

test('rotate from the last self-checked method but keep suitable time constraints',()=>{
 const methods=subjectPracticeMethods('Spanish');
 assert.equal(recommendPracticeMethod(rotatePracticeMethods(methods,'language-writing'),20).id,'speaking');
 assert.equal(recommendPracticeMethod(rotatePracticeMethods(methods,'speaking'),20).id,'listening');
 assert.equal(recommendPracticeMethod(rotatePracticeMethods(methods,'invalid'),20).id,'language-writing');
 assert.equal(isPracticeMethodId('listening'),true);
 assert.equal(isPracticeMethodId('fictional-method'),false);
});
test('only saved, recent method history and explicit relevant alternatives affect the next recommendation',()=>{
 const data={subjects:[{id:'p',name:'Physics'}],tasks:[],exams:[],learningCoverage:{version:1,links:[],chapters:[{id:'c',subjectId:'p',book:'Notes',edition:'',title:'Motion',sections:[{id:'s',title:'Speed',status:'covered'}]}]}};
 const candidate=(recency)=>studyActivityCandidates({...data,activityRecency:recency},undefined,{date:'2026-12-11'})[0];
 assert.equal(candidate([]).practiceMethod.id,'problem');
 const history={id:'section:s',subjectId:'p',kind:'chapter-review',date:'2026-12-10',methodDate:'2026-12-10',practiceMethod:'problem'};
 assert.equal(candidate([history]).practiceMethod.id,'problem');
 const explicit=structuredClone(data);explicit.learningCoverage.chapters[0].sections[0].topicTags=['Equations of motion','Graph interpretation'];
 const candidateWithLabels=recency=>studyActivityCandidates({...explicit,activityRecency:recency},undefined,{date:'2026-12-11'})[0];
 assert.equal(candidateWithLabels([]).practiceMethod.id,'problem');
 assert.equal(candidateWithLabels([history]).practiceMethod.id,'diagram');
 assert.equal(candidateWithLabels([{...history,methodDate:'2026-11-01'}]).practiceMethod.id,'problem');
 assert.equal(candidateWithLabels([{...history,methodDate:'2026-12-12'}]).practiceMethod.id,'problem');
 assert.equal(candidate([{...history,methodDate:'2026-12-12'}]).practiceMethod.id,'problem');
 assert.equal(candidate([{...history,subjectId:'m'}]).practiceMethod.id,'problem');
});

test('deck creation remains available but does not displace substantive mathematics and physics practice',()=>{
 assert.ok(flashcardCreationPolicy('Maths',undefined,false).priority<flashcardCreationPolicy('Spanish',undefined,false).priority);
 assert.equal(flashcardCreationPolicy('Renamed class','maths',false).minutes,10);
 assert.equal(flashcardCreationPolicy('Maths','custom-maths',false).minutes,15);
 const data={subjects:[{id:'m',name:'Maths'}],tasks:[],exams:[],learningCoverage:{version:1,links:[],chapters:[{id:'c',subjectId:'m',book:'Textbook',edition:'',title:'Algebra',sections:[{id:'s',title:'Equations',status:'covered'}]}]}};
 const review={status:'ready',decks:[]};
 const activities=studyActivityCandidates(data,review,{date:'2026-12-11'});
 assert.equal(chooseStudyActivity(activities,30,new Set()).kind,'chapter-review');
 assert.equal(activities.find(a=>a.kind==='flashcard-create').minutes,10);
 const recent={id:'create:s',subjectId:'m',kind:'flashcard-create',date:'2026-12-10'};
 const again=studyActivityCandidates({...data,activityRecency:[recent]},review,{date:'2026-12-11'});
 assert.ok(again.find(a=>a.kind==='flashcard-create').priority<activities.find(a=>a.kind==='flashcard-create').priority);
});

test('supported instruction precedes a higher-scoring independent task in the exact same section only',()=>{
 const base={subjectId:'p',title:'Activity',minutes:20,minimum:10,priority:55,essential:false,reason:'Test',instructions:'Test'};
 const support={id:'worked',...base,kind:'chapter-review',sectionId:'s',practiceMethods:[{id:'worked-example',supported:true,minimum:10,minutes:15,medium:'either',label:'Worked example',attempt:'Study',check:'Check'}]};
 const question={...base,id:'q',kind:'material-question',priority:90,materialScopeKey:'["s"]'};
 assert.equal(chooseStudyActivity([support,question],30,new Set()).id,'worked');
 assert.equal(chooseStudyActivity([support,question],30,new Set(['worked'])).id,'q');
 assert.equal(chooseStudyActivity([support,{...question,materialScopeKey:'["different"]'}],30,new Set()).id,'q');
 assert.equal(chooseStudyActivity([support,{...question,materialScopeKey:'["s","different"]'}],30,new Set()).id,'q');
 const homework={...base,id:'hw',kind:'homework',essential:true};
 assert.equal(chooseStudyActivity([support,question,homework],30,new Set()).id,'hw');
});

test('confirmed supported practice favours an independent exact-section follow-up within an equal priority tier',()=>{
 const base={subjectId:'p',title:'Activity',minutes:15,minimum:10,priority:70,essential:false,reason:'Test',instructions:'Test',kind:'material-question'};
 const other={...base,id:'a',subjectId:'m',materialScopeKey:'["other"]'};
 const same={...base,id:'b',materialScopeKey:'["s"]'};
 const previous={kind:'chapter-review',subjectId:'p',sectionId:'s',completedMethod:'worked-example'};
 assert.equal(chooseStudyActivity([other,same],30,new Set(),previous).id,'b');
 assert.match(chooseStudyActivity([other,same],30,new Set(),previous).reason,/Independent follow-up/);
 assert.equal(chooseStudyActivity([other,same],30,new Set(['b']),previous).id,'a');
 assert.equal(chooseStudyActivity([other,same],30,new Set(),{...previous,completedMethod:undefined}).id,'a');
 assert.equal(chooseStudyActivity([{...other,priority:90},same],30,new Set(),previous).id,'a');
});

test('contrasting methods influence equal-priority independent practice only, without pre-answer topic hints',()=>{
 const base={subjectId:'p',title:'Independent practice',minutes:15,minimum:15,priority:70,essential:false,reason:'Reviewed question',instructions:'Work independently',kind:'material-question'};
 const previous={kind:'material-question',subjectId:'p',practiceContrasts:[{family:'optical-process',side:'a',sections:['a']}]};
 const contrast={...base,id:'z',practiceContrasts:[{family:'optical-process',side:'b',sections:['b']}]};
 const other={...base,id:'a',subjectId:'m'};
 const next=chooseStudyActivity([contrast,other],30,new Set(),previous);
 assert.equal(next.id,'z');assert.match(next.instructions,/Identify the relevant principle/);
 assert.doesNotMatch(next.reason+' '+next.instructions,/reflection|refraction|optical-process/i);
 assert.equal(chooseStudyActivity([contrast,{...other,priority:71}],30,new Set(),previous).id,'a');
 assert.equal(chooseStudyActivity([contrast,other],30,new Set(['z']),previous).id,'a');
 assert.equal(chooseStudyActivity([contrast,other],30,new Set(),{...previous,practiceContrasts:undefined}).id,'a');
 assert.equal(chooseStudyActivity([{...contrast,practiceContrasts:[{family:'optical-process',side:'b',sections:['a']}]},other],30,new Set(),previous).id,'a');
 const homework={...other,kind:'homework',essential:true,priority:1};
 assert.equal(chooseStudyActivity([contrast,homework],30,new Set(),previous).id,'a');
});

test('specific learning methods follow exact section labels without suppressing manual alternatives',()=>{
 const physics=subjectPracticeMethods('Physics');
 assert.equal(sectionPracticeMethods(physics,['Experimental uncertainty']).methods[0].id,'practical');
 assert.equal(sectionPracticeMethods(physics,['Graph interpretation']).methods[0].id,'diagram');
 assert.equal(sectionPracticeMethods(physics,['Graph interpretation'],'diagram').methods[0].id,'diagram');
 assert.equal(sectionPracticeMethods(physics,['A chapter with no matching label'],'problem').methods[0].id,'problem');
 assert.equal(sectionPracticeMethods(physics,['music theory']).matched,false);
 assert.equal(sectionPracticeMethods(subjectPracticeMethods('Music'),['Music theory']).methods[0].id,'composition');
 assert.equal(sectionPracticeMethods(subjectPracticeMethods('Spanish'),['Listening comprehension']).methods[0].id,'listening');
 const ranked=sectionPracticeMethods(physics,['Graph interpretation']);
 assert.deepEqual(new Set(ranked.methods.map(m=>m.id)),new Set(physics.map(m=>m.id)));
});


test('short guided study time does not imply a change to an unrelated format',()=>{
 const maths=subjectPracticeMethods('Maths');
 assert.equal(recommendGuidedPracticeMethod(maths,10).id,'exercise');
 assert.equal(recommendGuidedPracticeMethod(maths,20).id,'problem');
 const a={id:'section:s',kind:'chapter-review',subjectId:'m',title:'Practise: Algebra',minutes:20,minimum:10,priority:55,essential:false,reason:'Covered',instructions:'Practise',practiceMethods:maths,practiceReason:'Use the subject-relevant method'};
 assert.equal(chooseStudyActivity([a],10,new Set()).practiceMethod.id,'exercise');
});
