import test from 'node:test';
import assert from 'node:assert/strict';
import {linesFromItems,segmentPaper,segmentScheme,schemeMismatch,assignAnswers,paperPart} from '../preview/src/features/papers/paper-segments.ts';
import {decodeQuestionMark,markQuestion,overallResult,requestHelp,runMarking,schemeBlock,schemeChunks,subjectBlock} from '../preview/src/features/papers/paper-marking.ts';
import {applyExamPrepCommand,readExamPrepHistory} from '../preview/src/features/exam-prep/exam-prep-history.ts';
import {readPaperMarks} from '../preview/src/features/exam-prep/paper-marks.ts';
import {readStudySignals,studyToday} from '../preview/src/features/exam-prep/study-signals.ts';
import {assessmentPreset} from '../preview/src/features/exam-prep/reference-content.ts';

const line=(page,y,text,x=.1)=>({page,x,y,text});
const paperLines=[
 line(1,.1,'Section A'),line(1,.14,'Answer two questions from this section.'),
 line(2,.1,'Question 1 (30 marks)'),line(2,.2,'Differentiate the polynomial function and evaluate the gradient.'),line(2,.94,'3'),
 line(3,.1,'Question 2 (30 marks)'),line(3,.2,'Calculate the probability of drawing two yellow marbles.'),
 line(4,.1,'Question 3 (30 marks)'),line(4,.2,'Construct the circumcircle of the triangle shown.')
];
const questions=segmentPaper(paperLines,4).questions;

test('a paper splits into its questions with marks, section and choice rule',()=>{
 const structure=segmentPaper(paperLines,4);
 assert.deepEqual(structure.questions.map(q=>[q.id,q.max,q.section]),[['1',30,'A'],['2',30,'A'],['3',30,'A']]);
 assert.deepEqual(structure.rules,{A:2});
 assert.match(structure.questions[0].text,/polynomial/);
 assert.doesNotMatch(structure.questions[0].text,/probability/);
});
test('doubled maths glyphs and unmapped characters are cleaned from extracted text',()=>{
 const x='\u{1D465}';
 const [only]=linesFromItems(1,[{str:'Solve '+x+x+' + 1\uFFFD',transform:[1,0,0,1,60,700],width:80,height:10}],{width:600,height:800});
 assert.equal(only.text,'Solve '+x+' + 1');
});
test('scheme blocks follow explicit headings and stay with their own question',()=>{
 const scheme=[line(1,.1,'Marking scheme'),line(2,.1,'Question 1'),line(2,.2,'Differentiate the polynomial: 10 marks.'),line(3,.1,'Question 2'),line(3,.2,'Probability of yellow marbles: 10 marks.'),line(4,.1,'Question 3'),line(4,.2,'Circumcircle constructed: 10 marks.')];
 const {blocks}=segmentScheme(scheme,4,questions,null);
 assert.match(blocks[0].text,/polynomial/);assert.match(blocks[1].text,/marbles/);assert.match(blocks[2].text,/Circumcircle/);
});
test('numbered marking notes are not mistaken for questions',()=>{
 const notes=[line(1,.1,'1. Read the whole answer before awarding anything.'),line(1,.2,'2. Accept any reasonable alternative.'),line(1,.3,'3. Cancelled work may still earn credit.')];
 assert.deepEqual(segmentScheme(notes,1,questions,null).blocks,[null,null,null]);
});
test('a mark total or a part letter after a question number stays out of the number',()=>{
 const run=texts=>segmentScheme(texts.flatMap((text,i)=>[line(i+1,.1,text),line(i+1,.2,'Differentiate polynomial marbles circumcircle.')]),3,questions,null).blocks.map(b=>b?.start.page);
 assert.deepEqual(run(['Question 1 30 marks','Question 2 30(15,15) marks','Question 3 30 marks']),[1,2,3]);
 assert.deepEqual(run(['Question 1a Marks','Question 2b Marks','Question 3a Marks']),[1,2,3]);
});
test('table headings mark the start of each question in the right paper',()=>{
 const table=(page,paper,n)=>[line(page,.05,'P'+paper+' Q'+n+' Model Solution – 30 Marks Marking Notes'),line(page,.3,'Q1: halfway between the values')];
 const scheme=[...table(1,1,1),...table(2,1,2),...table(3,1,3),line(4,.05,'Structure of the marking scheme – Paper 2'),...table(5,2,1),...table(6,2,1),...table(7,2,2),...table(8,2,3)];
 const {blocks}=segmentScheme(scheme,8,questions,{word:'paper',number:2});
 assert.deepEqual(blocks.map(b=>b?.start.page),[5,7,8]);
});
test('headings from another section with different mark totals are not used',()=>{
 const scheme=[1,2,3].flatMap(n=>[line(n,.1,'Question '+n+' (10 marks)'),line(n,.2,'Listening excerpt.')]);
 assert.deepEqual(segmentScheme(scheme,3,questions,null).blocks,[null,null,null]);
 // A single misprinted total does not throw the rest away.
 const typo=[1,2,3].flatMap(n=>[line(n,.1,'Question '+n+' ('+(n===2?40:30)+' marks)'),line(n,.2,'Answer.')]);
 assert.ok(segmentScheme(typo,3,questions,null).blocks.every(Boolean));
});
test('a long answers-only scheme headed by part, like "3(a) (i)", is split at the first part',()=>{
 const asked=Array.from({length:8},(_,i)=>({number:i+1,text:'Question about pulleys and inclined planes',max:null,section:''}));
 const scheme=asked.flatMap(q=>[line(q.number,.1,q.number+'(a) (i)'),line(q.number,.3,'v = 5'),line(q.number,.5,q.number+'(a) (ii)'),line(q.number,.7,'t = 2')]);
 const {blocks}=segmentScheme(scheme,8,asked,null);
 assert.deepEqual(blocks.map(b=>[b.start.page,b.start.y<.2]),asked.map(q=>[q.number,true]));
 // A scheme that numbers from 1 again for another section is left to the wording check.
 const twice=[...scheme,line(9,.1,'1(a) (i)'),line(9,.3,'oui')];
 assert.ok(segmentScheme(twice,9,asked,null).blocks.every(b=>!b));
});
test('the last question stops at the next section, an appendix or numbering that starts again',()=>{
 const scheme=[1,2,3].flatMap(n=>[line(n,.1,'Question '+n),line(n,.2,'Differentiate polynomial marbles circumcircle.')]);
 for(const heading of ['Section B Europe and the wider world 50 marks','APPENDIX 1','Question 1']){
  const {blocks}=segmentScheme([...scheme,line(4,.1,heading),line(4,.2,'Material from somewhere else.')],4,questions,null);
  assert.doesNotMatch(blocks[2].text,/somewhere else/,heading);
 }
});
test('a later section that numbers from 1 again is looked for after its own heading',()=>{
 const block=(page,section,heading)=>[line(page,.05,section),line(page,.1,heading),line(page,.3,'Differentiate polynomial marbles circumcircle.')];
 // A summary table comes first, then the answers for each section.
 const summary=[line(1,.1,'SECTION 1 100 marks'),line(1,.3,'SECTION 2 – 300 MARKS'),line(1,.4,'Question 1'),line(1,.5,'Question 2'),line(1,.6,'Question 3')];
 const scheme=[...summary,...[1,2,3].flatMap(n=>block(n+1,'SECTION 1','Question '+n)),...[1,2,3].flatMap(n=>block(n+4,'SECTION 2','QUESTION '+n))];
 assert.deepEqual(paperPart('Section 2 / Ordinary Level'),{word:'section',name:'2'});
 assert.deepEqual(segmentScheme(scheme,7,questions,paperPart('Section 2 / Ordinary Level')).blocks.map(b=>b?.start.page),[5,6,7]);
 assert.deepEqual(segmentScheme(scheme.filter(l=>l.text!=='SECTION 2 – 300 MARKS'&&l.text!=='SECTION 2'),7,questions,paperPart('Section 2')).blocks,[null,null,null]);
});
test('sections that each number from 1 are matched under their own headings',()=>{
 const asked=['A','A','B','B'].map((section,i)=>({number:i%2+1,section,text:'Question about the interview',max:null}));
 const block=(page,heading,answer)=>[line(page,.1,heading),line(page,.3,answer)];
 const scheme=[line(1,.05,'Section A (25 Marks)'),...block(1,'1. (a)','Vilnius'),...block(2,'2. (a)','Amber'),line(3,.05,'Section B (27 Marks)'),...block(3,'1. (a)','Piano'),...block(4,'2. (a)','Nine'),line(5,.1,'CD Script'),line(5,.3,'1. Spoken words')];
 const {blocks}=segmentScheme(scheme,5,asked,null);
 assert.deepEqual(blocks.map(b=>b?.start.page),[1,2,3,4]);
 assert.doesNotMatch(blocks[3].text,/Spoken/);
});
test('program line numbers, lone titles and essay mark splits are not used',()=>{
 const code=[line(4,.14,'Question 16'),line(4,.2,'Open the program.'),...['1 # setup','2','3','4'].map((text,i)=>({page:4,x:.1,y:.3+i*.05,text}))];
 assert.deepEqual(segmentPaper(code,4).questions.map(q=>q.number),[16]);
 const titles=[1,2,3].flatMap(n=>[line(n,.1,'Question '+n),line(n,.2,'Differentiate polynomial marbles')]);
 assert.deepEqual(segmentScheme(titles.map(l=>({...l,text:l.text.startsWith('Question')?l.text:'polynomial marbles'})),3,questions.map(q=>({...q,text:'Question '+q.number+'\npolynomial marbles'})),null).blocks,[null,null,null]);
 assert.match(schemeBlock('1. Max. CM = 60 Max. OE = 40'),/mark split/);
});
test('a scheme filed under the wrong year, level or subject is refused',()=>{
 const paper={subjectName:'Mathematics',year:2025,level:'higher',language:'english-version'};
 const cover=(...text)=>text.map((t,i)=>line(1,.1+i*.05,t));
 assert.equal(schemeMismatch(cover('Leaving Certificate 2025','Marking Scheme','Higher Level','Mathematics'),paper),null);
 assert.match(schemeMismatch(cover('Leaving Certificate 2026','Marking Scheme','Higher Level','Mathematics'),paper),/2026/);
 assert.match(schemeMismatch(cover('Leaving Certificate 2025','Marking Scheme','Ordinary Level','Mathematics'),paper),/Ordinary/);
 assert.match(schemeMismatch(cover('Leaving Certificate 2025','Marking Scheme','Higher Level','Home Economics'),paper),/does not mention/);
 // Bilingual and scanned covers cannot be judged by subject name.
 assert.equal(schemeMismatch(cover('Sceimeanna Marcala 2025','Matamaitic','Marking Scheme'),paper),null);
 assert.equal(schemeMismatch([],paper),null);
});
test('long schemes divide at parts and are never cut short',()=>{
 const block=(name,length)=>name+' '+'x'.repeat(length);
 const parts=schemeChunks([block('(a)',8000),block('(b)',8000)].join('\n'));
 assert.deepEqual(parts.map(p=>[p.parts,p.truncated]),[['(a)',false],['(b)',false]]);
 const nested=schemeChunks([block('(a)',100),'(b)',block('(i)',7000),block('(ii)',7000)].join('\n'));
 assert.ok(nested.every(p=>!p.truncated));
 assert.match(nested.map(p=>p.parts).join(),/\(b\)\(ii\)/);
 assert.equal(schemeBlock([block('(a)',100),block('(b)',100)].join('\n')),null);
 assert.match(schemeBlock('x'.repeat(13_000)),/too long/);
 assert.match(schemeBlock('  '),/could not be divided/);
 assert.ok(subjectBlock('english'));assert.equal(subjectBlock('maths'),null);
});
test('writing is assigned to the question it sits beside',()=>{
 const draft={updatedAt:1,data:{pageOrder:['pdf-1','pdf-2','pdf-3','pdf-4','blank-a'],boxes:[
  {id:'a',type:'text',page:'pdf-2',x:10,y:50,w:40,value:'first',auto:false},
  {id:'b',type:'text',page:'pdf-3',x:10,y:50,w:40,value:'second',auto:false},
  {id:'c',type:'text',page:'blank-a',x:10,y:5,w:40,value:'Q1 carried on',auto:false}],strokes:[]}};
 const {byQuestion}=assignAnswers(draft,questions);
 assert.deepEqual(byQuestion.map(set=>set.boxes.map(box=>box.value)),[['first','Q1 carried on'],['second'],[]]);
});

const unit=(key,extra='my answer',scheme='Award 10 marks for the method.')=>({key,label:'Question '+key,section:'A',max:10,question:'Q'+key,scheme,answers:{boxes:[],strokes:[],unassigned:0},extra,paperRegion:null,schemeRegion:null});
const reply={max:10,points:[{criterion:'Method',available:6,awarded:6,feedback:'Correct.'},{criterion:'Answer',available:4,awarded:0,feedback:'Missing.'}],summary:'Good method.',next:'State the answer.',mistakeType:'calculation',topic:'Algebra',cards:[{front:'What finishes the method?',back:'The answer with units.'}]};
const noImages=async()=>({list:[],order:[]});
const context={subject:'Mathematics',paper:'2025 Paper One',topics:['Algebra']};
/** Answers with each scripted value in turn, through the real decoder. */
function scripted(...script){
 const sent=[];
 const request=async(input,decode)=>{
  sent.push(input);
  const next=script.shift();
  if(typeof next==='string')return {status:next};
  const value=decode(next);
  return value===undefined?{status:'invalid-response'}:{status:'ready',value};
 };
 return {request,sent};
}
const signal=new AbortController().signal;

test('partial or inconsistent AI replies record no mark',()=>{
 for(const bad of [null,'text',{},{points:[]},{...reply,points:[reply.points[0]]},{...reply,points:[{...reply.points[0],awarded:7},reply.points[1]]}])
  assert.equal(decodeQuestionMark(bad,10,[]),undefined);
 assert.equal(decodeQuestionMark(reply,10,['algebra']).earned,6);
});
test('a bad reply is retried once, then that question alone fails',async()=>{
 const {request,sent}=scripted({nonsense:true},{nonsense:true},reply);
 const events=[];
 const run=await runMarking([unit('1'),unit('2')],context,request,noImages,signal,event=>events.push(event.kind+':'+event.unit.key));
 assert.equal(sent.length,3);assert.equal(run.stopped,null);
 assert.deepEqual(run.results.map(r=>[r.key,r.earned,r.max]),[['2',6,10]]);
 assert.ok(events.includes('failed:1'));
});
test('the hourly limit stops a run and keeps what was marked',async()=>{
 const {request,sent}=scripted(reply,'rate-limited');
 const run=await runMarking([unit('1'),unit('2'),unit('3')],context,request,noImages,signal,()=>{});
 assert.equal(run.stopped,'rate-limited');assert.equal(sent.length,2);assert.equal(run.results.length,1);
});
test('an unsplittable scheme or missing handwriting sends nothing',async()=>{
 const {request,sent}=scripted();
 assert.equal((await markQuestion(unit('1','a','x'.repeat(13_000)),context,request,noImages,signal)).status,'failed');
 assert.equal((await requestHelp(unit('1','a',''),context,request,signal)).status,'invalid-request');
 const inked={...unit('1'),answers:{boxes:[],strokes:[{id:'s',page:'pdf-1',color:'#000',width:2,points:[[1,1]]}],unassigned:0}};
 assert.equal((await markQuestion(inked,context,request,noImages,signal)).status,'failed');
 assert.equal(sent.length,0);
});
test('help sends the question and scheme, never an answer',async()=>{
 const {request,sent}=scripted({approach:['Use the rule.'],mistakes:[],techniques:[]});
 await requestHelp(unit('1','private working'),context,request,signal);
 assert.doesNotMatch(sent[0].text,/private working/);
});

const now=Date.UTC(2027,2,1,12);
const base=()=>({settings:{},subjects:[{id:'m',name:'Mathematics',taxonomyId:'maths'}],classTopics:[{id:'t',subjectId:'m',label:'Algebra',status:'done'}],examPrep:{year:2027,attempts:[],mistakes:[]}});
const result=(over={})=>({key:'1',label:'Question 1',section:'A',earned:3,max:10,points:[{criterion:'Method',available:10,awarded:3,feedback:'Show the substitution.'}],summary:'Partial.',next:'Retry.',mistakeType:'calculation',topic:'Algebra',cards:[{front:'Front?',back:'Back.'}],at:now,hash:'abc',notes:[],...over});
const record=(results,extra={})=>({kind:'record-paper-marks',subjectId:'m',year:2027,paper:{id:'lc/maths/p.pdf',label:'Maths 2025'},results:results.map(r=>({result:r,question:'Solve it'})),...extra});
const apply=(snapshot,command,at=now)=>{const next=applyExamPrepCommand(snapshot,command,at);assert.ok(next.snapshot,next.error);return next.snapshot;};

test('saving the same marks twice changes nothing and a same-day re-mark replaces',()=>{
 const first=apply(base(),record([result()]));
 assert.match(applyExamPrepCommand(first,record([result()]),now+5).error,/already saved/);
 const again=apply(first,record([result({earned:9,points:[{criterion:'Method',available:10,awarded:9,feedback:'Nearly.'}],at:now+1000,hash:'def'})]));
 assert.equal(again.examPrep.attempts.length,1);assert.equal(again.examPrep.attempts[0].score,.9);
 assert.equal(readPaperMarks(again,'lc/maths/p.pdf')['1'].earned,9);
 // New mistake rows keep the original shape.
 assert.equal('due' in first.examPrep.mistakes[0],false);
});
test('damaged saved records are left alone',()=>{
 for(const examPrep of [{attempts:'?',mistakes:[]},{attempts:[{broken:true}],mistakes:[]},{attempts:[],mistakes:[],markings:[]}]){
  const snapshot={...base(),examPrep};
  assert.ok(applyExamPrepCommand(snapshot,record([result()]),now).error);
  assert.deepEqual(snapshot.examPrep,examPrep);
 }
});
test('topic bank marks count once without taking a marked paper slot',()=>{
 const command=record([result({key:'abc123'})],{keepResults:false,paper:{id:'bank:abc123',label:'Maths Q1'}});
 const saved=apply(base(),command);
 assert.equal('markings' in saved.examPrep,false);
 assert.equal(saved.examPrep.attempts.length,1);assert.equal(saved.examPrep.mistakes.length,1);
 assert.match(applyExamPrepCommand(saved,command,now+5).error,/already saved/);
});
test('follow-ups space out when right and return tomorrow when wrong',()=>{
 let snapshot=apply(base(),record([result()]));
 const id=snapshot.examPrep.mistakes[0].id,day=86_400_000;
 assert.match(applyExamPrepCommand(snapshot,{kind:'follow-up',id,got:true},now).error,/not due/);
 snapshot=apply(snapshot,{kind:'follow-up',id,got:true},now+day);
 assert.equal(snapshot.examPrep.mistakes[0].due,'2027-03-05');
 snapshot=apply(snapshot,{kind:'follow-up',id,got:false},now+4*day);
 assert.equal(snapshot.examPrep.mistakes[0].due,'2027-03-06');
 assert.equal(readExamPrepHistory(snapshot,2027).mistakes[0].due,'2027-03-06');
});
test('suggested flashcards are added once',()=>{
 const command={kind:'suggested-cards',subjectId:'m',source:'paper:x#1',cards:result().cards};
 const saved=apply(base(),command);
 assert.match(applyExamPrepCommand(saved,command,now).error,/already/);
});
test('a ticked topic is not treated as shown, and suggestions say why',()=>{
 const ticked=studyToday(readStudySignals(base(),now,'lc'),'2027-03-01');
 assert.equal(ticked.find(s=>s.kind==='unproven').reasons[0],'You ticked this as done');
 const weak=apply(base(),record([result()]));
 const later=studyToday(readStudySignals(weak,now+2*86_400_000,'lc'),'2027-03-03');
 assert.equal(later[0].kind,'follow-up');
 assert.match(later[0].reasons.join(' '),/lost marks.*overdue/i);
});
test('whole paper estimate counts the best answers a candidate must give',()=>{
 const units=['1','2','3'].map(key=>({key,section:'A',max:10}));
 const results={'1':result({earned:2}),'2':result({key:'2',earned:8}),'3':result({key:'3',earned:5})};
 assert.deepEqual(overallResult(units,{A:2},results).paper,{earned:13,total:20});
 assert.equal(overallResult(units,{},results).paper,null);
});
test('marks-needed presets use stated weightings and stop at revised courses',()=>{
 for(const [subject,written,other] of [['german',55,[25,20]],['irish',60,[40]],['history',80,[20]],['dcg',60,[40]],['technology',50,[50]],['computer-science',70,[30]],['applied-maths',80,[20]],['politics-society',80,[20]],['classical-studies',80,[20]],['religious-education',80,[20]]]){
  const preset=assessmentPreset(subject,2027,'H');
  assert.equal(preset.written,written,subject);assert.deepEqual(preset.other.map(o=>o[1]),other,subject);
  assert.equal(written+other.reduce((a,b)=>a+b,0),100);
  assert.equal(assessmentPreset(subject,2031,'H'),null,subject);
 }
 assert.equal(assessmentPreset('music',2027,'H'),null);
});
test('an exam suggestion names its subject even with no class topics',()=>{
 const snapshot={...base(),classTopics:[],exams:[{sittings:[{subjectId:'m',date:'2027-03-20'}]}]};
 const found=studyToday(readStudySignals(snapshot,now,'lc'),'2027-03-01').find(s=>s.kind==='exam');
 assert.equal(found.title,'Try a past paper question in Mathematics');
});
