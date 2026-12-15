import assert from 'node:assert/strict';
import test from 'node:test';
import {EXAM_QUESTION_INDEX,findIndexedQuestions,indexedQuestionDraft,indexedPaperComponent} from '../preview/src/features/learning/exam-question-index.ts';
import {prepareIndexedBatch,prepareCoveredIndexedBatch,indexedAlreadySaved} from '../preview/src/features/learning/indexed-batch.ts';

const entries=EXAM_QUESTION_INDEX.filter(q=>q.id.startsWith('lc-maths-2025-h-'));
const p1=entries.filter(q=>q.id.startsWith('lc-maths-2025-h-p1-'));
const p2=entries.filter(q=>q.id.startsWith('lc-maths-2025-h-p2-'));
const base={cycle:'lc',subjectId:'maths',subjectName:'Maths',year:2025,language:'english-version',level:'higher',bytes:1};
const docs=[{...base,id:p1[0].paperId,kind:'paper',label:'Higher Level Paper 1'},{...base,id:p2[0].paperId,kind:'paper',label:'Higher Level Paper 2'},{...base,id:p1[0].schemeId,kind:'scheme',label:'Higher Level Marking Scheme'}];
const get=(id)=>entries.find(q=>q.id==='lc-maths-2025-h-'+id);

test('LC Maths 2025 index covers both papers with nonoverlapping marking-unit totals',()=>{
 assert.equal(entries.length,28);
 assert.equal(p1.length,17);
 assert.equal(p2.length,11);
 assert.equal(p1.reduce((n,q)=>n+q.marks,0),380);
 assert.equal(p2.reduce((n,q)=>n+q.marks,0),370);
 assert.equal(new Set(EXAM_QUESTION_INDEX.map(q=>q.id)).size,EXAM_QUESTION_INDEX.length);
 assert.equal(get('p1-q5').schemeEndPage,17);
 assert.equal(get('p1-q10').marks,50);
 assert.equal(get('p2-q7a'),undefined);
 for(const q of entries){
  assert.ok(q.topics.length&&q.minutes>=5);
  assert.ok(q.paperPage>=4&&(q.paperEndPage??q.paperPage)<=30);
  assert.ok(q.schemePage>=(p1.includes(q)?7:42)&&(q.schemeEndPage??q.schemePage)<=(p1.includes(q)?37:71));
  const draft=indexedQuestionDraft(q,docs);
  assert.ok(draft,q.id);
  assert.equal(draft.archive.paperId,q.paperId);
  assert.equal(draft.archive.schemeId,q.schemeId);
  assert.equal(draft.row.maxMarks,q.marks);
  assert.equal(draft.row.prompt,'');
  assert.equal(draft.row.solution,'');
 }
});
test('numbered paper search does not confuse question numbers or combined scheme',()=>{
 assert.equal(indexedPaperComponent(p1[0].paperId),'Paper 1');
 assert.equal(indexedPaperComponent(p2[0].paperId),'Paper 2');
 assert.equal(findIndexedQuestions(docs,'maths','2025 paper 1').length,17);
 assert.equal(findIndexedQuestions(docs,'maths','2025 paper two').length,11);
 assert.ok(findIndexedQuestions(docs,'maths','paper 1 question 4').every(x=>x.entry.paperId===p1[0].paperId));
 assert.ok(findIndexedQuestions(docs,'maths','paper 2 probability').length>=2);
 assert.equal(findIndexedQuestions(docs,'physics','2025').length,0);
 assert.equal(findIndexedQuestions(docs.slice(0,2),'maths','2025').length,0);
});
test('matching references on different Maths papers remain distinct and covered drafts stay unapproved',()=>{
 const a=get('p1-q4'),b=get('p2-q4');
 assert.equal(a.reference,b.reference);
 const saved={reference:a.reference,archive:{paperId:a.paperId}};
 assert.equal(indexedAlreadySaved(a,[saved]),true);
 assert.equal(indexedAlreadySaved(b,[saved]),false);
 assert.equal(prepareIndexedBatch([a.id,b.id],docs,[],['maths']).length,2);
 const coverage={version:1,links:[],chapters:[{id:'c',subjectId:'m',book:'Book',edition:'',title:'Topics',sections:a.topics.map((title,i)=>({id:'s'+i,title,status:'covered'}))}]};
 const batch=prepareCoveredIndexedBatch([a.id],docs,[],['maths'],coverage,'m');
 assert.equal(batch.length,1);
 assert.equal(batch[0].reviewed,false);
 assert.equal(batch[0].referenceOnly,true);
 coverage.chapters[0].sections[0].status='in-progress';
 assert.equal(prepareCoveredIndexedBatch([a.id],docs,[],['maths'],coverage,'m'),null);
});
