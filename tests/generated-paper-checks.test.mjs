import test from 'node:test';
import assert from 'node:assert/strict';
import {examNotation,typesetScripts,scriptRuns,styledWidth,SCRIPT} from '../preview/src/features/papers/exam-notation.ts';
import {readPaperCatalogue} from '../preview/src/features/papers/paper-catalogue.ts';
import {readFileSync} from 'node:fs';
import {unavailableExamReason,newSpecificationNotice,subjectExamTemplates,onlineCurricula} from '../preview/src/features/papers/exam-generator.ts';
import {lcBooklet} from '../preview/src/features/papers/lc-booklet.ts';
import {layoutTextRows} from '../preview/src/features/papers/whole-exam-layout.ts';
import {missingReference,marksShortfall,officialBranding} from '../preview/src/features/papers/exam-checks.ts';

const show=text=>scriptRuns(typesetScripts(examNotation(text))).map(r=>r.style==='normal'?r.text:r.style+'['+r.text+']').join('');

test('powers and subscripts written by real replies are typeset, not printed as ^ and _',()=>{
 const cases=[
  ['y = e^(2x) cos(3x)','y = esup[2x] cos(3x)'],
  ['M_E = 5.97 × 10^24 kg','Msub[E] = 5.97 × 10sup[24] kg'],
  ['U_(n+1) = 2 U_n + 30','Usub[n+1] = 2 Usub[n] + 30'],
  ['ClO^- + 2I^- + 2H^+','ClOsup[-] + 2Isup[-] + 2Hsup[+]'],
  ['H_2SO_4 and Fe^3+','Hsub[2]SOsub[4] and Fesup[3+]'],
  ['∫_0^(π/6) sin x dx','∫sub[0]sup[π/6] sin x dx'],
  ['a chlorine radical (Cl^\\bullet)','a chlorine radical (Clsup[•])'],
  ['4\\vec{i} - 2\\vec{j}','4vec[i] - 2vec[j]'],
  ['x^2+y^2','xsup[2]+ysup[2]'],
  ['25^\\circ C and 90^{\\circ}','25° C and 90°'],
 ];
 for(const [input,expected] of cases)assert.equal(show(input),expected,input);
});

test('names, blanks and prose keep their characters',()=>{
 for(const text of ['total_score and __init__','Name: ______','a smile ^ here'])assert.equal(typesetScripts(text),text);
});

test('a raised run that wraps stays raised on the next line',()=>{
 const measure=t=>t.length;
 const rows=layoutTextRows('x'+SCRIPT.sup+'aaaa bbbb'+SCRIPT.end,4,measure);
 assert.ok(rows.length>1);
 for(const row of rows.slice(1))assert.ok(scriptRuns(row).every(run=>run.style==='sup'),row);
 assert.equal(styledWidth('x'+SCRIPT.sub+'ab'+SCRIPT.end,measure),1+2*.7);
});

test('an over-long word fills the current line so a bullet is not left alone',()=>{
 assert.deepEqual(layoutTextRows('• スマホアプリで遠隔操作',6,t=>t.length),['• スマホア','プリで遠隔操','作']);
});

test('references to material the paper does not contain are found',()=>{
 const ask=(text,extra={})=>missingReference({text,drawing:false,table:false,...extra});
 assert.equal(ask('Examine the 1:50 000 Ordnance Survey map accompanying this paper.'),'Ordnance Survey map');
 assert.equal(ask('Examine the aerial photograph of the target area accompanying this paper.'),'aerial photograph');
 assert.equal(ask('The diagram below shows a cell.'),'diagram');
 assert.equal(ask('Complete the table below.'),'table');
 assert.equal(ask('Label Figure 2.'),'figure');
 assert.equal(ask('The diagram below shows a cell.',{drawing:true}),null);
 assert.equal(ask('The graph below shows the results.',{table:true}),null);
 for(const text of ['Explain how settlement patterns appear on Ordnance Survey maps.','Draw a labelled diagram of the apparatus.','Sketch the graph in the space below.','Study the documents below.','He kept a photograph of his mother.'])
  assert.equal(ask(text),null,text);
});

test('part marks short of the question total are reported',()=>{
 const rule='Questions 1–3 are experiments. Choose any eight at 50 marks each.';
 assert.deepEqual(marksShortfall(rule,11,['[3]','(12 marks)','[29]']),{worth:50,printed:44});
 assert.equal(marksShortfall(rule,11,['[50]','[6]']),null,'internal choice may print more');
 assert.equal(marksShortfall(rule,11,['(a)']),null,'no allocation was printed');
 assert.equal(marksShortfall('Answer any eight.',11,['[3]']),null);
 assert.equal(marksShortfall('Answer three parts for 30 marks each.',1,['[3]']),null);
});

test('copied official branding is recognised',()=>{
 for(const text of ['Coimisiún na Scrúduithe StáitState Examinations Commission','LEAVING CERTIFICATE EXAMINATION 2026','Tuesday 23 June — Morning 9:30 – 12:00','Centre Stamp:'])
  assert.ok(officialBranding.test(text),text);
 for(const text of ['Leaving Certificate · AI practice','On Tuesday the committee met.'])assert.ok(!officialBranding.test(text),text);
});

test('a subject without a generator says what the archive is missing',()=>{
 const doc=(subjectId,kind,year,level='higher')=>({id:subjectId+kind+year+level,cycle:'lc',subjectId,subjectName:subjectId,kind,year,level,language:'english-version',label:'Paper'});
 const docs=[doc('history','paper',2026),doc('history----later-modern','scheme',2026),doc('link-modules','scheme',2026),doc('geography','paper',2026,'ordinary')];
 assert.match(unavailableExamReason(docs,'history----later-modern'),/marking schemes only.*under History/);
 assert.match(unavailableExamReason(docs,'link-modules'),/no written question paper/);
 assert.match(unavailableExamReason(docs,'geography','ordinary'),/needs two years/);
 assert.match(unavailableExamReason(docs,'geography','higher'),/no written question paper for geography at this level/);
});

test('Ordinary Level Religious Education offers three questions in Unit One',()=>{
 const paper={id:'x',cycle:'lc',subjectId:'religious-education',subjectName:'Religious Education',kind:'paper',year:2026,level:'ordinary',language:'english-version',label:'Paper'};
 assert.equal(lcBooklet(paper).groups[0][1],3);
 assert.equal(lcBooklet({...paper,level:'higher'}).groups[0][1],2);
});

test('students are told when their sitting uses a newer specification',()=>{
 const paper=(subjectName,year)=>({cycle:'lc',subjectName,year});
 const december2026=new Date('2026-12-01');
 assert.match(newSpecificationNotice(paper('Biology',2026),december2026),/new specification from 2027/);
 assert.equal(newSpecificationNotice(paper('Biology',2027),december2026),'');
 assert.equal(newSpecificationNotice(paper('Biology',2025),new Date('2026-03-01')),'');
 assert.equal(newSpecificationNotice(paper('History',2026),december2026),'');
});

test('no format is offered without a specification the server can supply',async()=>{
 const source=readFileSync(new URL('../supabase/functions/exam-curriculum-pdf/index.ts',import.meta.url),'utf8');
 assert.deepEqual([...onlineCurricula].sort(),[...source.matchAll(/^ {2}"((?:lc|jc)-[a-z-]+)": "https:/gm)].map(m=>m[1]).sort());
 const make=(subjectId,subjectName,year,kind)=>({id:'jc/'+subjectId+'/'+year+'/'+kind+'.pdf',cycle:'jc',subjectId,subjectName,year,kind,level:'common',language:'english-version',label:'Common Level'+(kind==='scheme'?' marking scheme':''),bytes:100});
 const docs=[['english','English'],['science','Science']].flatMap(([id,name])=>[2025,2026].flatMap(year=>[make(id,name,year,'paper'),make(id,name,year,'scheme')]));
 assert.equal(subjectExamTemplates(docs,'science').length,1);
 assert.deepEqual(subjectExamTemplates(docs,'english'),[]);
 assert.match(unavailableExamReason(docs,'english'),/official specification for it has not been added/);
});

test('booklets the archive names only by level can be told apart and paired',()=>{
 const entry=(subjectId,year,file,label='Ordinary Level',subjectName='Geography',level='ordinary')=>({level:'lc',subjectId,subjectName,year,label,language:'english-version',file:'lc/'+subjectId+'/'+year+'/'+file,bytes:1000});
 const scheme=(subjectId,year,code,subjectName)=>entry(subjectId,year,'sec-marking-schemes/'+code+'.pdf','Marking Scheme - Ordinary Level',subjectName);
 const docs=readPaperCatalogue([
  entry('geography',2026,'paper-official-lc005glp042ev.pdf'),entry('geography',2026,'paper-official-lc005glp043ev.pdf'),
  entry('geography',2024,'paper-part-1-ordinary-level-ev.pdf','Part 1 / Ordinary Level'),entry('geography',2024,'paper-part-2-ordinary-level-ev.pdf','Part 2 / Ordinary Level'),
  scheme('geography',2026,'LC005GLP000EV','Geography'),scheme('geography',2024,'LC005GLP000EV','Geography'),
  entry('history',2026,'paper-ordinary-level-ev.pdf','Ordinary Level','History'),entry('history',2025,'paper-ordinary-level-ev.pdf','Ordinary Level','History'),
  scheme('history----later-modern',2026,'LC004GLP000EV','History - Later Modern'),scheme('history----later-modern',2025,'LC004GLP000EV','History - Later Modern')
 ],'lc').documents;
 assert.deepEqual(subjectExamTemplates(docs,'geography').map(p=>p.label),['Part 1 / Ordinary Level','Part 2 / Ordinary Level']);
 assert.deepEqual(subjectExamTemplates(docs,'history').map(p=>p.level),['ordinary']);
});

test('a marking-scheme entry only points to a subject that can create a paper',()=>{
 const doc=(subjectId,subjectName,kind)=>({cycle:'jc',subjectId,subjectName,kind,level:'higher',year:2026,label:'Higher Level',language:'english-version'});
 assert.match(unavailableExamReason([doc('history----later-modern','History Later Modern','scheme'),doc('history','History','paper')],'history----later-modern'),/no written question paper/);
});
