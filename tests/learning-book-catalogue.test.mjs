import assert from 'node:assert/strict';
import test from 'node:test';
import {BOOK_CATALOGUE,decodeOutlineTemplate,exportOutlineTemplate,parseOutlineTemplate} from '../preview/src/features/learning/book-catalogue.ts';
import {applyClassCoverage,readClassCoverage} from '../preview/src/features/learning/class-coverage.ts';
import {applyPlannerCommand} from '../preview/src/features/planner/planner-commands.ts';
import {EXAM_QUESTION_INDEX,resolveIndexedQuestion,findIndexedQuestions,indexedQuestionDraft} from '../preview/src/features/learning/exam-question-index.ts';
const state={settings:{},subjects:[{id:'p',name:'Physics',active:true}]};
const template={version:1,book:'My Physics',edition:'2025',chapters:[{title:'Motion',sections:['Speed','Velocity']},{title:'Forces',sections:['Mass','Weight']}]};
test('reviewed outline import creates unseen chapters, preserves current progress and ignores extra private fields',()=>{
 const source={...template,progress:'covered',notes:'private',chapters:template.chapters.map(c=>({...c,studentId:'private'}))};
 assert.deepEqual(decodeOutlineTemplate(source),template);
 assert.ok(applyClassCoverage(state,{kind:'import-learning-outline',subjectId:'p',template,reviewed:false}).error);
 const r=applyPlannerCommand(state,{kind:'import-learning-outline',subjectId:'p',template:source,reviewed:true},'2026-12-10');
 assert.ok(r.snapshot,r.error);
 const coverage=readClassCoverage(r.snapshot),chapter=coverage.chapters[0];
 assert.equal(coverage.chapters.length,2);
 assert.ok(coverage.chapters.every(c=>c.sections.every(s=>s.status==='unseen')));
 const covered=applyClassCoverage(r.snapshot,{kind:'set-learning-section',chapterId:chapter.id,sectionId:chapter.sections[0].id,status:'covered'}).snapshot;
 const expanded={...template,chapters:[...template.chapters,{title:'Waves',sections:['Frequency']}]};
 const result=applyClassCoverage(covered,{kind:'import-learning-outline',subjectId:'p',template:expanded,reviewed:true});
 assert.equal(readClassCoverage(result.snapshot).chapters[0].id,chapter.id);
 assert.equal(readClassCoverage(result.snapshot).chapters[0].sections[0].status,'covered');
 assert.equal(readClassCoverage(result.snapshot).chapters.length,3);
 assert.deepEqual(exportOutlineTemplate(readClassCoverage(covered),'p','My Physics','2025'),template);
 assert.equal(readClassCoverage(state).chapters.length,0);
 assert.ok(applyClassCoverage(covered,{kind:'import-learning-outline',subjectId:'p',template,reviewed:true}).error);
});
test('outline catalogue requires a specific edition, distinct chapters and sections, bounded JSON',()=>{
 assert.equal(parseOutlineTemplate(JSON.stringify(template)).book,'My Physics');
 assert.equal(decodeOutlineTemplate({...template,edition:''}),null);
 assert.equal(decodeOutlineTemplate({...template,chapters:[template.chapters[0],{...template.chapters[0],title:' motion '}]}),null);
 assert.equal(decodeOutlineTemplate({...template,chapters:[{title:'Test',sections:['Same',' same ']}]}),null);
 assert.equal(parseOutlineTemplate('x'.repeat(85001)),null);
 assert.equal(new Set(BOOK_CATALOGUE.map(b=>b.id)).size,BOOK_CATALOGUE.length);
});
test('indexed questions resolve only exact compatible archive document pairs and search by editorial topic',()=>{
 const entry=EXAM_QUESTION_INDEX[0];
 const paper={id:entry.paperId,cycle:'lc',subjectId:'physics',subjectName:'Physics',year:2025,label:'Higher Level',language:'english-version',kind:'paper',level:'higher',bytes:1};
 const scheme={...paper,id:entry.schemeId,kind:'scheme',label:'Higher Level Marking Scheme'};
 assert.equal(resolveIndexedQuestion(entry,[paper,scheme]).entry.id,entry.id);
 assert.equal(resolveIndexedQuestion(entry,[paper,{...scheme,level:'ordinary'}]),null);
 assert.equal(resolveIndexedQuestion(entry,[paper]),null);
 assert.equal(findIndexedQuestions([paper,scheme],'physics','moments').length,1);
 assert.equal(findIndexedQuestions([paper,scheme],'maths','').length,0);
 assert.equal(EXAM_QUESTION_INDEX.length,132);
 assert.equal(EXAM_QUESTION_INDEX.filter(q=>q.paperId===entry.paperId).length,30);
 assert.equal(new Set(EXAM_QUESTION_INDEX.map(q=>q.id)).size,EXAM_QUESTION_INDEX.length);
 assert.ok(EXAM_QUESTION_INDEX.slice(0,5).every(q=>q.requiresOriginalPage&&q.marks===40));
 assert.equal(EXAM_QUESTION_INDEX.filter(q=>q.paperId===entry.paperId&&/^Question 6\(/.test(q.reference)).length,12);
 assert.ok(EXAM_QUESTION_INDEX.filter(q=>q.paperId===entry.paperId&&/^Question 6\(/.test(q.reference)).every(q=>q.marks===7&&q.minutes===5));
 assert.equal(EXAM_QUESTION_INDEX.filter(q=>q.paperId===entry.paperId&&q.reference.startsWith('Question 13(')).reduce((n,q)=>n+q.marks,0),56);
 assert.equal(EXAM_QUESTION_INDEX.filter(q=>q.paperId===entry.paperId&&q.reference.startsWith('Question 14(')).reduce((n,q)=>n+q.marks,0),112);
 assert.ok(EXAM_QUESTION_INDEX.filter(q=>q.paperId.includes('/physics/')).every(q=>q.paperPage>=2&&q.paperPage<=18&&q.schemePage>=6&&q.schemePage<=25&&q.minutes>=5&&q.minutes<=120));
 assert.equal(findIndexedQuestions([paper,scheme],'physics','2025 capacitance')[0].entry.reference,'Question 6(g)');
 const selected=EXAM_QUESTION_INDEX.find(q=>q.reference==='Question 6(g)');
 const draft=indexedQuestionDraft(selected,[paper,scheme]);
 assert.equal(draft.minutes,5);assert.equal(draft.row.maxMarks,7);assert.equal(draft.row.reference,'Question 6(g)');
 assert.equal(draft.row.prompt,'');assert.equal(draft.row.solution,'');assert.equal(draft.row.teacherMarks,null);assert.equal(draft.row.uncertain,true);
 assert.equal(draft.archive.paperPage,8);assert.equal(draft.archive.schemePage,12);
 assert.equal(indexedQuestionDraft(selected,[paper]),null);
});

test('2024 physics experiment index resolves against its own paper and scheme',()=>{
 const entries=EXAM_QUESTION_INDEX.filter(q=>q.id.startsWith('lc-physics-2024-'));
 assert.equal(entries.length,33);
 const experiments=entries.slice(0,5);
 assert.deepEqual(experiments.map(q=>q.paperPage),[2,3,3,4,4]);
 assert.deepEqual(experiments.map(q=>q.schemePage),[6,7,8,9,10]);
 assert.ok(experiments.every(q=>q.marks===40&&q.requiresOriginalPage));
 assert.equal(entries.filter(q=>/^Question 6\(/.test(q.reference)).length,13);
 assert.equal(entries.filter(q=>q.reference.startsWith('Question 9(')).reduce((n,q)=>n+q.marks,0),56);
 assert.equal(entries.filter(q=>q.reference.startsWith('Question 10(')).reduce((n,q)=>n+q.marks,0),56);
 assert.equal(entries.filter(q=>q.reference.startsWith('Question 14(')).reduce((n,q)=>n+q.marks,0),112);
 assert.ok(entries.every(q=>q.paperPage<=15&&q.schemePage<=22));
 const paper={id:entries[0].paperId,cycle:'lc',subjectId:'physics',subjectName:'Physics',year:2024,label:'Higher Level',language:'english-version',kind:'paper',level:'higher',bytes:1};
 const scheme={...paper,id:entries[0].schemeId,kind:'scheme',label:'Higher Level Marking Scheme'};
 assert.equal(findIndexedQuestions([paper,scheme],'physics','2024 resonance')[0].entry.id,entries[3].id);
 assert.equal(findIndexedQuestions([paper,scheme],'physics','2024 galvanometer')[0].entry.id,'lc-physics-2024-h-q6l-applied');
 assert.equal(findIndexedQuestions([paper,scheme],'physics','2025').length,0);
 assert.equal(indexedQuestionDraft(entries[0],[paper,scheme]).archive.paperPage,2);
});

test('Applied Mathematics 2025 index covers all written marks with contiguous question page ranges',()=>{
 const entries=EXAM_QUESTION_INDEX.filter(q=>q.id.startsWith('lc-applied-maths-2025-'));
 assert.equal(entries.length,18);
 assert.equal(entries.reduce((n,q)=>n+q.marks,0),500);
 for(let i=1;i<=10;i++)assert.equal(entries.filter(q=>new RegExp('^Question '+i+'(?:\\(|$)').test(q.reference)).reduce((n,q)=>n+q.marks,0),50);
 assert.ok(entries.every(q=>q.paperPage>=3&&(q.paperEndPage??q.paperPage)<=40&&q.schemePage>=6&&q.schemePage<=15));
 const paper={id:entries[0].paperId,cycle:'lc',subjectId:'applied-maths',subjectName:'Applied Mathematics',year:2025,label:'Higher Level',language:'english-version',kind:'paper',level:'higher',bytes:1};
 const scheme={...paper,id:entries[0].schemeId,kind:'scheme',label:'Higher Level Marking Scheme'};
 const result=findIndexedQuestions([paper,scheme],'applied-maths','conical pendulum');
 assert.equal(result.length,1);
 const draft=indexedQuestionDraft(result[0].entry,[paper,scheme]);
 assert.equal(draft.archive.paperPage,4);assert.equal(draft.archive.paperEndPage,5);
 assert.equal(draft.row.maxMarks,30);
 assert.equal(indexedQuestionDraft(entries[0],[paper,scheme]).archive.paperEndPage,undefined);
 assert.equal(findIndexedQuestions([paper,scheme],'physics','').length,0);
});

test('2024 Applied Mathematics includes all ten complete questions and 500 available marks',()=>{
 const rows=EXAM_QUESTION_INDEX.filter(q=>q.id.startsWith('lc-applied-maths-2024-'));
 assert.equal(rows.length,10);assert.equal(rows.reduce((n,q)=>n+q.marks,0),500);
 assert.deepEqual(rows.map(q=>q.paperPage),[3,7,10,14,18,22,26,30,34,38]);
 assert.deepEqual(rows.map(q=>q.paperEndPage),[6,9,13,17,21,25,29,33,37,40]);
 assert.deepEqual(rows.map(q=>q.schemePage),[6,7,8,9,10,11,12,13,14,15]);
});
test('2025 Junior Cycle Maths covers 270 marks and preserves multi-page scheme scope',()=>{
 const rows=EXAM_QUESTION_INDEX.filter(q=>q.id.startsWith('jc-maths-2025-'));
 assert.equal(rows.length,13);assert.equal(rows.reduce((n,q)=>n+q.marks,0),270);
 assert.deepEqual(rows.map(q=>q.paperPage),[3,4,6,8,10,12,14,17,18,20,21,22,24]);
 const paper={id:rows[0].paperId,cycle:'jc',subjectId:'maths',subjectName:'Mathematics',year:2025,label:'Higher Level',language:'english-version',kind:'paper',level:'higher',bytes:1};
 const scheme={...paper,id:rows[0].schemeId,kind:'scheme',label:'Higher Level Marking Scheme'};
 const draft=indexedQuestionDraft(rows[6],[paper,scheme]);
 assert.equal(draft.archive.paperPage,14);assert.equal(draft.archive.paperEndPage,16);
 assert.equal(draft.archive.schemePage,14);assert.equal(draft.archive.schemeEndPage,16);assert.equal(draft.row.maxMarks,60);
 assert.equal(findIndexedQuestions([paper,scheme],'maths','Venn diagrams')[0].entry.reference,'Question 10');
 assert.equal(findIndexedQuestions([paper,scheme],'applied-maths','').length,0);
});

test('portable reviewed topic labels are opt-in, validated, and imported as unseen metadata only',()=>{
 const annotated={...template,chapters:[{...template.chapters[0],topicLabels:[{section:'Speed',tags:['Linear motion','Velocity magnitude'],privateNote:'ignore'}]},template.chapters[1]]};
 const decoded=decodeOutlineTemplate(annotated);
 assert.deepEqual(decoded.chapters[0].topicLabels,[{section:'Speed',tags:['Linear motion','Velocity magnitude']}]);
 const saved=applyClassCoverage(state,{kind:'import-learning-outline',subjectId:'p',template:decoded,reviewed:true}).snapshot;
 const coverage=readClassCoverage(saved),motion=coverage.chapters[0];
 assert.equal(motion.sections[0].status,'unseen');assert.deepEqual(motion.sections[0].topicTags,['Linear motion','Velocity magnitude']);
 assert.equal(motion.sections[1].topicTags,undefined);
 assert.deepEqual(exportOutlineTemplate(coverage,'p','My Physics','2025'),template);
 assert.deepEqual(exportOutlineTemplate(coverage,'p','My Physics','2025',true),decoded);
 const legacy=applyClassCoverage(state,{kind:'import-learning-outline',subjectId:'p',template,reviewed:true}).snapshot;
 const expanded={...annotated,chapters:[...annotated.chapters,{title:'Waves',sections:['Frequency'],topicLabels:[{section:'Frequency',tags:['Oscillation rate']}]}]};
 const merged=applyClassCoverage(legacy,{kind:'import-learning-outline',subjectId:'p',template:expanded,reviewed:true}).snapshot;
 assert.equal(readClassCoverage(merged).chapters[0].sections[0].topicTags,undefined);
 assert.deepEqual(readClassCoverage(merged).chapters[2].sections[0].topicTags,['Oscillation rate']);
 for(const labels of [[{section:'Not present',tags:['Motion']}],[{section:'Speed',tags:['Motion','motion']}],[{section:'Speed',tags:['Motion']},{section:'speed',tags:['Forces']}],[{section:'Speed',tags:[]}]]){
  assert.equal(decodeOutlineTemplate({...template,chapters:[{...template.chapters[0],topicLabels:labels}]}),null);
 }
});
