/** A signed-in student creates a full practice paper, with every account and
 * provider request answered locally: start, progress, reload, a dropped
 * connection, retry without a second generation, open and download both PDFs,
 * and restore on another device. pdf.js alone is fetched from its CDN.
 * STUDY_EXAM_ARTIFACTS=<folder> also writes screenshots. */
import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {chromium} from 'playwright';
import {PDFDocument,StandardFonts} from 'pdf-lib';
import {build,preview} from 'vite';

const shots=process.env.STUDY_EXAM_ARTIFACTS;
const temporary=await mkdtemp(path.join(os.tmpdir(),'study-exam-builder-'));
const project='https://qsvttqhjbrxoqynwvqwt.supabase.co';
const archive='https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/';
const user={id:'88a77c20-9564-4a60-9127-c403a26f0bcb',aud:'authenticated',role:'authenticated',email:'synthetic@example.test',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
const exp=Math.floor(Date.now()/1000)+24*3600;
const token=[{alg:'HS256',typ:'JWT'},{sub:user.id,aud:'authenticated',role:'authenticated',exp}].map(v=>Buffer.from(JSON.stringify(v)).toString('base64url')).join('.')+'.synthetic-signature';
const stored={access_token:token,refresh_token:'synthetic-refresh-token',token_type:'bearer',expires_in:24*3600,expires_at:exp,user};
const state=JSON.parse(await readFile(new URL('../fixtures/legacy-flashcard-state.json',import.meta.url),'utf8'));
state.settings={...state.settings,firstName:'Aoife',yearGroup:'6th',schoolId:'other',theme:'light'};

async function referencePdf(title){
 const pdf=await PDFDocument.create(),font=await pdf.embedFont(StandardFonts.Helvetica);
 for(let n=1;n<=2;n++){
  const page=pdf.addPage([595,842]);
  for(let line=0;line<8;line++)page.drawText(title+', page '+n+', line '+line+': prepare final accounts and explain each adjustment made.',{x:40,y:780-line*18,size:11,font});
 }
 return Buffer.from(await pdf.save());
}
const reference=await referencePdf('Synthetic reference');
const manifest=[];
const entry=(subjectId,subjectName,year,label,file)=>manifest.push({level:'lc',subjectId,subjectName,year,label,language:'english-version',file,bytes:reference.length});
for(const year of [2026,2025]){
 entry('accounting','Accounting',year,'Higher Level','lc/accounting/'+year+'/paper.pdf');
 entry('accounting','Accounting',year,'Marking Scheme - Higher Level','lc/accounting/'+year+'/scheme.pdf');
}
entry('link-modules','Link Modules',2026,'Marking Scheme - Higher Level','lc/link-modules/2026/scheme.pdf');

// Nine question blocks, matching the Accounting booklet.
const diagram='<svg viewBox="0 0 300 120"><style>.edge{stroke:#1e293b;stroke-width:2}</style><line class="edge" x1="20" y1="60" x2="280" y2="60" marker-end="url(#a)"/><text x="20" y="40">Cost (x^2)</text></svg>';
const questions=scheme=>Array.from({length:9},(_,i)=>'<h3>Question '+(i+1)+'</h3>'
 +(i?'':'<p>The diagram below shows the trend in costs.</p>'+diagram)
 +'<p>'+(scheme?'Model solution: total cost is C_T = 4x^2 + 200.':'Prepare the account and find C_T when x = 5.')+' <span class="marks">('+(i<1?120:i<4?60:i<7?100:80)+' marks)</span></p>'
 +(scheme?'':'<div class="answer-lines" data-lines="4"></div>')).join('');
const reply=['=== QUESTION PAPER ===','<article data-lc-booklet="1">'+questions(false)+'</article>','=== MARKING SCHEME ===','<article data-lc-booklet="1">'+questions(true)+'</article>','=== END ==='].join('\n');

let server,browser;
try{
 process.env.SITE_VARIANT='lc';process.env.STUDY_PARITY_SHELL='1';process.env.STUDY_DESIGN_PREVIEW='0';
 process.env.VITE_STUDY_STAGING_PUBLIC_KEY='sb_publishable_synthetic_exam';
 const outDir=path.join(temporary,'lc');
 await build({logLevel:'error',build:{outDir}});
 server=await preview({logLevel:'error',build:{outDir},preview:{host:'127.0.0.1',port:0,strictPort:true}});
 const origin='http://127.0.0.1:'+server.httpServer.address().port;
 browser=await chromium.launch({executablePath:process.env.STUDY_CHROME_BIN});
 if(shots)await mkdir(shots,{recursive:true});
 const provider={mode:'pending',generations:0,polls:0},rows=new Map(),errors=[];

 async function device(viewport={width:1280,height:900},theme='light'){
  const context=await browser.newContext({serviceWorkers:'block',viewport,acceptDownloads:true});
  await context.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url()),method=request.method();
   if(url.origin===origin)return route.continue();
   const open={'access-control-allow-origin':'*'};
   if(url.href===archive+'manifest.json')return route.fulfill({headers:open,json:manifest});
   if(url.href.startsWith(archive))return route.fulfill({headers:open,contentType:'application/pdf',body:reference});
   if(url.href.startsWith('https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/'))return route.continue();
   if(url.origin!==project)return route.abort();
   const headers={'access-control-allow-origin':origin,'access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS','content-type':'application/json'};
   if(method==='OPTIONS')return route.fulfill({status:204,headers});
   if(url.pathname==='/auth/v1/user')return route.fulfill({headers,json:user});
   if(url.pathname==='/rest/v1/study_state'&&method==='GET')return route.fulfill({headers,json:[{user_id:user.id,state:{...state,settings:{...state.settings,theme}},updated_at:'2026-01-01T10:00:00.123456+00:00'}]});
   if(url.pathname==='/functions/v1/exam-curriculum-pdf')return route.fulfill({headers:{...headers,'content-type':'application/pdf'},body:reference});
   if(url.pathname==='/functions/v1/whole-exam-background'){
    const body=request.postDataJSON();
    if(body.stage==='generate'){
     provider.generations++;
     assert.equal(body.format,'one-shot-compact-v5');
     assert.equal(body.sources.length,5);
     return route.fulfill({headers,json:{status:'pending',ticket:'synthetic-ticket'}});
    }
    provider.polls++;
    assert.equal(body.ticket,'synthetic-ticket');
    if(provider.mode==='offline')return route.fulfill({status:502,headers,json:{error:'Could not retrieve examination job (502).'}});
    return route.fulfill({headers,json:provider.mode==='done'?{status:'completed',result:reply}:{status:'pending'}});
   }
   if(url.pathname==='/rest/v1/generated_exam_papers'){
    if(method==='POST'){const row=request.postDataJSON();assert.equal(row.user_id,user.id);rows.set(row.paper_id,row);return route.fulfill({status:201,headers,json:{paper_id:row.paper_id}});}
    assert.equal(url.searchParams.get('user_id'),'eq.'+user.id);
    const id=url.searchParams.get('paper_id')?.slice(3);
    return route.fulfill({headers,json:id?rows.get(id):[...rows.keys()].map(paper_id=>({paper_id}))});
   }
   if(url.pathname.startsWith('/rest/v1/')&&method==='GET')return route.fulfill({headers,json:[]});
   return route.fulfill({status:url.pathname==='/rest/v1/feature_events'?201:400,headers,body:'{}'});
  });
  await context.addInitScript(({stored,origin})=>{if(location.origin===origin)localStorage.setItem('studylc-react-staging-lc',JSON.stringify(stored));},{stored,origin});
  const page=await context.newPage();page.setDefaultTimeout(20_000);
  page.on('pageerror',e=>errors.push(String(e)));
  // The compact job is checked once a minute, so time is driven by the test.
  await page.clock.install();
  return {context,page};
 }
 const builder=page=>page.getByLabel('AI exam generation',{exact:true});
 async function openSubject(page,name){
  await page.goto(origin+'/past-papers');
  await page.getByRole('button',{name:new RegExp('^'+name)}).first().click();
 }
 /** Advance the page clock until the condition holds. */
 async function until(page,condition,label){
  for(let i=0;i<60;i++){
   if(await condition())return;
   await page.clock.runFor(20_000);
   await new Promise(resolve=>setTimeout(resolve,150));
  }
  throw Error('Timed out waiting for '+label);
 }
 const shot=(page,name)=>shots?page.screenshot({path:path.join(shots,name+'.png'),fullPage:true}):undefined;
 const fits=async page=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no sideways scrolling');

 const first=await device();
 const {page}=first;
 await openSubject(page,'Accounting');
 await builder(page).getByRole('button',{name:'Create exam',exact:true}).click();
 const status=builder(page).getByRole('status');
 await until(page,async()=>/Gemini is generating both documents/.test(await status.textContent().catch(()=>'')??''),'progress');
 await until(page,async()=>provider.polls>=1,'first status check');
 assert.equal(provider.generations,1);
 await shot(page,'1-progress-desktop');

 // Reload while the job runs: it is picked up again by itself.
 await page.reload();
 await openSubject(page,'Accounting');
 const pollsBefore=provider.polls;
 await until(page,async()=>provider.polls>pollsBefore,'the job to be picked up after reload');
 assert.equal(provider.generations,1,'reload must not start a second generation');

 // The connection drops, then the student retries the same job.
 provider.mode='offline';
 await until(page,async()=>/reconnect to the submitted job/.test(await status.textContent().catch(()=>'')??''),'the connection failure');
 await shot(page,'2-connection-lost');
 provider.mode='done';
 await builder(page).getByRole('button',{name:'Create exam',exact:true}).click();
 const download=page.getByRole('button',{name:'Download PDF',exact:true});
 await until(page,async()=>await download.count()>0,'the finished paper');
 assert.equal(provider.generations,1,'retry must not pay for a second generation');
 await until(page,async()=>rows.size===1,'the account copy');
 // The viewer draws the generated paper.
 await page.clock.resume();
 await page.locator('canvas').first().waitFor();
 await shot(page,'3-paper-open');

 async function downloaded(target){
  const pending=target.waitForEvent('download');
  await target.getByRole('button',{name:'Download PDF',exact:true}).click();
  const file=await readFile(await (await pending).path());
  assert.equal(file.subarray(0,8).toString(),'%PDF-1.4');
  return file;
 }
 const paperFile=await downloaded(page);
 await page.getByRole('button',{name:/Back to Past Papers|Close document viewer/}).click();
 await page.getByRole('button',{name:'Marking scheme',exact:true}).click();
 const schemeFile=await downloaded(page);
 assert.notDeepEqual(paperFile,schemeFile);
 const row=[...rows.values()][0];
 assert.deepEqual(paperFile,Buffer.from(row.paper_base64,'base64'));
 assert.deepEqual(schemeFile,Buffer.from(row.scheme_base64,'base64'));

 // Still listed after a reload, and restored on another device.
 await openSubject(page,'Accounting');
 await page.getByRole('button',{name:'Open AI paper',exact:true}).waitFor();
 assert.equal(await builder(page).getByRole('button',{name:'Create exam',exact:true}).isEnabled(),true);
 assert.equal(provider.generations,1,'a finished exam is not resumed');

 // A subject with no question papers says why there is no generator.
 await openSubject(page,'Link Modules');
 await page.getByText(/no written question paper to copy the format from/).waitFor();
 assert.equal(await builder(page).count(),0);
 await first.context.close();

 for(const [name,viewport,theme] of [['phone',{width:375,height:780},'light'],['phone-dark',{width:375,height:780},'dark']]){
  const other=await device(viewport,theme);
  await openSubject(other.page,'Accounting');
  await other.page.getByRole('button',{name:'Open AI paper',exact:true}).waitFor();
  await fits(other.page);
  await shot(other.page,'4-restored-'+name);
  provider.mode='pending';
  const polls=provider.polls;
  await builder(other.page).getByRole('button',{name:'Create exam',exact:true}).click();
  await until(other.page,async()=>provider.polls>polls,'progress on a phone');
  await fits(other.page);
  await shot(other.page,'5-progress-'+name);
  await builder(other.page).getByRole('button',{name:'Cancel',exact:true}).click();
  await builder(other.page).getByText('Generation cancelled.').waitFor();
  await other.page.getByRole('button',{name:'Open AI paper',exact:true}).click();
  await other.page.getByRole('button',{name:'Download PDF',exact:true}).waitFor();
  await other.page.clock.resume();
  await other.page.locator('canvas').first().waitFor();
  await fits(other.page);
  await shot(other.page,'6-viewer-'+name);
  await other.context.close();
 }
 assert.deepEqual(errors,[]);
 console.log('Exam builder browser check passed: one generation for create, reload and retry; '+(provider.generations-1)+' more for the two phone runs; '+provider.polls+' status checks.');
}finally{await browser?.close();await server?.close();await rm(temporary,{recursive:true,force:true});}
