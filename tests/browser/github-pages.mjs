import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readdir,readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const base='/Study_Website/';
const root=path.resolve('dist-pages');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://127.0.0.1');
  if(!url.pathname.startsWith(base)){res.writeHead(404).end();return;}
  let file=path.resolve(root,decodeURIComponent(url.pathname.slice(base.length)));
  if(file!==root&&!file.startsWith(root+path.sep))throw Error('Outside build');
  if((await stat(file)).isDirectory())file=path.join(file,'index.html');
  res.setHeader('content-type',mime[path.extname(file)]??'application/octet-stream');res.end(await readFile(file));
 }catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch(process.env.STUDY_CHROME_BIN?{executablePath:process.env.STUDY_CHROME_BIN}:{});
try{
 const manifest=JSON.parse(await readFile(path.join(root,'pages-build.json'),'utf8'));
 assert.equal(manifest.accountMode,'production');
 // The backup host stays out of search results: noindex everywhere, with no
 // conflicting canonical, while pages keep their production titles.
 const documents=(await readdir(root,{recursive:true})).filter(file=>file.endsWith('.html'));
 assert.ok(documents.length>60);
 for(const file of documents){
  const html=await readFile(path.join(root,file),'utf8');
  assert.match(html,/<meta name="robots" content="noindex, nofollow">/,file);
  assert.doesNotMatch(html,/<link[^>]+rel="canonical"|property="og:url"|google-site-verification/,file);
 }
 for(const [file,title] of [['index.html','StudyLC | Free Leaving Certificate Study Planner, Flashcards &amp; Exam Tools'],['tools/index.html','StudyLC Free Study Tools | Calculators, Converters &amp; Revision'],['quadratic-solver/index.html','Free Quadratic Equation Solver | StudyLC'],['cao-points-calculator/index.html','Free CAO Points Calculator | StudyLC']]){
  assert.ok((await readFile(path.join(root,file),'utf8')).includes('<title>'+title+'</title>'),file+' title');
 }
 const page=await browser.newPage();
 const failures=[];
 page.on('pageerror',error=>console.error('Browser error:',error.message));
 page.on('response',response=>{if(response.url().startsWith(origin)&&response.status()>=400&&response.request().resourceType()!=='image')failures.push(response.url()+' '+response.status());});
 await page.goto(origin+base);
 await page.getByRole('link',{name:'Open StudyLC',exact:true}).first().click();
 assert.ok(page.url().startsWith(origin+base),'Primary homepage action must stay on GitHub Pages');
 // Sidebar changes must retain the current React document, including routes
 // formerly served by full-page navigation.
 const sidebar=page.getByRole('navigation',{name:'Main navigation'});
 await sidebar.getByRole('link',{name:'University Tools',exact:true}).waitFor();
 await page.evaluate(()=>{window.__studyNavigationSentinel='same-document';});
 for(const label of ['Past Papers','Tools','University Tools']){
  await sidebar.getByRole('link',{name:label,exact:true}).click();
  await sidebar.getByRole('link',{name:label,exact:true}).and(page.locator('[aria-current="page"]')).waitFor();
  assert.equal(await page.evaluate(()=>window.__studyNavigationSentinel),'same-document','Sidebar '+label+' must not reload the document');
 }
 const explorer=page.getByRole('region',{name:'University Tools',exact:true});
 await explorer.getByRole('link',{name:'Course Explorer',exact:true}).waitFor();
 assert.equal(await explorer.locator('.class-grid .class-tile').count(),7);
 assert.equal(await explorer.getByRole('link',{name:'Written comparisons',exact:true}).count(),0);
 await explorer.getByRole('link',{name:'Course Explorer',exact:true}).click();
 await explorer.getByLabel('Search courses',{exact:true}).fill('DN670');
 await explorer.getByText('Subject requirements',{exact:true}).click();
 await explorer.getByRole('checkbox',{name:'Mathematics',exact:true}).check();
 await explorer.getByText('Listed requirement affected',{exact:true}).waitFor();
 await explorer.getByText('Mathematics: H4',{exact:true}).waitFor();
 const moreFilters=explorer.locator('details').filter({has:page.getByText('More filters',{exact:true})});
 assert.equal(await moreFilters.getByRole('switch',{name:'Hide courses I cannot take',exact:true}).isVisible(),false);
 await explorer.getByText('More filters',{exact:true}).click();
 await moreFilters.getByRole('switch',{name:'Hide courses I cannot take',exact:true}).click();
 await explorer.getByText('No matching courses. Change your search or filters.',{exact:true}).waitFor();
 await explorer.getByRole('switch',{name:'Hide courses I cannot take',exact:true}).click();
 await explorer.getByText('Mathematics: H4',{exact:true}).waitFor();
 await explorer.getByLabel('My current CAO points',{exact:true}).fill('550');
 await explorer.getByText('+75 above your points',{exact:true}).waitFor();
 assert.equal(await explorer.locator('.university-stretch-course').count(),1);
 await explorer.getByRole('switch',{name:'Highlight stretch courses',exact:true}).click();
 assert.equal(await explorer.locator('.university-stretch-course').count(),0);
 await explorer.getByRole('button',{name:'Clear subject selection',exact:true}).click();
 await explorer.getByLabel('Search courses',{exact:true}).fill('DN650');
 await explorer.getByRole('button',{name:'Commerce',exact:true}).click();
 await explorer.getByRole('heading',{name:'Entry requirements',exact:true}).waitFor();
 assert.equal(await explorer.locator('a[href^="https://"]').count(),0,'Course profile must not show source links');
 assert.equal(new URL(page.url()).pathname,base+'university-tools');
 assert.equal(new URL(page.url()).searchParams.get('course'),'DN650');
 await page.reload();
 await explorer.getByRole('heading',{name:'Entry requirements',exact:true}).waitFor();
 await explorer.getByRole('button',{name:'Lower points ↓',exact:true}).click();
 const written=explorer.getByRole('region',{name:'Written comparisons',exact:true});
 await written.getByRole('heading',{name:'Key differences',exact:true}).first().waitFor();
 assert.equal(await written.locator('a[href^="https://"]').count(),0);
 assert.equal(new URL(page.url()).searchParams.get('course'),'DN650');
 await explorer.getByRole('link',{name:'University Tools',exact:true}).click();
 assert.equal(await explorer.getByRole('link',{name:'Entry requirements checker',exact:true}).count(),0);
 await explorer.getByRole('link',{name:'CAO points calculator',exact:true}).click();
 await explorer.getByRole('heading',{name:'Did you do Higher Level maths?',exact:true}).waitFor();
 assert.equal(await explorer.getByLabel('Target CAO points',{exact:true}).count(),0);
 await explorer.getByRole('link',{name:'University Tools',exact:true}).click();
 await explorer.getByRole('link',{name:'Grades for a points target',exact:true}).click();
 await explorer.getByLabel('Target CAO points',{exact:true}).fill('550');
 await explorer.getByRole('button',{name:'Find grade combinations',exact:true}).click();
 await explorer.getByText('550 points',{exact:true}).waitFor();
 assert.ok(page.url().startsWith(origin+base));
 await page.goto(origin+base+'tools/');
 await page.getByRole('region',{name:'Study tool directory',exact:true}).waitFor();
 const links=await page.locator('a[href^="/"]').evaluateAll(anchors=>anchors.map(a=>a.getAttribute('href')).filter(h=>h&&!h.startsWith('/Study_Website/')&&!h.startsWith('//')));
 assert.deepEqual(links,[]);
 await page.goto(origin+base+'university-tools/?course=DN650');
 await explorer.getByRole('heading',{name:'Entry requirements',exact:true}).waitFor();
 await page.goto(origin+base+'university-tools/?course=DN670');
 await explorer.getByRole('heading',{name:'Detailed course research',exact:true}).waitFor();
 await explorer.getByText('Internship mechanics',{exact:true}).waitFor();
 await explorer.getByRole('heading',{name:'Modules and curriculum',exact:true,level:2}).waitFor();
 await explorer.getByText('Introduction to Analysis for Economics and Finance',{exact:true}).first().waitFor();
 const efComparison=explorer.getByRole('region',{name:'Written comparisons',exact:true});
 await efComparison.getByRole('button',{name:/DN670 · Economics and Finance/}).waitFor();
 await efComparison.getByRole('heading',{name:'Key differences',exact:true}).first().waitFor();
 assert.equal(new URL(page.url()).searchParams.get('course'),'DN670');
 await page.goto(origin+base+'university-tools/?course=DC001');
 await explorer.getByRole('heading',{name:'Additional admissions information',exact:true}).waitFor();
 const additional=explorer.locator('details').filter({has:page.getByRole('heading',{name:'Additional admissions information',exact:true})}).first();
 if(!(await additional.evaluate(el=>el.open)))await additional.locator('summary').click();
 await additional.getByText('Historical QQI/FET allocation',{exact:true}).waitFor();
 await page.goto(origin+base+'university-tools/?course=DN150');
 const national=explorer.getByRole('region',{name:'Written comparisons',exact:true});
 await national.getByText('Engineering disciplines and pathways',{exact:true}).waitFor({state:'attached'});
 await national.getByText('Additional routes (catalogue inventory only)',{exact:true}).waitFor({state:'attached'});
 await page.goto(origin+base+'university-tools/?course=TR018');
 await explorer.getByRole('heading',{name:'Detailed course research',exact:true}).waitFor();
 await explorer.getByRole('heading',{name:'Modules and curriculum',exact:true,level:2}).waitFor();
 await explorer.getByText('Foundations of Law I',{exact:true}).first().waitFor();
 assert.equal(await explorer.locator('a[href^="https://"]').count(),0);
 // Exercise the real compiled Pages shell with a controlled cross-origin Hello fixture.
 const helloEmbed='https://hello-private-connections.lovable.app/app/chat?embed=true';
 await page.route(helloEmbed,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><h1>Hello full-page fixture</h1>'}));
 const originalViewport=page.viewportSize();
 for(const viewport of [{width:1440,height:1000},{width:800,height:720}]){
  await page.setViewportSize(viewport);
  await page.goto(origin+base+'chat-rooms/');
  const helloFrame=page.locator('iframe[title="Hello chat"]');
  await page.frameLocator('iframe[title="Hello chat"]').getByRole('heading',{name:'Hello full-page fixture'}).waitFor();
  await page.getByRole('group',{name:'Chat service',exact:true}).waitFor();
  const bounds=await helloFrame.boundingBox(), main=await page.locator('main#content').boundingBox();
  assert.ok(bounds&&main,'Hello and main workspace must be visible');
  assert.ok(Math.abs(bounds.width-main.width)<=3,'Hello must fill the available workspace width');
  assert.ok(bounds.height>=viewport.height*.75,'Hello must occupy most of the viewport height');
  assert.ok(Math.abs(bounds.y+bounds.height-viewport.height)<=5,'Hello must reach the bottom of the viewport');
  assert.equal(await helloFrame.evaluate(el=>getComputedStyle(el).borderTopWidth),'0px','Hello must not look like a nested card');
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Chat',exact:true}).waitFor();
  await page.getByRole('group',{name:'Chat service',exact:true}).getByRole('button',{name:'StudyLC Chat',exact:true}).click();
  await page.getByRole('button',{name:'Sign in to StudyLC',exact:true}).waitFor();
  assert.equal(await helloFrame.count(),0);
  assert.ok(await page.locator('.parity-guest-banner').isVisible(),'Native chat must restore normal guest layout');
 }
 if(originalViewport)await page.setViewportSize(originalViewport);
 await page.unroute(helloEmbed);
 await page.goto(origin+base+'tests-and-exams/');
 await page.getByRole('button',{name:/Add a test or exam/}).click();
 await page.getByRole('button',{name:'Past test / exam',exact:true}).click();
 await page.getByRole('dialog',{name:'Add past results'}).getByRole('button',{name:'Mathematics',exact:true}).click();
 const pastForm=page.getByRole('dialog',{name:'Past results · Mathematics'});
 await pastForm.getByLabel('Percentage',{exact:true}).fill('71.5');
 await pastForm.getByRole('button',{name:/Add another result/}).click();
 await pastForm.getByLabel('Percentage',{exact:true}).nth(1).fill('83');
 await pastForm.getByRole('button',{name:'Save 2 results',exact:true}).click();
 await page.getByRole('region',{name:'Past results',exact:true}).getByText(/71.5%/).waitFor();
 const completed=page.getByRole('region',{name:'Completed exams',exact:true});
 await completed.getByRole('button',{name:/^Demo completed exam period\b/}).click();
 const review=page.getByRole('region',{name:'Completed exam review',exact:true});
 await review.getByRole('heading',{name:'Subject results'}).waitFor();
 await review.getByText('190',{exact:true}).waitFor();
 await review.getByRole('button',{name:'Edit Mathematics result'}).click();
 const importer=page.getByRole('region',{name:'Marked exam import',exact:true});
 await importer.getByRole('button',{name:/Attach images/}).click();
 const samplePng=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=160;canvas.height=240;const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,160,240);ctx.fillStyle='black';ctx.fillText('Example exam',15,30);return canvas.toDataURL('image/png').split(',')[1];});
 const heic=Buffer.from(await readFile(new URL('../fixtures/exam-photo.heic.base64',import.meta.url),'utf8'),'base64');
 assert.match(await importer.locator('input[type=file]').getAttribute('accept'),/\.heic/);
 await importer.locator('input[type=file]').setInputFiles([{name:'page-1.png',mimeType:'image/png',buffer:Buffer.from(samplePng,'base64')},{name:'IMG_1234.HEIC',mimeType:'application/octet-stream',buffer:heic}]);
 await importer.getByRole('checkbox',{name:/I may process this exam/}).check();
 await importer.getByRole('button',{name:'Prepare combined PDF',exact:true}).click();
 await importer.getByText('2 pages prepared.',{exact:false}).waitFor();
 const pdfLink=importer.getByRole('link',{name:'Download combined exam PDF'});
 assert.ok(await pdfLink.evaluate(async a=>(await (await fetch(a.href)).text()).includes('/Count 2 /Kids')));
 const combined=Buffer.from(await pdfLink.evaluate(async a=>Array.from(new Uint8Array(await (await fetch(a.href)).arrayBuffer()))));
 // A deterministic renderer stub verifies the local PDF import path without relying on CDN uptime.
 await page.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/pdf.min.mjs',route=>route.fulfill({headers:{'access-control-allow-origin':'*'},contentType:'application/javascript',body:`export const GlobalWorkerOptions={};export function getDocument({data}){const raw=new TextDecoder().decode(data);if(!raw.startsWith('%PDF-')||!raw.includes('/Count 2 /Kids'))throw Error('Invalid combined fixture PDF');return {promise:Promise.resolve({numPages:2}),async destroy(){}}}`}));
 await importer.locator('input[type=file]').setInputFiles([{name:'Scanned exam.PDF',mimeType:'application/octet-stream',buffer:combined}]);
 await importer.getByRole('button',{name:'Prepare combined PDF',exact:true}).click();
 await importer.getByText('2 pages prepared.',{exact:false}).waitFor();
 const original=importer.getByRole('link',{name:'Download original PDF'});
 assert.deepEqual(Buffer.from(await original.evaluate(async a=>Array.from(new Uint8Array(await (await fetch(a.href)).arrayBuffer())))),combined,'PDF remains byte-identical');

 await importer.getByRole('button',{name:'Load sample analysis',exact:true}).click();
 await importer.getByText(/Fictional example only/).waitFor();
 page.once('dialog',dialog=>dialog.accept());
 await importer.getByRole('button',{name:'Confirm all reviewed topics were taught'}).click();
 await importer.getByRole('checkbox',{name:/I checked every included question and mark/}).check();
 await importer.getByRole('button',{name:'Save exam to learning system'}).click();
 await importer.getByText(/Interactive paper saved/).waitFor();
 const resultPopup=page.getByRole('dialog',{name:'Mathematics result',exact:true});
 await resultPopup.getByRole('button',{name:'Save result',exact:true}).click();
 await review.getByRole('button',{name:'Practise interactive paper',exact:true}).click();
 const uploaded=review.getByRole('region',{name:'Interactive uploaded exam paper'});
 await uploaded.getByText('Solve 2x + 5 = 13.',{exact:true}).waitFor();
 await uploaded.getByText(/Complete this question on paper/).waitFor();
 await uploaded.getByRole('button',{name:'Type answer instead',exact:true}).click();
 const firstAnswer=uploaded.getByRole('textbox',{name:'Answer and workings',exact:true});
 await firstAnswer.fill('x = 4');
 await uploaded.getByRole('button',{name:'Next question',exact:true}).click();
 await uploaded.getByText('Expand (x + 3)(x + 2).',{exact:true}).waitFor();
 await uploaded.getByRole('button',{name:'Previous question',exact:true}).click();
 assert.equal(await firstAnswer.inputValue(),'x = 4','Switching paper questions retains typed responses');
 await firstAnswer.fill('');
 await uploaded.getByRole('button',{name:'Close paper',exact:true}).click();
 await review.getByRole('button',{name:/Back to Tests and Exams/}).click();
 await page.goto(origin+base+'study/');
 await page.getByRole('button',{name:'▶ Start Study Mode'}).click();
 const setup=page.getByRole('dialog',{name:'Start Study Mode'});
 await setup.getByRole('button',{name:'30 min',exact:true}).click();
 await setup.getByLabel('Subjects for this session',{exact:true}).selectOption('spanish');
 assert.equal(await setup.getByText('Experimental recall scheduling',{exact:true}).count(),0,'Advanced settings must be hidden initially');
 await setup.getByRole('button',{name:'Start timed study',exact:true}).click();
 const session=page.getByRole('dialog',{name:'Study Mode',exact:true});
 await session.getByRole('timer',{name:'Current task elapsed'}).waitFor();
 assert.ok(await session.evaluate(dialog=>dialog.classList.contains('parity-dialog-fullscreen')),'Guest study must open full screen');
 const taskClock=session.getByRole('button',{name:'Show current task elapsed',exact:true}),taskTime=session.getByRole('timer',{name:'Current task elapsed'}),blur=()=>taskTime.evaluate(el=>getComputedStyle(el).filter);assert.equal(await taskClock.getAttribute('aria-pressed'),'true','The activity clock shows by default');assert.equal(await blur(),'none');await taskClock.click();assert.equal(await taskClock.getAttribute('aria-pressed'),'false');assert.notEqual(await blur(),'none','and can be hidden');await taskClock.click();assert.equal(await taskClock.getAttribute('aria-pressed'),'true');
 await session.getByRole('button',{name:'Study music',exact:true}).click();const music=session.getByRole('region',{name:'Study music controls'});await music.getByRole('link',{name:/Open Spotify/}).waitFor();
 await page.route('https://open.spotify.com/embed/**',route=>route.fulfill({status:200,contentType:'text/html',body:'<p>Spotify embed fixture</p>'}));
 await music.getByLabel('Spotify link',{exact:true}).fill('https://open.spotify.com/playlist/37i9dQZF1DZ06evO3eIivx?si=fixture');await music.getByRole('button',{name:'Load Spotify player'}).click();assert.equal(await music.locator('iframe').getAttribute('src'),'https://open.spotify.com/embed/playlist/37i9dQZF1DZ06evO3eIivx');await music.getByRole('button',{name:'Remove player'}).click();await session.getByRole('button',{name:'Close music panel',exact:true}).click();
 await session.getByRole('button',{name:'Minimise guided study'}).click();
 await page.getByRole('button',{name:'Return to guided study'}).click();
 await session.getByRole('timer',{name:'Current task elapsed'}).waitFor();
 const smartTest=session.getByRole('region',{name:'Smart Test within Study Mode',exact:true});
 for(let i=0;i<3&&await smartTest.count()===0;i++){await session.getByRole('button',{name:'Skip activity',exact:true}).click();}
 assert.equal(await session.getByRole('heading',{name:'Time for a short break?',exact:true}).count(),0,'Short activities advance without a continuation prompt');
 await smartTest.getByLabel('Your answer',{exact:true}).waitFor();
 assert.equal(await smartTest.getByRole('button',{name:/Start Smart Test/}).count(),0,'The selected guided Smart Test should open automatically');
 // The question bank ships with the site; only the source papers are external.
 const stubPapers=async target=>{for(const pattern of ['**/sec-exam-papers-public@c9ed614*/**','**/sec-exam-papers-public/c9ed614*/**'])await target.route(pattern,route=>route.fulfill({status:404}));};
 await stubPapers(page);
 const toggleBank=smartTest.locator('summary').filter({hasText:'Practise an exam question'});
 await toggleBank.click();
 const topicChoice=smartTest.getByRole('combobox',{name:'Topic',exact:true});
 await topicChoice.waitFor();
 if(!await topicChoice.inputValue())await topicChoice.selectOption({index:1});
 await smartTest.getByRole('button',{name:'Answer online',exact:true}).waitFor();
 await smartTest.getByRole('button',{name:'Another question',exact:true}).click();
 await toggleBank.click();
 await smartTest.getByLabel('Your answer',{exact:true}).waitFor();
 const studyViewport=page.viewportSize();
 const footer=session.locator('.study-session-footer');
 const activityControls=footer.getByRole('group',{name:'Activity controls',exact:true});
 await activityControls.getByRole('button',{name:'Finish task',exact:true}).waitFor();
 await activityControls.getByRole('button',{name:'Skip activity',exact:true}).waitFor();
 assert.equal(await smartTest.getByRole('button',{name:'Finish task',exact:true}).count(),0);
 assert.equal(await footer.getByRole('button',{name:'Complete',exact:true}).count(),0);
 for(const width of [1280,1024,768,390]){
  await page.setViewportSize({width,height:800});
  assert.ok(await session.evaluate(el=>el.scrollWidth<=el.clientWidth+2),'Study dialog must not overflow horizontally at '+width);
  const prompt=await smartTest.locator('.study-question-prompt').boundingBox();
  assert.ok(prompt&&prompt.width>Math.min(width*.8,900),'Question should occupy the expanded workspace at '+width);
  assert.ok(await session.evaluate(el=>Math.abs(el.querySelector('.study-session-footer').getBoundingClientRect().bottom-el.getBoundingClientRect().bottom)<=2),'Footer must stay at the bottom at '+width);
  assert.ok(await session.evaluate(el=>el.querySelector('.study-session-content').getBoundingClientRect().bottom<=el.querySelector('.study-session-footer').getBoundingClientRect().top+1),'Workspace must not overlap activity controls');
 }
 const workspace=session.locator('.study-session-content');
 const answerBox=smartTest.getByRole('textbox',{name:'Your answer',exact:true});
 await answerBox.evaluate(el=>el.style.height='1200px');
 await workspace.evaluate(el=>el.scrollTop=el.scrollHeight);
 assert.ok(await workspace.evaluate(el=>el.scrollTop>0),'Long question workspace scrolls independently');
 assert.ok(await session.evaluate(el=>Math.abs(el.querySelector('.study-session-footer').getBoundingClientRect().bottom-el.getBoundingClientRect().bottom)<=2),'Footer stays visible when scrolling a long question');
 await answerBox.evaluate(el=>el.style.removeProperty('height'));
 await workspace.evaluate(el=>el.scrollTop=0);
 if(studyViewport)await page.setViewportSize(studyViewport);
 const question=await smartTest.locator('.study-question-prompt').innerText();const known=[['Desayunar','To have breakfast'],['Me levanto','I get up'],['La asignatura','The subject']];const answer=known.find(([front])=>question.includes(front));assert.ok(answer,'Expected a seeded Spanish question, got '+question);
 const answerField=smartTest.getByRole('textbox',{name:'Your answer',exact:true});
 await answerField.fill(answer[1]);
 assert.equal(await answerField.inputValue({timeout:3000}),answer[1],'Typed answer remains accessible before minimising');
 await session.getByRole('button',{name:'Take a break',exact:true}).click();
 await session.getByRole('heading',{name:'Take a breather',exact:true}).waitFor();
 await session.getByRole('button',{name:'Resume activity',exact:true}).click();
 assert.equal(await answerField.inputValue({timeout:3000}),answer[1],'A manual break preserves the current answer');
 await session.getByRole('button',{name:'Minimise guided study'}).click();
 const minimisePrompt=session.getByRole('region',{name:'Confirm minimise study',exact:true});
 await minimisePrompt.getByRole('alert').waitFor();
 assert.match(await minimisePrompt.getByRole('alert').innerText(),/current answer has not been saved/);
 await minimisePrompt.getByRole('button',{name:'Keep studying',exact:true}).click();
 await minimisePrompt.waitFor({state:'detached'});
 assert.equal(await answerField.inputValue({timeout:3000}),answer[1],'Cancelling minimise keeps unsaved answer');
 assert.equal(await smartTest.getByRole('button',{name:'Complete',exact:true}).count(),1,'Guided test has one primary submission action');
 await smartTest.getByRole('button',{name:'Complete',exact:true}).click();await smartTest.getByText('Saved result · 100%',{exact:true}).waitFor();
 assert.ok(await session.isVisible(),'Saving the mark must keep Study Mode open');
 page.once('dialog',dialog=>dialog.accept());
 await session.getByRole('button',{name:'Finish guided session',exact:true}).click();
 await session.getByRole('heading',{name:'Session summary',exact:true}).waitFor();
 await session.getByText(/1 answers? recorded · 1 correct/).waitFor();
 await session.getByRole('region',{name:'Activities recorded'}).getByText('Unfinished',{exact:true}).waitFor();
 assert.equal(await session.getByRole('checkbox').count(),0,'The guided review is a summary, not a questionnaire');
 await session.getByRole('button',{name:'Save study session log',exact:true}).click();
 await session.waitFor({state:'detached'});

 // The browser-only sample snapshot and its changes survive a reload.
 const demo=await page.evaluate(()=>new Promise((resolve,reject)=>{const open=indexedDB.open('studylc-react-preview-planner',1);open.onerror=()=>reject(open.error);open.onsuccess=()=>{const db=open.result;const read=db.transaction('planners','readonly').objectStore('planners').get('lc:pages-demo-v1');read.onerror=()=>{db.close();reject(read.error);};read.onsuccess=()=>{const result=read.result;db.close();resolve(result?.snapshot);};};}));
 const imported=demo.settings.studyMaterialsV1;assert.ok(imported.materials.some(m=>m.kind==='school-exam'&&m.edition==='assessment:demo-completed-exam'));assert.ok(imported.questions.some(q=>q.teacherMarks===4&&q.losses.some(l=>l.category==='incorrect')&&q.sectionIds.length>0));
 assert.equal(demo.exams.filter(e=>e.historical===true).length,2);
 assert.ok(demo.flashcardLearning.reviewHistory.length>0,'Guided test should save a real response');
 assert.equal(demo.subjects.length,7);assert.equal(demo.flashcardDecks.length,7);assert.ok(demo.flashcardDecks.every(d=>d.aiQuiz.questions.length>0));
 assert.deepEqual(failures,[]);
 // The exact approved Pages origin opens the actual production account form.
 // All requests are intercepted; no real user, password or backend write is used.
 const live=await browser.newPage({serviceWorkers:'block'});
 const pagesOrigin='https://h-mcv.github.io';
 await live.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin===pagesOrigin&&url.pathname.startsWith(base)){
   const response=await fetch(origin+url.pathname+url.search);
   return route.fulfill({status:response.status,contentType:response.headers.get('content-type')??'application/octet-stream',body:Buffer.from(await response.arrayBuffer())});
  }
  if(url.origin==='https://rlwfxvnwekkyfslxltus.supabase.co')return route.fulfill({status:200,headers:{'access-control-allow-origin':pagesOrigin,'access-control-allow-headers':'*','content-type':'application/json'},json:[]});
  return route.abort();
 });
 await live.goto(pagesOrigin+base);
 await live.getByRole('button',{name:'Sign in',exact:true}).first().click();
 await live.getByRole('heading',{name:'Welcome back',exact:true}).waitFor();
 await live.getByLabel('Email',{exact:true}).waitFor();
 await live.getByLabel('Password',{exact:true}).waitFor();
 assert.ok(live.url().startsWith(pagesOrigin+base));
 assert.equal(await live.getByText('Demo workspace · x@x.com',{exact:true}).count(),0);
 await live.close();
 // Verify the actual saved guest preference and pre-React paint on a reload.
 const themePage=await browser.newPage({colorScheme:'light'});
 await themePage.goto(origin+base+'tasks/');
 await themePage.getByRole('button',{name:'Settings',exact:true}).click();
 const appearance=themePage.getByRole('region',{name:'Saved appearance and accessibility preferences'});
 await appearance.getByRole('button',{name:'Edit appearance and accessibility',exact:true}).click();
 await appearance.getByRole('group',{name:'Appearance',exact:true}).getByRole('button',{name:/Dark/}).click();
 await appearance.getByRole('button',{name:'Save appearance preferences'}).click();
 await appearance.getByText('Browser preferences saved.',{exact:true}).waitFor();
 await themePage.locator('.parity-surface[data-theme="dark"]').waitFor();
 const savedAppearance=await themePage.evaluate(()=>JSON.parse(localStorage.getItem('study-appearance-v1:lc')));
 assert.equal(savedAppearance.theme,'dark');
 await themePage.route('**/assets/*.js',route=>route.abort());
 await themePage.goto(origin+base+'past-papers/');
 assert.equal(await themePage.evaluate(()=>getComputedStyle(document.documentElement).backgroundColor),'rgb(21, 21, 33)','Dark background must be set before React executes');
 assert.equal(await themePage.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),'dark');
 const bankPage=await browser.newPage({viewport:{width:375,height:760}});
 await stubPapers(bankPage);
 await bankPage.route('**/sec-exam-papers-public@main/manifest.json',route=>route.fulfill({json:['lc','jc'].map(level=>({
  level,subjectId:'maths',subjectName:'Mathematics',year:2025,label:'Marking Scheme - Higher Level',language:'english-version',file:level+'/maths/2025/marking-scheme-higher-level.pdf',bytes:1000
 }))}));
 await bankPage.goto(origin+base+'past-papers/');
 await bankPage.getByRole('button',{name:'Search papers and marking schemes'}).click();
 const searchPanel=bankPage.locator('.bank-search');
 for(const [name,value] of [['Subject','Mathematics'],['Year','2025'],['Type','scheme'],['Level','higher'],['Exam','jc']]){
  await searchPanel.getByRole('combobox',{name,exact:true}).selectOption(value);
 }
 assert.deepEqual(await searchPanel.locator('select').evaluateAll(nodes=>nodes.map(el=>el.value)),['scheme','jc','2025','Mathematics','higher']);
 await searchPanel.getByText('1 result',{exact:true}).waitFor();
 await bankPage.getByRole('button',{name:'Questions by topic',exact:true}).click();
 const bank=bankPage.locator('[data-topic-body]');
 await bank.getByRole('group',{name:'Subjects',exact:true}).getByRole('button',{name:/^Mathematics/}).click();
 await bank.getByRole('group',{name:'Topics',exact:true}).getByRole('button',{name:/^All questions/}).click();
 await bank.getByRole('button',{name:'Marking scheme',exact:true}).first().click();
 await bank.locator('.bank-scheme .bank-pdf').first().waitFor();
 assert.ok(await bankPage.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),'the question list fits a phone');
 await bankPage.goto(origin+base+'past-papers/?section=questions&subject=maths&topic=Algebra');
 await bank.getByRole('link',{name:'Full paper'}).first().waitFor();
 await bankPage.close();
 await themePage.close();
 console.log('Verified GitHub Pages guest navigation, course details, query refresh and prefixed assets.');
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
