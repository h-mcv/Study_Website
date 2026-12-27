/** Real browser font, PDF encoding/decoding and IndexedDB smoke.
 * --live uses the actual Gemini endpoint and real archive via a marked,
 * confirmed staging fixture. It fails when the fixture is unavailable. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';
import {build} from 'vite';
import {createClient} from '@supabase/supabase-js';
import {createAiPaperCloud} from '../../preview/src/features/papers/generated-exam-cloud.ts';

const live=process.argv.includes('--live');
const publicSources=process.argv.includes('--public-sources');
const compactPublic=process.argv.includes('--compact-public');
const output=process.env.STUDY_EXAM_ARTIFACTS??'artifacts/exam-acceptance';
const origin='https://exam-acceptance.example.test';
const [bundle]=await build({configFile:false,logLevel:'error',build:{write:false,lib:{entry:fileURLToPath(new URL('./fixtures/whole-exam-acceptance.mjs',import.meta.url)),formats:['es']},rolldownOptions:{output:{inlineDynamicImports:true}}}});
const entry=bundle.output.find(asset=>asset.type==='chunk');assert.ok(entry);
const browser=await chromium.launch({executablePath:process.env.STUDY_CHROME_BIN});
let client;
const signal=new AbortController().signal;
try{
 await mkdir(output,{recursive:true});
 const page=await browser.newPage({serviceWorkers:'block'});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.route('**/*',async route=>{
  const url=route.request().url();
  if(url===origin+'/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><title>Exam acceptance</title>'});
  if(url===origin+'/fixture.js')return route.fulfill({contentType:'application/javascript',body:entry.code});
  if((live||compactPublic||publicSources)&&(url.startsWith('https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/')||url.startsWith('https://raw.githubusercontent.com/h-mcv/sec-exam-papers-public/main/')))return route.continue();
  if((live||compactPublic||publicSources)&&url.startsWith('https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/'))return route.continue();
  return route.abort();
 });
 await page.goto(origin);
 if(compactPublic||publicSources){
  const report=await page.evaluate(async()=>{const m=await import('/fixture.js');return m.inspectPublicCompactSources('economics');});
  assert.equal(report.identity.referenceYears.length,2);
  assert.equal(report.template,true,'The real archive language metadata must select the Economics template');
  assert.deepEqual(report.sources.map(s=>s.label),['Primary question paper','Primary marking scheme','Second question paper','Second marking scheme','Official course specification']);
  if(report.compact){
   assert.ok(report.textChars>0&&report.textChars<=report.compactSourceLimit);
   assert.ok(report.textChars<report.originalBase64Chars/3);
   assert.ok(report.sources.every(s=>s.pages>0&&s.characters>=150));
  }else{
   assert.match(report.reason,/compact|readable/i);
   assert.ok(report.sources.every(s=>s.exactOriginal),'No source may be dropped or truncated when compact input exceeds its budget');
  }
  await writeFile(join(output,'compact-public-source-report.json'),JSON.stringify(report,null,2));
  console.log('PUBLIC EXAM SOURCES acceptance: '+JSON.stringify(report));
 }
 if(!publicSources){
 let pair,requests=0;
 if(live){
  const url='https://qsvttqhjbrxoqynwvqwt.supabase.co';
  const key=process.env.STUDY_STAGING_PUBLIC_KEY,email=process.env.STUDY_STAGING_FIXTURE_EMAIL,password=process.env.STUDY_STAGING_FIXTURE_PASSWORD;
  assert.ok(key&&email&&password,'Live acceptance requires configured disposable staging credentials.');
  client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const signed=await client.auth.signInWithPassword({email,password});
  assert.ok(!signed.error&&signed.data.user?.email_confirmed_at&&signed.data.user.app_metadata.stage_one_fixture===true,'Only a confirmed admin-marked staging fixture is permitted.');
  const owner=signed.data.user.id;
  const cloud=createAiPaperCloud(client,{getSnapshot:()=>({status:'account',accountId:owner})},owner);
  await page.exposeFunction('examProviderCall',body=>cloud.generateWhole(body,signal,()=>{requests++;},m=>console.log(m)));
  await page.exposeFunction('examLoadCurriculum',async id=>Array.from(await cloud.loadCurriculum(id,signal)));
  await page.exposeFunction('examProgress',m=>console.log(m));
  pair=await page.evaluate(async ({subject,scope})=>{
   const module=await import('/fixture.js');return module.runLive(subject,scope);
  },{subject:process.env.STUDY_EXAM_SUBJECT??'economics',scope:'acceptance:'+owner});
  const restored={id:pair.id,scope:'acceptance:'+owner,...pair.metadata,paperPdf:new Blob([Buffer.from(pair.paper,'base64')],{type:'application/pdf'}),schemePdf:new Blob([Buffer.from(pair.scheme,'base64')],{type:'application/pdf'})};
  await cloud.save(restored,signal);
  const receipt=await client.from('generated_exam_papers').select('paper_base64,scheme_base64').eq('user_id',owner).eq('paper_id',pair.id).single();
  assert.equal(receipt.error,null,'Account save must be confirmed');
  assert.equal(receipt.data.paper_base64,pair.paper);
  assert.equal(receipt.data.scheme_base64,pair.scheme);
 }else{
  pair=await page.evaluate(async()=>{
   const module=await import('/fixture.js');
   const part=(id,prompt,answer,marks,extra={})=>({id,prompt,answer,marks,criteria:[{marks,description:'Correct reasoning',bands:[{marks,description:'Complete'},{marks:0,description:'No valid response'}]}],notes:'',space:4,...extra});
   const exam={minutes:120,total:20,title:'Synthetic examination fixture',instructions:'Complete the required questions.',markingInstructions:'Mark each chosen part once.',style:{font:'sans',size:12,margin:45,answerStyle:'lines',sectionBreak:true,questionBreak:true,paperMarks:'parts',instructionsPage:true},sections:[{heading:'Section A',instructions:'Use the supplied data.',choose:1,questions:[{id:'Q1',heading:'Question 1',stimulus:'Mathematics: x² + √2; Gaeilge: áéíóú',figure:{kind:'table',rows:[['Period','Demand'],['1','10'],['2','20']]},parts:[part('(a)','Calculate the value of x. Solve: 2x + 4 = 12','Worked answer: x = 4.',10),part('(b)','Describe the direction of the curve.','The curve slopes upward.',10,{choice:'optional',figure:{kind:'graph',xLabel:'Quantity',yLabel:'Price',xTicks:[{at:0,label:'0'},{at:100,label:'10'}],yTicks:[{at:0,label:'0'},{at:100,label:'20'}],series:[{label:'Supply',points:[{x:10,y:15},{x:90,y:85}]}]}}),part('(c)','Give an alternative interpretation.','Alternative worked response.',10,{choice:'optional'})]}]}]};
   const source={id:'lc/maths/2026/paper.pdf',cycle:'lc',subjectId:'maths',subjectName:'Mathematics',year:2026,label:'Higher Level Paper 1',language:'English',kind:'paper',level:'higher',bytes:100};
   return module.renderSemanticAndStore(exam,source,'synthetic-exam-acceptance');
  });
 }
 if(!live){
  const source={id:'lc/economics/2024/paper.pdf',cycle:'lc',subjectId:'economics',subjectName:'Economics',year:2024,label:'Higher Level',language:'English',kind:'paper',level:'higher',bytes:100};
  const booklet={...source,subjectId:'maths',subjectName:'Mathematics',id:'lc/maths/2026/test.pdf',label:'Paper One',year:2026,language:'english-version'};
  assert.ok(await page.evaluate(async s=>(await import('/fixture.js')).testRichRegressions(s),booklet));
  assert.ok(await page.evaluate(async s=>(await import('/fixture.js')).testBooklet(s),{...source,subjectId:'maths',subjectName:'Mathematics',id:'lc/maths/2026/test.pdf',label:'Paper One',year:2026,language:'english-version'}));
  const scope='one-shot-browser-recovery',raw='=== QUESTION PAPER ===\n# Economics practice paper\n## Question 1\nExplain scarcity. [10 marks]\n[ANSWER LINES: 6]\n[PAGE BREAK]\n## Question 2\nInterpret this table.\n| Period | Demand |\n| --- | --- |\n| 1 | 10 |\n| 2 | 20 |\n=== MARKING SCHEME ===\n# Marking scheme\nScarcity is the limited availability of resources relative to wants.\n=== END ===';
  await page.evaluate(async ({raw,source,scope})=>{const m=await import('/fixture.js');await m.seedOneShot(raw,source,scope);},{raw,source,scope});
  await page.reload();
  const recovered=await page.evaluate(async ({source,scope})=>{const m=await import('/fixture.js');return m.resumeOneShot(source,scope);},{source,scope});
  for(const kind of ['paper','scheme']){
   const file=join(output,'one-shot-'+kind+'.pdf');await writeFile(file,Buffer.from(recovered[kind],'base64'));
   const info=execFileSync('pdfinfo',[file],{encoding:'utf8'});assert.equal(Number(/^Pages:\s+(\d+)/m.exec(info)?.[1]),recovered[kind+'Pages']);
   const text=execFileSync('pdftotext',['-layout',file,'-'],{encoding:'utf8'});assert.match(text,/Experimental AI draft/);
   assert.match(text,kind==='paper'?/Explain scarcity/:/limited availability of resources/);
   if(kind==='paper')assert.doesNotMatch(text,/limited availability of resources/);
   execFileSync('pdftoppm',['-r','96','-png',file,join(output,'one-shot-'+kind)],{stdio:'pipe'});
  }
  const richPaper='<article><section class="cover"><h1>Leaving Certificate Practice Examination</h1><h2 class="center">Economics — Higher Level</h2><p class="center">150 minutes · 325 marks</p><p>Answer the required questions.</p></section><h2 class="section-heading">Section A (100 marks)</h2><h3>Question 1</h3><p class="question">(a) Explain the effect of this market change. <span class="marks">[6 marks]</span></p><div class="stimulus"><p>A hypothetical bicycle market has the following data.</p></div><table><thead><tr><th>Quantity</th><th>Price</th></tr></thead><tbody><tr><td>10</td><td>20</td></tr><tr><td>20</td><td>15</td></tr></tbody></table><figure><svg viewBox="0 0 480 280" xmlns="http://www.w3.org/2000/svg"><script>globalThis.examInjected=true</script><foreignObject x="0" y="0" width="100" height="100"><iframe src="https://invalid.example/"></iframe></foreignObject><image href="https://invalid.example/"/></svg></figure><figure><svg viewBox="0 0 480 280"><path d="M50 20 V235 H440" fill="none" stroke="black" stroke-width="2"/><path d="M70 45 Q240 65 405 215" fill="none" stroke="#17417a" stroke-width="3"/><path d="M70 215 L405 45" fill="none" stroke="black" stroke-width="3"/><text x="12" y="20" font-size="15">Price</text><text x="365" y="263" font-size="15">Quantity</text><text x="407" y="220" font-size="15">D</text><text x="409" y="43" font-size="15">S</text></svg><figcaption>Figure 1 — hypothetical market</figcaption></figure><div class="answer-lines" data-lines="6"></div><div class="graph-grid" data-mm="30"></div></article>';
  const richScheme='<article><section class="cover"><h1>Practice Marking Scheme</h1><h2 class="center">Economics — Higher Level</h2><p class="center">325 marks</p></section><h2 class="section-heading">Section A</h2><table class="marking-table"><thead><tr><th>Q</th><th>Part</th><th>Possible responses and marking criteria</th><th>Marks</th></tr></thead><tbody>'+Array.from({length:36},(_,i)=>'<tr><td>'+String(i+1)+'</td><td>(a)</td><td><p><strong>Correct explanation.</strong> Award appropriate credit for accurate reasoning and the impact on the equilibrium price.</p><p>Accept alternative valid reasoning.</p></td><td>6</td></tr>').join('')+'</tbody></table><h2>Curriculum alignment (StudyLC)</h2><p>Market economy: interpretation of supply and demand.</p></article>';
  const markup=await page.evaluate(async html=>{const m=await import('/fixture.js');return m.inspectRichMarkup(html);},richPaper);
  assert.ok(markup.pages>=2&&markup.rules>=6&&markup.boxes>=5&&markup.allWithinPages);
  assert.equal(markup.figures.length,1);
  assert.ok(markup.figures.every(s=>!/<(?:script|foreignObject|iframe|image)\b|https:\/\/invalid\.example/i.test(s)));
  const richRaw='=== QUESTION PAPER ===\n'+richPaper+'\n=== MARKING SCHEME ===\n'+richScheme+'\n=== END ===',richScope='rich-html-browser-recovery';
  await page.evaluate(async ({raw,source,scope})=>{const m=await import('/fixture.js');await m.seedOneShot(raw,source,scope);},{raw:richRaw,source,scope:richScope});
  await page.reload();
  const richPair=await page.evaluate(async ({source,scope})=>{const m=await import('/fixture.js');return m.resumeOneShot(source,scope);},{source,scope:richScope});
  for(const kind of ['paper','scheme']){
   const file=join(output,'rich-html-'+kind+'.pdf');await writeFile(file,Buffer.from(richPair[kind],'base64'));
   const info=execFileSync('pdfinfo',[file],{encoding:'utf8'});assert.equal(Number(/^Pages:\s+(\d+)/m.exec(info)?.[1]),richPair[kind+'Pages']);
   assert.ok(richPair[kind+'Pages']>=2);
   const text=execFileSync('pdftotext',['-layout',file,'-'],{encoding:'utf8'});
   assert.match(text,kind==='paper'?/hypothetical bicycle market/:/Correct explanation/);
   assert.doesNotMatch(text,/<article>|<table>|globalThis\.examInjected|https:\/\/invalid\.example/);
   if(kind==='scheme'){assert.match(text,/Curriculum alignment/);assert.ok((text.match(/Possible responses/g)??[]).length>=2);}
   execFileSync('pdftoppm',['-r','96','-png',file,join(output,'rich-html-'+kind)],{stdio:'pipe'});
  }
  assert.equal(await page.evaluate(()=>globalThis.examInjected),undefined);
  const graphData={xLabel:'Quantity',yLabel:'Price (€)',bounds:[0,10,0,20],series:[{id:'D',label:'Demand',points:[[0,20],[10,0]]},{id:'S',label:'Supply',points:[[0,0],[10,20]]}],markers:[{label:'E',intersection:['D','S']}]};
  const graphPaper='<article><section class="cover"><h1>Incorrect model cover</h1><p>999 marks</p></section><h2 class="section-heading">Section A</h2><h3>Question 1</h3><p>Interpret the hypothetical market.</p><pre class="exam-graph">'+JSON.stringify(graphData)+'</pre><div class="answer-lines" data-lines="6"></div></article>';
  const plotted=await page.evaluate(async html=>{const m=await import('/fixture.js');return m.inspectRichMarkup(html);},graphPaper);
  assert.equal(plotted.figures.length,1);assert.match(plotted.figures[0],/<circle cx="285" cy="155"/);assert.ok(plotted.allWithinPages);
  // A full synthetic layout fixture, not an educational or provider-quality test.
  const qualitySource={...source,id:'lc/economics/2025/paper.pdf',year:2025};
  const items=(from,to,scheme)=>Array.from({length:to-from+1},(_,i)=>'<h3>Question '+(from+i)+'</h3>'+(scheme?'<p>Equilibrium quantity is 5, and price is 10.</p>':'<p>(a) Interpret the hypothetical market.</p><div class="answer-lines" data-lines="6"></div>')).join('');
  const qualityPaper=graphPaper.replace('</article>',items(2,10,false)+'<h2 class="section-heading">Section B</h2>'+items(11,16,false)+'</article>');
  const sketch='<pre class="exam-graph">'+JSON.stringify({...graphData,showTicks:false,bounds:[0,10,0,18]})+'</pre>';
  const qualityRaw='=== QUESTION PAPER ===\n'+qualityPaper+'\n=== MARKING SCHEME ===\n<article>'+items(1,16,true)+sketch+'</article>\n=== END ===',qualityScope='quality-graph-browser-recovery';
  await page.evaluate(async ({raw,source,scope})=>{const m=await import('/fixture.js');await m.seedOneShot(raw,source,scope);},{raw:qualityRaw,source:qualitySource,scope:qualityScope});
  const qualityPair=await page.evaluate(async ({source,scope})=>{const m=await import('/fixture.js');return m.resumeOneShot(source,scope);},{source:qualitySource,scope:qualityScope});
  assert.ok(qualityPair.paperPages>=18);
  const bad=qualityRaw.replace('<h3>Question 16</h3>','<h3>Question 17</h3>');
  await page.evaluate(async ({raw,source,scope})=>{const m=await import('/fixture.js');await m.seedOneShot(raw,source,scope);},{raw:bad,source:qualitySource,scope:'invalid-economics-manifest'});
  await assert.rejects(page.evaluate(async ({source})=>{const m=await import('/fixture.js');return m.resumeOneShot(source,'invalid-economics-manifest');},{source:qualitySource}),/Question 1 through Question 16/);
  for(const kind of ['paper','scheme']){
   const file=join(output,'quality-'+kind+'.pdf');await writeFile(file,Buffer.from(qualityPair[kind],'base64'));
   const text=execFileSync('pdftotext',['-layout',file,'-'],{encoding:'utf8'});assert.match(text,/400 marks/);assert.doesNotMatch(text,/999 marks|Incorrect model cover|"series"/);
   if(kind==='scheme')assert.match(text,/Equilibrium quantity is 5/);
   else{assert.match(text,/Short Response Questions/);assert.match(text,/Extended Response Questions/);assert.match(text,/Question 16/);assert.doesNotMatch(text,/Equilibrium quantity is 5/);}
   execFileSync('pdftoppm',['-r','96','-png',file,join(output,'quality-'+kind)],{stdio:'pipe'});
  }
  console.log('QUALITY BROWSER acceptance: computed intersection rendered, fixed Economics cover applied and PDFs saved.');
  console.log('RICH HTML BROWSER acceptance: covers, real tables, repeated headings, answer areas, diagrams, pagination, inert markup, PDF parsing and saved drafts verified.');
  console.log('ONE-SHOT BROWSER acceptance: raw response survived reload, both PDFs parsed and rasterized, account isolation and no additional AI call verified.');
 }
 assert.deepEqual(errors,[]);
 for(const kind of ['paper','scheme']){
  const file=join(output,kind+'.pdf');
  await writeFile(file,Buffer.from(pair[kind],'base64'));
  const info=execFileSync('pdfinfo',[file],{encoding:'utf8'});
  assert.equal(Number(/^Pages:\s+(\d+)/m.exec(info)?.[1]),pair[kind+'Pages']);
  const text=execFileSync('pdftotext',['-layout',file,'-'],{encoding:'utf8'});
  assert.match(text,live?/Experimental AI draft|AI PAPER|AI MARKING SCHEME/:kind==='paper'?/AI PAPER - NOT AN OFFICIAL SEC DOCUMENT/:/AI MARKING SCHEME - NOT AN OFFICIAL SEC DOCUMENT/);
  if(!live){
   assert.match(text,kind==='paper'?/Calculate the value of x/:/Worked answer: x = 4/);
   if(kind==='paper'){assert.match(text,/Answer either/);assert.match(text,/Demand/);assert.doesNotMatch(text,/Worked answer:/);}
  }
  execFileSync('pdftoppm',['-r','96','-png',file,join(output,kind)],{stdio:'pipe'});
 }
 await writeFile(join(output,'receipt.json'),JSON.stringify({mode:live?'live-staging-provider':'synthetic-browser',source:pair.source??null,elapsedMs:pair.elapsedMs??null,requests,paperPages:pair.paperPages,schemePages:pair.schemePages},null,2));
 console.log((live?'LIVE STAGING PROVIDER':'SYNTHETIC BROWSER')+' acceptance: both PDFs parsed and rasterized; local save verified'+(live?'; staging receipt verified':''));
 }
}finally{
 if(client)await client.auth.signOut({scope:'local'});
 await browser.close();
}
