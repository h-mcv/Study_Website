// The connected study cycle in a real browser: mark a paper (with invalid,
// partial and rate-limited AI replies), save once, follow up and recommend.
// The account, backend and AI are synthetic. PDF.js is the pinned CDN build,
// so this needs network access. STUDY_PAPERS_DIR may point at a local copy of
// the archive to run against real papers; otherwise synthetic PDFs are made.
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,mkdir} from 'node:fs/promises';
import os from 'node:os';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {chromium} from 'playwright';
import {PDFDocument,StandardFonts} from 'pdf-lib';
import {build,preview} from 'vite';

const temporary=await mkdtemp(path.join(os.tmpdir(),'study-cycle-'));
const shots=process.env.STUDY_SHOTS_DIR;
if(shots)await mkdir(shots,{recursive:true});
const project='https://qsvttqhjbrxoqynwvqwt.supabase.co';
const archive='https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/';
const paperFile='lc/maths/2025/paper-paper-one-higher-level-ev.pdf';
const schemeFile='lc/maths/2025/sec-marking-schemes/LC003ALP000EV.pdf';
// Refusal cases, always synthetic: English, and a scheme of general notes that
// cannot be divided between questions.
const englishFile='lc/english/2025/paper-one.pdf',englishScheme='lc/english/2025/scheme.pdf';
const physicsFile='lc/physics/2025/paper.pdf',physicsScheme='lc/physics/2025/scheme.pdf';
// The first higher maths question on one topic, and the identity its saved
// answer has when the paper shows no printed answer spaces.
const bankTopic='Algebra - Cubics';
const maths=JSON.parse(await readFile('preview/src/features/papers/bank/lc-mathematics.json','utf8'));
const bankQuestion=maths.questions.find(q=>q.level==='higher'&&q.parts.some(p=>p.t.includes(maths.topics.indexOf(bankTopic))));
const bankId=bankQuestion.id,bankDocument=createHash('sha256').update(['bank-v2',bankId,'0'].join('|')).digest('hex');
const bankFile='lc/maths/'+bankQuestion.year+'/bank-'+bankDocument+'.pdf';
const bankTopics=[...new Set(bankQuestion.parts.flatMap(p=>p.t.map(i=>maths.topics[i])))];
const user={id:'88a77c20-9564-4a60-9127-c403a26f0bcb',aud:'authenticated',role:'authenticated',email:'synthetic@example.test',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
const exp=Math.floor(Date.now()/1000)+3600;
const token=[{alg:'HS256',typ:'JWT'},{sub:user.id,aud:'authenticated',role:'authenticated',exp}].map(v=>Buffer.from(JSON.stringify(v)).toString('base64url')).join('.')+'.synthetic-signature';
const stored={access_token:token,refresh_token:'synthetic-refresh-token',token_type:'bearer',expires_in:3600,expires_at:exp,user};
const day=offset=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Dublin'}).format(new Date(Date.now()+offset*86400000));

async function syntheticPdf(pages){
 const pdf=await PDFDocument.create(),font=await pdf.embedFont(StandardFonts.Helvetica);
 for(const lines of pages){
  const page=pdf.addPage([595,842]);
  lines.forEach((line,i)=>line&&page.drawText(line,{x:60,y:780-i*22,size:12,font}));
 }
 return Buffer.from(await pdf.save());
}
async function documents(){
 const real=process.env.STUDY_PAPERS_DIR;
 if(real)return {paper:await readFile(path.join(real,paperFile)),scheme:await readFile(path.join(real,schemeFile)),pages:32};
 const question=(n,marks,text)=>['Question '+n+'                                                  ('+marks+' marks)',text,'(a) Show your working.','(b) Explain your answer.'];
 return {pages:4,
  paper:await syntheticPdf([['Section A','Answer any two questions from this section.','',...question(1,30,'Differentiate f(x) = x^3 + 2x with respect to x.')],question(2,30,'Solve the equation 2x + 6 = 0.'),question(3,30,'Find the area of a circle of radius 4.'),['Rough work']]),
  scheme:await syntheticPdf([['Model Solutions and Marking Notes','Q1','(a) f\'(x) = 3x^2 + 2  (20 marks)','(b) Power rule named  (10 marks)'],['Q2','(a) x = -3  (20 marks)','(b) Subtract 6 then halve  (10 marks)'],['Q3','(a) 16 pi  (20 marks)','(b) Area = pi r^2  (10 marks)'],['End of scheme']])};
}
const docs=await documents();
const notes=await syntheticPdf(Array.from({length:6},()=>Array.from({length:30},(_,i)=>'General note '+(i+1)+': credit any reasonable response that is relevant.')));
const plain=await syntheticPdf([['Question 1                 (50 marks)','Describe the experiment that you carried out.'],['Question 2                 (50 marks)','State the law and give one application.']]);
// Stands in for any pinned source paper or scheme the bank cuts from.
const sourcePdf=await syntheticPdf(Array.from({length:80},(_,i)=>['Source page '+(i+1),'Solve the equation 3x - 9 = 0.']));
const extra={[englishFile]:plain,[englishScheme]:notes,[physicsFile]:plain,[physicsScheme]:notes};
const typedRow=(file,pages,boxes,strokes=[])=>({user_id:user.id,exam_file:file,updated_at:'2026-01-01T10:00:00.000Z',answers:{pageOrder:Array.from({length:pages},(_,i)=>'pdf-'+(i+1)),boxes,strokes}});

// A saved mistake already due, a ticked topic with no marked work, and an exam
// in twelve days.
const fixture={
 subjects:[{id:'s-maths',taxonomyId:'maths',name:'Mathematics',color:'#335CFF',active:true,target:180},{id:'s-physics',taxonomyId:'physics',name:'Physics',color:'#2D9B6C',active:true,target:120}],
 events:[{id:'study',name:'Self study',type:'study',studyKind:'self',slots:[{id:'slot',days:[0,1,2,3,4,5,6],start:'16:00',end:'18:00'}]}],
 tasks:[],holidays:[],topics:[],studyPlans:{},pastPapers:[],flashcardDecks:[],
 classTopics:[{id:'ticked',subjectId:'s-maths',label:'Probability',status:'done',rating:'good',lastStudied:day(-1)}],
 exams:[{id:'mock',assessmentType:'exam',kind:'mock',name:'Synthetic mock',start:day(12),end:day(14),sittings:[{id:'sit',subjectId:'s-maths',subjectName:'Mathematics',date:day(12),time:'09:30',end:'11:30'}]}],
 examPrep:{attempts:[{subject:'physics',topic:'Mechanics',score:.4,source:'marking',at:Date.now()-3*86400000,year:2027}],
  mistakes:[{id:'old-mistake',subject:'physics',topic:'Mechanics',prompt:'State the principle of conservation of momentum.',answer:'Total momentum is constant in a closed system.',type:'recall',source:'marking',smartQuestionId:null,maxMarks:6,at:Date.now()-3*86400000,count:1,resolved:false}],
  plans:{},targets:{},projects:[],exams:[],year:2027},
 settings:{onboarded:true,firstName:'Aoife',yearGroup:'6th',schoolId:'other',theme:'light',sidebarMode:'expanded',studyPreferences:{}}
};
// Typed working for questions 1 to 3 and a pen line on question 2.
const realPages=!!process.env.STUDY_PAPERS_DIR;
const at=realPages?['pdf-4','pdf-6','pdf-8']:['pdf-1','pdf-2','pdf-3'];
const answers={pageOrder:Array.from({length:docs.pages},(_,i)=>'pdf-'+(i+1)),
 boxes:at.map((page,i)=>({id:'box'+i,type:'text',page,x:14,y:realPages?40:40,w:60,value:['f\'(x) = 3x^2 + 2 using the power rule','x = -3 because 2x = -6','area = 8 pi'][i],auto:false})),
 strokes:[{id:'ink',page:at[1],color:'#20202b',width:2,points:[[20,55],[30,58],[45,54],[60,60]]}]};

const reply=value=>({candidates:[{content:{parts:[{text:typeof value==='string'?value:JSON.stringify(value)}]}}]});
const marks=(max,earned,topic)=>({max,points:[{criterion:'Method',available:max-10,awarded:Math.min(max-10,earned),feedback:'The method is shown.'},{criterion:'Explanation',available:10,awarded:Math.max(0,earned-(max-10)),feedback:'Name the rule that you used.'}],summary:'Checked against the scheme.',next:'Practise explaining each step.',mistakeType:'analysis',topic,cards:earned<max?[{front:'What must the explanation in part (b) name?',back:'The rule used.'}]:[]});

let browser,server;
const errors=[];
try{
 process.env.SITE_VARIANT='lc';process.env.STUDY_PARITY_SHELL='1';process.env.STUDY_DESIGN_PREVIEW='0';
 process.env.VITE_STUDY_STAGING_PUBLIC_KEY='sb_publishable_synthetic_cycle';
 const outDir=path.join(temporary,'lc');
 await build({logLevel:'error',build:{outDir}});
 server=await preview({logLevel:'error',build:{outDir},preview:{host:'127.0.0.1',port:0,strictPort:true}});
 const origin='http://127.0.0.1:'+server.httpServer.address().port;
 browser=await chromium.launch({executablePath:process.env.STUDY_CHROME_BIN});

 let state=fixture,revision='2026-01-01T10:00:00.123456+00:00',saves=0,failSaves=false;
 const box=(value)=>({id:'only',type:'text',page:'pdf-1',x:14,y:40,w:60,value,auto:false});
 const rows=new Map([[paperFile,{user_id:user.id,exam_file:paperFile,answers,updated_at:'2026-01-01T10:00:00.000Z'}],
  [physicsFile,typedRow(physicsFile,2,[box('The law of the lever.')])],[bankFile,typedRow(bankFile,2,[box('x = 2')])]]);
 const aiCalls=[];let aiMode='normal';const seen={};
 const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:1280,height:900}});
 await ctx.route('**/*',async route=>{
  const url=new URL(route.request().url()),method=route.request().method();
  if(url.origin===origin)return route.continue();
  const headers={'access-control-allow-origin':origin,'access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS','content-type':'application/json'};
  if(url.href===archive+'manifest.json')return route.fulfill({headers:{'access-control-allow-origin':'*','content-type':'application/json'},json:[
   {level:'lc',subjectId:'maths',subjectName:'Mathematics',year:2025,label:'Paper One / Higher Level',language:'english-version',file:paperFile,bytes:docs.paper.length},
   {level:'lc',subjectId:'maths',subjectName:'Mathematics',year:2025,label:'Marking Scheme - Higher Level',language:'english-version',file:schemeFile,bytes:docs.scheme.length},
   ...[['english','English','Paper One / Higher Level',englishFile],['english','English','Marking Scheme - Higher Level',englishScheme],['physics','Physics','Higher Level',physicsFile],['physics','Physics','Marking Scheme - Higher Level',physicsScheme]].map(([subjectId,subjectName,label,file])=>({level:'lc',subjectId,subjectName,year:2025,label,language:'english-version',file,bytes:extra[file].length}))]});
  if(url.href===archive+paperFile||url.href===archive+schemeFile)return route.fulfill({headers:{'access-control-allow-origin':'*'},contentType:'application/pdf',body:url.href===archive+schemeFile?docs.scheme:docs.paper});
  const other=Object.keys(extra).find(file=>url.href===archive+file);
  if(other)return route.fulfill({headers:{'access-control-allow-origin':'*'},contentType:'application/pdf',body:extra[other]});
  if(url.href.includes('sec-exam-papers-public@c9ed614'))return route.fulfill({headers:{'access-control-allow-origin':'*'},contentType:'application/pdf',body:sourcePdf});
  if(url.href.startsWith('https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/'))return route.continue();
  if(url.origin!==project)return route.abort();
  if(method==='OPTIONS')return route.fulfill({status:204,headers});
  if(url.pathname==='/auth/v1/user')return route.fulfill({headers,json:user});
  if(url.pathname==='/rest/v1/study_state'&&method==='GET')return route.fulfill({headers,json:[{user_id:user.id,state,updated_at:revision}]});
  if(url.pathname==='/rest/v1/rpc/save_study_state'){
   const body=route.request().postDataJSON();
   assert.equal(body.p_user_id,user.id);
   if(failSaves)return route.fulfill({status:500,headers,json:{message:'synthetic failure'}});
   if(body.p_expected_updated_at!==revision)return route.fulfill({headers,json:null});
   state=body.p_state;saves++;revision='2026-01-01T10:'+String(saves).padStart(2,'0')+':00.123456+00:00';
   return route.fulfill({headers,json:revision});
  }
  if(url.pathname==='/rest/v1/exam_paper_answers'){
   const file=(url.searchParams.get('exam_file')??'').replace(/^eq\./,'');
   if(method==='GET')return route.fulfill({headers,json:rows.has(file)?[rows.get(file)]:[]});
   const body=route.request().postDataJSON();const row={...rows.get(body.exam_file??file),...body};rows.set(row.exam_file,row);
   return route.fulfill({status:201,headers,json:[row]});
  }
  if(url.pathname==='/functions/v1/ai-chat'){
   const raw=route.request().postData()??'',payload=JSON.parse(raw);
   const system=payload.systemInstruction.parts[0].text,text=JSON.parse(payload.contents[0].parts[0].text);
   const images=payload.contents[0].parts.slice(1).map(p=>p.inlineData.data);
   aiCalls.push({system,text,images,size:raw.length,textSize:system.length+payload.contents[0].parts[0].text.length});
   if(system.startsWith('Give provisional'))return route.fulfill({headers,json:reply({score:3,total:10,feedback:'The last step is wrong. Divide 9 by 3.'})});
   if(system.startsWith('You help'))return route.fulfill({headers,json:reply({approach:['Differentiate term by term.'],mistakes:['Leaving out the constant multiplier.'],techniques:['Write the rule beside the line.']})});
   const count=seen[text.question]=(seen[text.question]??0)+1;
   if(aiMode==='limit')return route.fulfill({status:429,headers,json:{error:'limit'}});
   if(text.question==='Question 2'&&count===1)return route.fulfill({headers,json:reply('Sorry, here is some prose instead of JSON')});
   // A partial reply: the marks do not add up to the question's total.
   if(text.question==='Question 3'&&aiMode==='normal')return route.fulfill({headers,json:reply({max:30,points:[{criterion:'Area',available:10,awarded:5,feedback:'Only part of the list.'}],summary:'Cut off',next:'x',mistakeType:'other'})});
   const max=text.max??30;
   return route.fulfill({headers,json:reply(marks(max,text.question==='Question 1'?max:Math.round(max/2),text.question==='Question 3'?'Area':'Probability'))});
  }
  if(url.pathname==='/rest/v1/feature_events')return route.fulfill({status:201,headers,body:''});
  if(method==='HEAD')return route.fulfill({status:200,headers:{...headers,'content-range':'*/0','access-control-expose-headers':'Content-Range'},body:''});
  if(url.pathname.startsWith('/rest/v1/')&&method==='GET')return route.fulfill({headers,json:[]});
  return route.fulfill({status:400,headers,json:{message:'Blocked synthetic request'}});
 });
 await ctx.addInitScript(({stored,origin})=>{if(location.origin===origin&&!localStorage.getItem('studylc-react-staging-lc'))localStorage.setItem('studylc-react-staging-lc',JSON.stringify(stored));},{stored,origin});
 const page=await ctx.newPage();page.setDefaultTimeout(30000);
 page.on('pageerror',error=>errors.push(String(error)));
 page.on('dialog',dialog=>void dialog.accept());
 const shot=async(name,locator)=>{if(shots)await (locator??page).screenshot({path:path.join(shots,name+'.png'),...(locator?{}:{fullPage:true})});};

 // --- Home: what to study today, with reasons -------------------------------
 await page.goto(origin+'/');
 const today=page.getByRole('region',{name:'What should I study today?'});
 await today.waitFor();
 const homeText=await today.innerText();
 assert.match(homeText,/Retry: Mechanics/);assert.match(homeText,/Follow-up is/);
 assert.match(homeText,/Check: Probability/);assert.match(homeText,/You ticked this as done/);assert.match(homeText,/No marked answer shows it yet/);
 assert.match(homeText,/Exam in 12 days/);
 await shot('01-home-before');

 // --- Mark the whole paper --------------------------------------------------
 const openPaper=async()=>{
  await page.goto(origin+'/past-papers');
  await page.getByRole('button',{name:/Mathematics/}).first().click();
  await page.getByRole('button',{name:/^Open Mathematics 2025 Paper One/}).click();
 };
 await openPaper();
 const panel=page.getByRole('region',{name:'Marking',exact:true});
 const whole=panel.getByRole('button',{name:/^Mark whole paper/});
 await whole.waitFor({timeout:60000});
 assert.match(await whole.innerText(),/\(3 to mark\)/);
 await shot('02-panel-ready',panel);
 await whole.click();
 await panel.getByText('1 could not be marked. The others are kept; try those again.').waitFor({timeout:90000});
 const question=name=>panel.getByRole('listitem',{name,exact:true});
 assert.match(await question('Question 1').innerText(),/30 of 30 · 0 lost/);
 assert.match(await question('Question 2').innerText(),/15 of 30 · 15 lost/);
 assert.match(await question('Question 3').innerText(),/could not be checked, so no mark was recorded/);
 assert.match(await panel.getByRole('group',{name:'Estimated result'}).innerText(),/Estimate: 45 of 60 marks \(75%\)/);
 await panel.getByText(/Saved to your account/).waitFor();
 // Every request stays inside the service's limits.
 for(const call of aiCalls){assert.ok(call.size<=190000);assert.ok(call.textSize<=24000);assert.ok(call.images.reduce((n,i)=>n+i.length,0)<=150000);}
 assert.equal(aiCalls.filter(c=>c.text.question==='Question 2').length,2,'an unreadable reply is retried once');
 const q2=aiCalls.find(c=>c.text.question==='Question 2');
 assert.equal(q2.text.answers.typed[0].value,'x = -3 because 2x = -6');assert.equal(q2.text.answers.handwritten,true);assert.equal(q2.text.answers.typed.length,1,'only this question\'s answer is sent');
 assert.equal(q2.images.length,2,'the written page and the scheme are sent');
 if(shots)for(const [i,image] of q2.images.entries()){const {writeFile}=await import('node:fs/promises');await writeFile(path.join(shots,'sent-q2-'+i+'.jpg'),Buffer.from(image,'base64'));}

 let prep=state.examPrep;
 const marked=prep.attempts.filter(a=>a.markKey?.startsWith('paper:'+paperFile));
 assert.equal(marked.length,2);assert.deepEqual(marked.map(a=>a.score).sort(),[.5,1]);
 assert.equal(prep.mistakes.filter(m=>m.markKey).length,1);
 assert.match(prep.mistakes.find(m=>m.markKey).answer,/Name the rule that you used/);
 assert.equal(Object.keys(prep.markings[paperFile].results).length,2);
 assert.equal(prep.mistakes.find(m=>m.id==='old-mistake').answer,fixture.examPrep.mistakes[0].answer,'earlier records are untouched');

 // Retrying marks only the failed question; nothing is counted twice.
 aiMode='retry';const before=aiCalls.length;
 assert.match(await whole.innerText(),/\(1 to mark\)/);
 await whole.click();
 await panel.getByText('Marking finished.').waitFor({timeout:60000});
 assert.equal(aiCalls.length,before+1);
 await panel.getByText(/Saved to your account/).waitFor();
 prep=state.examPrep;
 assert.equal(prep.attempts.filter(a=>a.markKey).length,3);
 assert.equal(prep.mistakes.filter(m=>m.markKey).length,2);
 assert.equal(Object.keys(prep.markings[paperFile].results).length,3);
 await question('Question 2').getByText('Where the marks went').click();
 await shot('03-results',panel);

 // Marking the same answer again the same day replaces, never adds.
 await question('Question 2').getByRole('button',{name:'Mark again Question 2'}).click();
 await panel.getByText('Marking finished.').waitFor({timeout:60000});
 await panel.getByText(/Saved to your account/).waitFor();
 prep=state.examPrep;
 assert.equal(prep.attempts.filter(a=>a.markKey).length,3);
 assert.equal(prep.mistakes.filter(m=>m.markKey).length,2);
 assert.ok(prep.mistakes.filter(m=>m.markKey).every(m=>m.count===1));

 // A used-up limit stops the run and keeps earlier results.
 aiMode='limit';
 await question('Question 1').getByRole('button',{name:'Mark again Question 1'}).click();
 await panel.getByText(/The hourly AI limit is used up/).waitFor();
 assert.match(await question('Question 1').innerText(),/30 of 30/);
 aiMode='retry';

 // Help uses only the scheme: no answer is sent.
 await question('Question 1').getByRole('button',{name:'Help with Question 1'}).click();
 await question('Question 1').getByRole('group',{name:'Help for Question 1'}).waitFor();
 const helpCall=aiCalls.at(-1);
 assert.deepEqual(Object.keys(helpCall.text).sort(),['paper','question','questionText','scheme','subject']);
 assert.equal(JSON.stringify(helpCall.text).includes('using the power rule'),false);
 await shot('04-help',question('Question 1'));

 // Suggested flashcards go into the existing flashcard library, once.
 const add=question('Question 2').getByRole('button',{name:/Add this flashcard/});
 await add.click();
 await panel.getByText(/added to your Exam mistake review deck/).waitFor();
 const deck=state.flashcardDecks.find(d=>d.examPrepMistakes);
 assert.equal(deck.subjectId,'s-maths');assert.equal(deck.cards.length,1);assert.equal(deck.isPrivate,true);
 await add.click();
 await panel.getByText(/No cards were added/).waitFor();
 assert.equal(state.flashcardDecks.find(d=>d.examPrepMistakes).cards.length,1);

 // A failed account save keeps the marks on the device and can be retried.
 failSaves=true;
 await question('Question 3').getByRole('button',{name:'Mark again Question 3'}).click();
 await panel.getByText(/saving to your account failed/).waitFor({timeout:60000});
 assert.match(await question('Question 3').innerText(),/15 of 30/);
 failSaves=false;

 // Reloading shows the saved results again.
 await openPaper();
 await panel.getByRole('group',{name:'Estimated result'}).waitFor({timeout:60000});
 assert.match(await panel.getByRole('group',{name:'Estimated result'}).innerText(),/Estimate: 60 of 90 marks/);

 // --- Phone width and dark mode ---------------------------------------------
 await page.setViewportSize({width:375,height:760});
 await shot('05-phone-panel',panel);
 assert.ok(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'the marking panel fits a phone');
 state={...state,settings:{...state.settings,theme:'dark'}};
 await openPaper();
 await panel.getByRole('group',{name:'Estimated result'}).waitFor({timeout:60000});
 await shot('06-phone-dark-panel',panel);
 await page.goto(origin+'/');await today.waitFor();
 await shot('07-phone-dark-home',today);
 assert.ok(await today.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'the recommendation card fits a phone');

 // --- Follow-ups and the recommendation respond -----------------------------
 await page.setViewportSize({width:1280,height:900});
 await page.goto(origin+'/study?section=mistakes');
 const old=page.locator('details').filter({hasText:'conservation of momentum'});
 await old.locator('summary').click();
 assert.match(await old.innerText(),/Retry due/);
 await old.getByRole('button',{name:'I can do this now'}).click();
 await page.getByText('Saved. The next retry is further off.').waitFor();
 const followed=state.examPrep.mistakes.find(m=>m.id==='old-mistake');
 assert.equal(followed.step,1);assert.equal(followed.due,day(3));
 await shot('08-mistakes');
 await page.goto(origin+'/');await today.waitFor();
 const after=await today.innerText();
 assert.doesNotMatch(after,/Retry: Mechanics/,'a completed follow-up leaves today\'s list');
 await shot('09-home-after');
 await today.getByRole('button',{name:'Plan a session'}).click();
 await page.getByRole('heading',{name:'What should I study today?'}).last().waitFor();
 await shot('10-plan-a-session');

 // --- Topic bank: a checked score becomes study evidence once ----------------
 await page.goto(origin+'/past-papers?section=questions&subject=maths&topic='+encodeURIComponent(bankTopic));
 await page.getByRole('button',{name:'Answer online'}).first().click();
 const markBank=page.getByRole('button',{name:'Mark with AI'});
 await page.getByRole('textbox',{name:/answer box 1/i}).first().waitFor({timeout:60000});
 const slots=Object.keys(state.examPrep.markings).length,had=state.examPrep.attempts.length;
 // Marking is dropped if the draft changes, so let the answer fields settle.
 await page.getByText(/Automatically detected|cover the detected fields/).first().waitFor({timeout:60000});
 await markBank.click();
 await page.getByText('3 / 10 — The last step is wrong. Divide 9 by 3.').waitFor({timeout:60000});
 await page.getByText('Saved to your records.').waitFor();
 assert.equal(state.examPrep.attempts.length,had+1);
 assert.equal(state.examPrep.attempts.at(-1).score,.3);
 assert.ok(state.examPrep.mistakes.some(m=>m.markKey==='paper:bank:'+bankId+'#'+bankId&&m.topic===bankTopics[0]));
 assert.equal(Object.keys(state.examPrep.markings).length,slots,'bank marks take no marked-paper slot');
 await markBank.click();
 await page.getByText('Saved to your records.').waitFor({timeout:60000});
 assert.equal(state.examPrep.attempts.length,had+1,'marking again the same day replaces');
 await shot('11-bank');

 // --- Cannot be marked: nothing is sent --------------------------------------
 const asked=aiCalls.length;
 const open=async(subject,label)=>{
  await page.goto(origin+'/past-papers');
  await page.getByRole('button',{name:new RegExp(subject)}).first().click();
  await page.getByRole('button',{name:new RegExp('^Open '+subject+' 2025 '+label)}).click();
 };
 await open('English','Paper One');
 await panel.getByText(/it is switched off for English/).waitFor();
 assert.equal(await panel.getByRole('button').count(),0);
 await shot('12-english',panel);
 await open('Physics','Higher Level');
 await panel.getByText(/cannot be divided question by question/).waitFor({timeout:60000});
 assert.ok(await panel.getByRole('button',{name:'Mark Question 1'}).isDisabled());
 assert.ok(await panel.getByRole('button',{name:'Help with Question 1'}).isDisabled());
 assert.equal(aiCalls.length,asked);
 await shot('13-unsplittable',panel);

 assert.deepEqual(errors,[]);
 console.log('study cycle browser test passed: '+aiCalls.length+' AI calls, '+saves+' account saves'+(realPages?', real papers':', synthetic papers'));
}finally{
 await browser?.close();
 await new Promise(resolve=>server?server.httpServer.close(resolve):resolve());
 await rm(temporary,{recursive:true,force:true});
}
