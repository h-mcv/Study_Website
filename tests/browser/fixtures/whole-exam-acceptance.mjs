import {lcBooklet} from '../../../preview/src/features/papers/lc-booklet.ts';
import {ownsEconomicsLayout} from '../../../preview/src/features/papers/economics-exam-template.ts';
import {generateOneShotExam,renderOneShotResponse} from '../../../preview/src/features/papers/one-shot-exam.ts';
import {saveOneShotDraft,readOneShotDraft} from '../../../preview/src/features/papers/one-shot-draft-store.ts';
import {composeInBrowser,readSemanticExam} from '../../../preview/src/features/papers/semantic-exam.ts';
import {browserLayoutIssues,readWholeExam} from '../../../preview/src/features/papers/whole-exam-layout.ts';
import {renderWholeExamPair} from '../../../preview/src/features/papers/whole-exam-pdf.ts';
import {saveAiPdfPair,listAiPapers} from '../../../preview/src/features/papers/generated-exam-store.ts';
import {readPaperCatalogue} from '../../../preview/src/features/papers/paper-catalogue.ts';
import {subjectExamTemplates,unavailableExamReason} from '../../../preview/src/features/papers/exam-generator.ts';

const signal=new AbortController().signal;
const encode=async blob=>{
 const bytes=new Uint8Array(await blob.arrayBuffer());let binary='';
 for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
 return btoa(binary);
};
export async function renderAndStore(exam,source,scope,pair){
 const decoded=readWholeExam(exam);
 if(!decoded.value)throw Error(decoded.issues.join('; '));
 const issues=browserLayoutIssues(decoded.value);
 if(issues.length)throw Error(issues.join('; '));
 const {paperPdf,schemePdf}=pair??await renderWholeExamPair(decoded.value,signal);
 const row=await saveAiPdfPair(scope,source,paperPdf,schemePdf,signal);
 const restored=(await listAiPapers(scope)).find(item=>item.id===row.id);
 if(!restored)throw Error('Both generated PDFs must survive a local database read.');
 if((await listAiPapers(scope+'-other')).length)throw Error('Generated PDF scope leaked.');
 return {id:row.id,metadata:{paper:row.paper,scheme:row.scheme,createdAt:row.createdAt},paper:await encode(restored.paperPdf),scheme:await encode(restored.schemePdf),paperPages:exam.paper.length,schemePages:exam.scheme.length};
}
export async function renderSemanticAndStore(raw,source,scope){
 const decoded=readSemanticExam(raw);if(!decoded.value)throw Error(decoded.issues.join('; '));
 return renderAndStore(composeInBrowser(decoded.value),source,scope);
}
async function archive(cycle='lc'){
 const response=await fetch('https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/manifest.json',{credentials:'omit'});
 if(!response.ok)throw Error('Official reference archive unavailable.');
 return readPaperCatalogue(await response.json(),cycle).documents;
}
const slug=value=>value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
/** Every written format the app offers, keyed for the local test tool: Higher
 * Level unless all levels are asked for. The first format of a subject keeps
 * the plain subject ID. */
export async function listFormats(allPapers,allLevels,cycle='lc'){
 const documents=await archive(cycle),out=[],prefix=cycle==='jc'?'jc-':'';
 for(const subjectId of [...new Set(documents.map(d=>d.subjectId))].sort()){
  const offered=subjectExamTemplates(documents,subjectId);
  const formats=allLevels?offered:offered.filter(d=>d.level==='higher'||d.level==='common');
  if(!formats.length){out.push({key:prefix+subjectId,subjectId,unavailable:unavailableExamReason(documents,subjectId)});continue;}
  for(const [i,d] of (allPapers||allLevels?formats:formats.slice(0,1)).entries()){
   const level=d.level==='higher'||d.level==='common'?'':'-'+d.level,part=slug(d.label.split('/')[0]);
   out.push({key:prefix+(i?subjectId+'-'+part+(part.includes(level.slice(1))?'':level):subjectId+level),subjectId,id:d.id,subject:d.subjectName,label:d.label,year:d.year});
  }
 }
 return out;
}
async function template(subjectId,id){
 const documents=await archive(id?.startsWith('jc/')?'jc':'lc');
 const formats=subjectExamTemplates(documents,subjectId);
 const source=id?formats.find(d=>d.id===id):formats.find(d=>d.level==='higher'||d.level==='common');
 if(!source)throw Error(unavailableExamReason(documents,subjectId));
 return {documents,source};
}
export async function runLive(subjectId,scope,id){
 const {documents,source}=await template(subjectId,id);
 const started=Date.now();
 const result=await generateOneShotExam({quality:true,compact:ownsEconomicsLayout(source)||!!lcBooklet(source),balanced:!ownsEconomicsLayout(source),paper:source,docs:documents,scope,signal,loadCurriculum:async id=>Uint8Array.from(await window.examLoadCurriculum(id)),call:body=>window.examProviderCall(body),progress:message=>window.examProgress(message)});
 const row=await saveAiPdfPair(scope,source,result.paperPdf,result.schemePdf,signal);
 const restored=(await listAiPapers(scope)).find(item=>item.id===row.id);
 if(!restored||!result.ended)throw Error('Missing local PDF pair or final completion marker.');
 await result.complete();
 const pair={id:row.id,metadata:{paper:row.paper,scheme:row.scheme,createdAt:row.createdAt},paper:await encode(restored.paperPdf),scheme:await encode(restored.schemePdf),paperPages:result.paperPages,schemePages:result.schemePages,warnings:result.warnings??[]};
 return {...pair,source:{subjectId:source.subjectId,year:source.year,label:source.label},elapsedMs:Date.now()-started};
}
/** Convert a reply saved by an earlier run. No provider request. */
export async function convertSaved(raw,subjectId,id){
 const {source}=await template(subjectId,id);
 const result=await renderOneShotResponse(raw,signal,{source,booklet:/<article\b[^>]*\bdata-lc-booklet\b/i.test(raw)});
 return {paper:await encode(result.paperPdf),scheme:await encode(result.schemePdf),paperPages:result.paperPages,schemePages:result.schemePages,warnings:result.warnings??[],ended:result.ended};
}

export async function seedOneShot(raw,source,scope){
 if(!await saveOneShotDraft(scope,source.id,raw))throw Error('Real IndexedDB draft persistence failed.');
}
export async function resumeOneShot(source,scope){
 if(!await readOneShotDraft(scope,source.id))throw Error('Raw response did not survive reload.');
 if(await readOneShotDraft(scope+'-other',source.id))throw Error('Raw response escaped account scope.');
 const result=await generateOneShotExam({paper:source,docs:[],scope,signal,loadCurriculum:async()=>{throw Error('Unexpected reference fetch on resume');},call:async()=>{throw Error('Unexpected AI submission on resume');},progress:()=>{}});
 const row=await saveAiPdfPair(scope,source,result.paperPdf,result.schemePdf,signal);
 const restored=(await listAiPapers(scope)).find(item=>item.id===row.id);
 if(!restored)throw Error('Saved one-shot PDFs not found.');
 await result.complete();
 if(await readOneShotDraft(scope,source.id))throw Error('Successfully published draft was not cleared.');
 return {paper:await encode(restored.paperPdf),scheme:await encode(restored.schemePdf),paperPages:result.paperPages,schemePages:result.schemePages};
}

export async function inspectRichMarkup(html){
 const {composeRichExamHtml}=await import('../../../preview/src/features/papers/rich-exam-html.ts');
 const {layoutFont}=await import('../../../preview/src/features/papers/whole-exam-layout.ts');
 const ctx=document.createElement('canvas').getContext('2d');
 const pages=composeRichExamHtml(html,(b,t)=>{ctx.font=layoutFont(b);return ctx.measureText(t).width;},false);
 const figures=pages.flatMap(p=>p.blocks.filter(b=>b.type==='figure'));
 return {pages:pages.length,figures:figures.map(b=>b.svg),rules:pages.flatMap(p=>p.blocks).filter(b=>b.type==='line').length,boxes:pages.flatMap(p=>p.blocks).filter(b=>b.type==='rect').length,allWithinPages:pages.every(p=>p.blocks.every(b=>b.type==='line'?b.x>=0&&b.y>=0&&b.x2<=p.width&&b.y2<=p.height:b.x>=0&&b.y>=0&&b.x+b.width<=p.width+.01&&b.y+b.height<=p.height+.01))};
}

export async function inspectPublicCompactSources(subjectId){
 const {loadWholeExamSources}=await import('../../../preview/src/features/papers/whole-exam-generator.ts');
 const {prepareCompactExamSources,compactSourceLimit}=await import('../../../preview/src/features/papers/compact-exam-sources.ts');
 const {ownsEconomicsLayout}=await import('../../../preview/src/features/papers/economics-exam-template.ts');
 const response=await fetch('https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/manifest.json',{credentials:'omit'});
 if(!response.ok)throw Error('Official reference archive unavailable.');
 const {documents}=readPaperCatalogue(await response.json(),'lc');
 const source=subjectExamTemplates(documents,subjectId).find(d=>d.level==='higher'&&/english/i.test(d.language));
 if(!source)throw Error('No matching English Higher Level written paper for '+subjectId);
 const {identity,sources}=await loadWholeExamSources({paper:source,docs:documents,signal,loadCurriculum:async()=>{throw Error('Public archived specification required for this source-only test.');},call:async()=>{throw Error('Source-only test must never submit a generation request.');},progress:()=>{}},2);
 const selection=await prepareCompactExamSources(sources,signal,()=>{});
 return {identity:JSON.parse(identity),template:ownsEconomicsLayout(source),compact:selection.compact,reason:selection.reason??null,compactSourceLimit,originalBase64Chars:sources.reduce((sum,s)=>sum+s.data.length,0),textChars:selection.compact?selection.sources.reduce((sum,s)=>sum+s.data.length,0):0,sources:selection.sources.map((s,i)=>({label:s.label,characters:s.data.length,pages:selection.compact?(s.data.match(/\[Source page \d+ of \d+\]/g)??[]).length:0,unreadablePages:selection.compact?(s.data.match(/\[No extractable text on this page;/g)??[]).length:0,exactOriginal:!selection.compact&&s.data===sources[i].data&&s.data.startsWith('JVBERi0')}))};
}

/** Cases found in code review: graphs, point labels, headings and inline tags. */
export async function testRichRegressions(source){
 const {composeRichExamHtml}=await import('../../../preview/src/features/papers/rich-exam-html.ts');
 const compose=(html,scheme=false,from)=>composeRichExamHtml(html,(b,t)=>t.length*b.size*.5,scheme,from).flatMap(p=>p.blocks);
 const graph={xLabel:'x',yLabel:'y',bounds:[0,10,0,10],series:[{id:'f',label:'f',points:[[0,0],[10,10]]}]};
 const pre=data=>'<pre class="exam-graph">'+JSON.stringify(data)+'</pre>';
 const figures=prompt=>compose('<p>'+prompt+'</p>'+pre(graph)).filter(b=>b.type==='figure').length;
 const failures=[];
 const check=(ok,name)=>{if(!ok)failures.push(name);};
 for(const prompt of ['The graph of f is shown. Sketch the graph of f′.','The diagram shows f. Sketch the graph of f′.','Sketch the graph of the derivative of the function shown.','Using the graph below, sketch the graph of g.','On the diagram, draw a graph of the tangent.','Draw a graph of the tangent on the diagram provided.','Draw a graph of the tangent on the above diagram.'])
  check(figures(prompt)===1,'stimulus graph kept: '+prompt);
 for(const prompt of ['Sketch the graph of y = 2x.','With the aid of a labelled diagram, explain the effect.','Draw a diagram showing the area below the curve.','Draw a labelled diagram. Using the diagram, explain the change.','Draw a diagram to show the effect. Label the equilibrium on the diagram.'])
  check(figures(prompt)===0,'answer graph withheld: '+prompt);
 const svg=compose('<p>Find the slope at A.</p>'+pre({...graph,markers:[{label:'A(2,5)',series:'f',x:2},{label:'(4, 4)',series:'f',x:4},{label:'€1,200',series:'f',x:6},{label:'TP: 8, 8',series:'f',x:8}]})).find(b=>b.type==='figure').svg;
 check(/>A</.test(svg)&&/>€1,200</.test(svg)&&/>TP</.test(svg),'named points kept');
 check(!/>[^<]*(?:2,5|4, 4|8, 8)[^<]*</.test(svg),'solved coordinates removed');
 let message='';
 try{compose('<p>Sketch the graph of y = x.</p>'+pre(graph)+'<p>Study this.</p><pre class="exam-graph">nope</pre>');}catch(e){message=e.message;}
 check(/graph 2:/.test(message),'graph number in error: '+message);
 const words=compose('<p><strong class="x">Alpha</strong> then plain</p><p><strong>Beta</p><p>Gamma</p>').filter(b=>b.type==='text');
 check(words.find(b=>b.text.startsWith('Gamma'))&&!words.find(b=>b.text.startsWith('Gamma')).bold,'tags with attributes stay balanced');
 const next=compose('<p><strong class="x">Alpha</strong></p><p>Gamma</p>').find(b=>b.type==='text'&&b.text==='Gamma');
 check(next&&!next.bold,'closing tag of an attributed element survives');
 const plan=lcBooklet(source),count=plan.groups.reduce((n,g)=>n+g[1],0);
 const article='<article data-lc-booklet="1">'+Array.from({length:count},(_,i)=>'<h3>Question '+(i+1)+'</h3><h4>Question '+(i+1)+' (a)</h4><p>Text</p>').join('')+'</article>';
 try{compose(article,false,source);}catch(e){check(false,'part subheadings accepted: '+e.message);}
 if(failures.length)throw Error('Rich exam regressions:\n'+failures.join('\n'));
 return true;
}

export async function testBooklet(source){
 const plan=lcBooklet(source);
 if(!plan)throw Error('Missing local plan');
 const count=plan.groups.reduce((n,g)=>n+g[1],0);
 const article='<article>'+Array.from({length:count},(_,i)=>'<h3>Question '+(i+1)+'</h3><h4>Question '+(i+1)+'A</h4><p><em>Sample text <span class="marks">[8 marks: 3 + 3 + 2 marks]</span></p>').join('')+'</article>';
 const raw='=== QUESTION PAPER ===\n'+article+'\n=== MARKING SCHEME ===\n'+article+'\n=== END ===';
 const scope='synthetic-booklet';
 const run=async value=>{
  await saveOneShotDraft(scope,source.id,value,undefined,true);
  return resumeOneShot(source,scope);
 };
 for(const invalid of [raw.replace('<h3>Question 1</h3>',''),raw.replace('=== END ===',''),raw.replace('<h3>Question 1</h3>','<div class="answer-lines"><h3>Question 1</h3></div>')]){
  let rejected=false;
  try{await run(invalid);}catch(e){rejected=/requires Questions|completion marker|could not be printed/.test(e.message);}
  if(!rejected)throw Error('Invalid booklet passed or failed unexpectedly');
 }
 const result=await run(raw);
 return result.paperPages>1&&result.schemePages>1;
}
