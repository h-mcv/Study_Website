import test from 'node:test';
import assert from 'node:assert/strict';
import {degrees,PDFDocument} from 'pdf-lib';
import {catalogue,loadSubject,validPath,validRegion,findSubject,filterQuestions,topicCounts,matchTopic,matchTopics,matchingParts,partTopics,questionTopics,itemFor,materialNote,questionLabel,fullPaperUrl,readIds} from '../preview/src/features/papers/topic-data.ts';
import {compose,placeFields,forgetSources,sourceBytes} from '../preview/src/features/papers/bank-pdf.ts';
import {estimatePages,layout} from '../preview/src/features/papers/bank-layout.ts';
import {answerFile,worksheet} from '../preview/src/features/papers/worksheet.ts';
import {candidates,nextPart} from '../preview/src/features/papers/part-choice.ts';
import {attachFields,fieldsForFile} from '../preview/src/features/papers/source-fields.ts';
import {scanPaperAnswerFields} from '../preview/src/features/papers/paper-field-detection.ts';
import lists from '../scripts/exam-crops/topic-lists.json' with {type:'json'};

const signal=new AbortController().signal;
const subjects=await Promise.all(catalogue.map(loadSubject));

test('every question in the bank points inside an archive paper and its scheme',()=>{
 const ids=new Set();
 for(const [index,data] of subjects.entries()){
  assert.equal(data.questions.length,catalogue[index].count,data.file);
  for(const q of data.questions){
   assert.ok(validPath(q.paper)&&validPath(q.scheme),q.id);
   assert.ok(q.r.length&&q.s.length&&[...q.r,...q.s].every(validRegion),q.id);
   assert.ok(q.parts.length,q.id);
   for(const part of q.parts){
    assert.match(part.id,/^[a-f0-9]{24}$/);
    assert.ok(part.r.length&&[...part.r,...part.s].every(validRegion),part.id);
   }
   // A question with one part may share that part's ID.
   for(const id of new Set([q.id,...q.parts.map(p=>p.id)])){assert.ok(!ids.has(id),id);ids.add(id);}
  }
 }
});

test('topics come only from the published list for the subject and level',()=>{
 for(const data of subjects){
  const published=lists[data.cycle+'/'+data.subject];
  assert.ok(published,data.file);
  for(const q of data.questions){
   assert.ok(data.levels[q.level]?.length,q.id);
   for(const part of q.parts){
    assert.ok(part.t.every(i=>Number.isInteger(i)&&i>=0&&i<data.topics.length),part.id);
    for(const name of partTopics(data,part))assert.ok(data.levels[q.level].includes(name),data.file+' '+q.level+' '+name);
   }
  }
  for(const names of Object.values(data.levels))for(const name of names)assert.ok(Object.values(published).flat().includes(name),data.file+' '+name);
 }
});

const physics=subjects.find(data=>data.file==='lc-physics');
test('a subject is found from archive IDs, account IDs and links',()=>{
 assert.equal(findSubject('lc','maths').file,'lc-mathematics');
 assert.equal(findSubject('lc','physics-chemistry').file,'lc-physics-and-chemistry');
 assert.equal(findSubject('lc','agricultural-science').file,'lc-agricultural-science');
 assert.equal(findSubject('jc','irish-t1').file,'jc-irish');
 assert.equal(findSubject('jc','physics'),undefined);
});

test('topic counts, filters and search work on whole questions',()=>{
 const counts=topicCounts(physics,'higher',physics.questions);
 assert.deepEqual(counts.map(c=>c.name),physics.levels.higher);
 const {name,count}=counts.find(c=>c.count);
 const found=filterQuestions(physics,{level:'higher',topic:name});
 assert.equal(found.length,count);
 assert.ok(found.every(q=>q.level==='higher'&&matchingParts(physics,q,name).length&&questionTopics(physics,q).includes(name)));
 const boyle=filterQuestions(physics,{level:'higher',query:'  BOYLE   gas '});
 assert.ok(boyle.length&&boyle.length<found.length+physics.questions.length);
 assert.equal(filterQuestions(physics,{level:'higher',query:'zzzz'}).length,0);
 assert.ok(filterQuestions(physics,{level:'higher',year:'2025'}).every(q=>q.year===2025));
 assert.equal(filterQuestions(physics,{level:'higher',course:'new'}).length,0);
});

test('a chapter or link name finds its listed topic, and one shared word is not enough',()=>{
 const names=['Current & Charge','Electric Circuits','Light Refraction','Sound'];
 assert.equal(matchTopic(names,'Refraction of light'),'Light Refraction');
 assert.equal(matchTopic(names,'sound'),'Sound');
 assert.equal(matchTopic(names,'Electric circuit'),'Electric Circuits');
 assert.equal(matchTopic(names,'The charge of the light brigade and other poems'),undefined);
 assert.equal(matchTopic(names,''),undefined);
 // A broad name is not narrowed to one of the topics under it.
 const algebra=['Algebra - Cubics','Algebra - Indices','Calculus'];
 assert.equal(matchTopic(algebra,'Algebra'),undefined);
 assert.deepEqual(matchTopics(algebra,'Algebra'),algebra.slice(0,2));
 assert.equal(matchTopic(algebra,'cubics'),'Algebra - Cubics');
});

test('labels name the year, paper and question, and missing material is stated',()=>{
 const q=physics.questions[0];
 assert.equal(questionLabel(q),q.year+' · Question 1');
 assert.equal(questionLabel({...q,paper:'lc/maths/2025/paper-paper-two-higher-level-ev.pdf'}),q.year+' · Paper 2 · Question 1');
 const item=itemFor(physics,q,q.parts[1]);
 assert.equal(item.id,q.parts[1].id);assert.match(item.label,/Question 1 \(i\)\(b\)$/);assert.equal(item.r,q.parts[1].r);
 assert.equal(itemFor(physics,q).r,q.r);
 assert.equal(fullPaperUrl(q.paper,q.r),'https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/'+q.paper+'#page='+q.r[0][0]);
 assert.match(materialNote({material:'map'}),/map/);
 assert.equal(materialNote(q),'');
 // Anything printed outside the paper keeps its parts out of study mode.
 for(const data of subjects)for(const row of data.questions)if(row.material)assert.ok(row.parts.every(p=>p.needs),row.id);
 const spanish=subjects.find(data=>data.file==='lc-spanish');
 assert.ok(spanish.questions.some(row=>row.material==='sheet'));
});

async function paper(pages=60,rotate=0){
 const pdf=await PDFDocument.create();
 for(let i=0;i<pages;i++){
  const page=pdf.addPage([595,842]);page.drawText('Page '+(i+1),{x:40,y:800});
  if(rotate)page.setRotation(degrees(rotate));
 }
 return pdf.save();
}
const serve=(t,bytes,seen=[])=>{forgetSources();t.mock.method(globalThis,'fetch',async url=>{seen.push(String(url));return new Response(bytes);});return seen;};

test('questions are cut from the pinned papers, one download per paper',async t=>{
 const seen=serve(t,await paper());
 const made=await compose([{path:'lc/physics/2025/a.pdf',regions:[[2,0,10,100,60],[3,0,10,100,30]]},{path:'lc/physics/2025/a.pdf',regions:[[4,0,0,100,100]]}],signal);
 assert.equal(seen.length,1);
 assert.match(seen[0],/^https:\/\/cdn\.jsdelivr\.net\/gh\/h-mcv\/sec-exam-papers-public@c9ed61432a5d7e3eb8fe5766929b6cdce3e64f64\/lc\/physics\/2025\/a\.pdf$/);
 assert.equal(made.placed.length,3);
 // Short pages end at their content; a full source page is scaled to fit.
 assert.equal(made.document.getPageCount(),2);
 assert.ok(made.pageHeights[0]<842);
 for(const at of made.placed)assert.ok(at.top>=0&&at.top+at.height<=made.pageHeights[at.page-1]&&at.left>=0&&at.left+at.width<=595.01);
});

test('a sideways page is cut as it is displayed',async t=>{
 serve(t,await paper(1,90));
 const {placed}=await compose([{path:'lc/physics/2025/side.pdf',regions:[[1,0,0,100,50]]}],signal);
 // Displayed the page is 842 wide and 595 high, so half of it is 842 by 297.5.
 assert.ok(Math.abs(placed[0].width/placed[0].height-842/297.5)<.01);
});

test('unknown paths, bad regions and pages outside the paper are refused',async t=>{
 serve(t,await paper(2));
 await assert.rejects(sourceBytes('../secret.pdf',signal),/Unknown paper/);
 await assert.rejects(sourceBytes('https://example.test/a.pdf',signal),/Unknown paper/);
 await assert.rejects(compose([{path:'lc/physics/2025/a.pdf',regions:[[1,0,50,100,20]]}],signal),/could not be read/);
 await assert.rejects(compose([{path:'lc/physics/2025/a.pdf',regions:[[9,0,0,100,20]]}],signal),/outside its paper/);
});

test('a paper the CDN refuses comes from the same revision on GitHub',async t=>{
 forgetSources();
 const hosts=[],bytes=await paper(1);
 t.mock.method(globalThis,'fetch',async url=>{
  hosts.push(new URL(url).hostname);
  if(url.includes('jsdelivr'))return new Response(null,{status:403});
  assert.match(url,/\/c9ed61432a5d7e3eb8fe5766929b6cdce3e64f64\/lc\/physics\/2025\/a\.pdf$/);
  return new Response(bytes);
 });
 await sourceBytes('lc/physics/2025/a.pdf',signal);
 assert.deepEqual(hosts,['cdn.jsdelivr.net','raw.githubusercontent.com']);
});

test('printed answer spaces move with the cut, and a neighbour keeps its own',()=>{
 const placed=[{block:0,path:'p',region:[2,0,50,100,100],page:1,left:0,top:100,width:595,height:421}];
 const fields=[{type:'text',page:'pdf-2',x:10,y:60,w:80,h:10,lh:20},{type:'text',page:'pdf-2',x:10,y:30,w:80,h:10},{type:'text',page:'pdf-2',x:10,y:46,w:80,h:8}];
 const [moved,...rest]=placeFields(placed,[842],()=>fields);
 assert.equal(rest.length,0);
 assert.equal(moved.page,'pdf-1');
 assert.ok(Math.abs(moved.x-10)<1e-6&&Math.abs(moved.w-80)<1e-6);
 assert.ok(Math.abs(moved.y-100*(100+84.2)/842)<1e-6&&Math.abs(moved.h-10)<1e-6);
 assert.equal(moved.lh,20);
});

test('a strip narrowed from the left keeps the scale and edge of the strips around it',()=>{
 const [full,narrow,picture]=layout([{sizes:[{width:595,height:100},{width:357,height:100,span:.6},{width:200,height:100}]}]).items;
 assert.equal(narrow.scale,full.scale);
 assert.equal(narrow.left,full.left);
 assert.ok(picture.left>full.left,'a picture on its own stays centred');
});

test('page estimates and layout break between cuts, never inside one',()=>{
 assert.equal(estimatePages([]),0);
 const half={regions:[[1,0,0,100,45]]};
 assert.equal(estimatePages([half]),1);
 assert.equal(estimatePages([half,half,half]),2);
 const plan=layout([{sizes:[{width:595,height:700}]},{sizes:[{width:595,height:700}],answer:90}]);
 assert.deepEqual(plan.items.map(i=>i.page),[0,1]);
 assert.ok(plan.items.every(i=>i.top+i.height<=842-30+.01));
 // A writing box shrinks into what is left rather than taking its own page.
 const tight=layout([{sizes:[{width:595,height:780}],answer:260}]),small=layout([{sizes:[{width:595,height:780}],answer:90}]);
 assert.equal(tight.answers[0].page,1);
 assert.equal(small.heights.length,1);
 assert.ok(small.answers[0].height<90&&small.answers[0].top+small.answers[0].height<=812.01);
});

const item=(q,extra={})=>({...itemFor(physics,q),...extra});
test('a worksheet has the questions once each, with schemes in a separate file',async t=>{
 serve(t,await paper());
 const rows=physics.questions.slice(0,3).map(q=>item(q));
 let last;
 const made=await worksheet(rows,signal,(n,total)=>{last=[n,total];});
 assert.ok(last[0]===last[1]);
 const count=async file=>(await PDFDocument.load(await file.arrayBuffer())).getPageCount();
 assert.ok(await count(made.print)>=1&&await count(made.schemes)>=1);
 assert.equal(made.volumes.length,1);
 assert.equal(await count(made.volumes[0]),await count(made.print));
 // No printed answer spaces in these synthetic pages: one writing box each.
 assert.equal(fieldsForFile(made.volumes[0]).length,3);
 const again=await worksheet(rows,signal);
 assert.equal(again.id,made.id);
 assert.notEqual((await worksheet(rows.slice(1),signal)).id,made.id);
});

test('one question opens with somewhere to write and its own saved-answer identity',async t=>{
 serve(t,await paper());
 const q=physics.questions[0],whole=await answerFile(item(q),signal),part=await answerFile(itemFor(physics,q,q.parts[0]),signal);
 assert.match(whole.id,/^[a-f0-9]{64}$/);assert.notEqual(whole.id,part.id);
 assert.equal(fieldsForFile(whole.file).length,1);
});

test('fields attached to a generated file are used without reading it again',async()=>{
 const field={type:'text',x:10,y:15,w:45,h:35,page:'pdf-2'};
 const file=attachFields(new File([],'question.pdf'),[field]);
 assert.equal(fieldsForFile(new File([],'question.pdf')),undefined);
 const result=await scanPaperAnswerFields({kind:'paper',generated:true},[1,2],signal,undefined,file);
 assert.deepEqual(result.fields,[field]);assert.deepEqual(result.scanned,[1,2]);
});

test('a failed paper stops the worksheet; nothing partial is produced',async t=>{
 forgetSources();
 const bytes=await paper();
 const rows=physics.questions.map(q=>item(q));
 const broken=rows.at(-1).paper;
 t.mock.method(globalThis,'fetch',async url=>url.includes(broken)?new Response(null,{status:404}):new Response(bytes));
 await assert.rejects(worksheet(rows,signal),/Cannot load/);
});

test('study mode asks unseen parts first, then the weakest',()=>{
 const part=(id,extra={})=>({id,label:'(a)',r:[],s:[],t:[0],x:'',...extra});
 const data={topics:['Algebra'],questions:[
  {id:'q1',year:2025,level:'higher',parts:[part('a'),part('b'),part('c',{needs:1}),part('d',{audio:1})]},
  {id:'q2',year:2024,level:'higher',parts:[part('e')]},
  {id:'q3',year:2025,level:'ordinary',parts:[part('f')]}]};
 const list=candidates(data,'higher','Algebra');
 assert.deepEqual(list.map(c=>c.part.id),['a','b','e']);
 const none=()=>undefined;
 assert.equal(nextPart(list,[],none).part.id,'a');
 // A different question before a second part of the same one.
 assert.equal(nextPart(list,['a'],none,'a').part.id,'e');
 assert.equal(nextPart(list,['a','e'],none,'e').part.id,'b');
 const marks={a:.9,b:.2,e:.6};
 assert.equal(nextPart(list,['a','b','e'],id=>marks[id]).part.id,'b');
 assert.equal(nextPart(list,['a','b','e'],id=>marks[id],'b').part.id,'e');
 assert.equal(nextPart(list.slice(0,1),['a'],none,'a').part.id,'a');
 assert.equal(nextPart([],[],none),undefined);
});

test('saved ID lists drop anything unexpected',()=>{
 const store=new Map([['bad','{'],['mixed',JSON.stringify(['a'.repeat(24),'<x>',3])]]);
 globalThis.localStorage={getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)};
 try{
  assert.deepEqual(readIds('missing'),[]);assert.deepEqual(readIds('bad'),[]);
  assert.deepEqual(readIds('mixed'),['a'.repeat(24)]);
 }finally{delete globalThis.localStorage;}
});
