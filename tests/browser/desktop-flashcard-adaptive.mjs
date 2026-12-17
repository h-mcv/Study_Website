import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {createServer} from 'vite';

const mobile=process.env.STUDY_TEST_MOBILE==='1';
const suit=process.env.SITE_VARIANT==='jc'?'jc':'lc';
const entry=mobile?'/mobile/':'/flashcards';
const now=new Date('2026-12-13T10:00:00Z');
const project='https://qsvttqhjbrxoqynwvqwt.supabase.co';
const user={id:'88a77c20-9564-4a60-9127-c403a26f0bcb',aud:'authenticated',role:'authenticated',
 email:'fixture@example.test',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
const expires=now.getTime()/1000+3600;
const access=[{alg:'HS256',typ:'JWT'},{sub:user.id,aud:'authenticated',exp:expires}]
 .map(part=>Buffer.from(JSON.stringify(part)).toString('base64url')).join('.')+'.synthetic';
const stored={access_token:access,refresh_token:'synthetic',token_type:'bearer',expires_in:3600,expires_at:expires,user};
let revision='2026-12-12T10:00:00.123400+00:00',writes=0;
const base=JSON.parse(await readFile(new URL('../fixtures/legacy-flashcard-state.json',import.meta.url),'utf8'));
const question={id:'fixture-objective',type:'mcq',question:'What is two plus two?',answer:'Four',
 choices:['One','Two','Four','Six'],rationale:'Adding two more to two makes four.',dimension:'recall',
 sourceRefs:[{deckId:'fixture-deck',cardId:'fixture-card-1'}],dueAt:now.getTime()-2000,lastReviewed:now.getTime()-86400000};
const originalState={
 settings:{...base.settings,firstName:'Synthetic',sidebarMode:'expanded',theme:'light',tourVersion:3,studyEngineDisabled:true,yearGroup:suit==='jc'?'3rd':'6th',graduationYear:2027,schoolId:'other'},
 subjects:[{...base.subjects[0],active:true}],
 tasks:[{id:'independent-task',title:'Keep this independent fixture'}],
 flashcardDecks:[{...base.flashcardDecks[0],isPrivate:true,aiQuiz:{questions:[question]}}],
 flashcardLearning:{version:2,savedSessions:[],reviewHistory:[],sessions:[]},
};
let state=structuredClone(originalState);
const modeLabels=['Mixed adaptive practice','Definitions focus','Diagram focus','Lists and timelines','Multiple choice only','Written answers'];
const evidence=process.env.STUDY_CAPTURE;
if(evidence)await mkdir(evidence,{recursive:true});
const reference=process.env.STUDY_REFERENCE_ORIGIN?new URL(process.env.STUDY_REFERENCE_ORIGIN):null;
if(reference&&(reference.protocol!=='http:'||reference.hostname!=='127.0.0.1'||reference.pathname!=='/'||reference.username||reference.password))throw new Error('Use an HTTP loopback reference origin.');
process.env.SITE_VARIANT=suit;
process.env.STUDY_PARITY_SHELL='1';
process.env.VITE_STUDY_STAGING_PUBLIC_KEY='sb_publishable_synthetic_desktop_flashcards';
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,strictPort:true}});
let browser;

async function shot(page,name){
 if(!mobile)await page.mouse.move(1100,105);
 if(evidence)await page.screenshot({path:join(evidence,name+'.png'),animations:'disabled'});
}
async function configure(origin,isOriginal=false){
 const context=await browser.newContext({serviceWorkers:'block',viewport:mobile?{width:390,height:844}:{width:1280,height:900},hasTouch:mobile,timezoneId:'Europe/Dublin',locale:'en-IE',colorScheme:'light'});
 await context.routeWebSocket('**/*',ws=>ws.close());
 await context.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url()),method=request.method();
  if(url.origin===origin&&method==='GET')return route.continue();
  if(isOriginal&&url.host==='cdn.jsdelivr.net'&&url.pathname.endsWith('/supabase.js'))return route.fulfill({contentType:'application/javascript',body:`
   const make=table=>{
    const query={maybeSingle:async()=>({data:table==='study_state'?window.syntheticStudyRow:null,error:null}),
     then:(...args)=>Promise.resolve({data:[],error:null,count:0}).then(...args)};
    for(const key of ['select','eq','neq','in','not','order','limit','gte','is','or','insert','upsert'])query[key]=()=>query;
    return query;
   };
   window.supabase={createClient:()=>({from:make,auth:{
    onAuthStateChange:callback=>{queueMicrotask(()=>callback('INITIAL_SESSION',window.syntheticStudySession));return {data:{subscription:{unsubscribe(){}}}};},
    getSession:async()=>({data:{session:window.syntheticStudySession}})
   },rpc:async()=>({data:null,error:null})})};`});
  if(isOriginal||url.origin!==project)return route.abort();
  const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'GET,POST,OPTIONS',
   'access-control-allow-headers':'*','content-type':'application/json'};
  if(method==='OPTIONS')return route.fulfill({status:204,headers});
  if(method==='GET'&&url.pathname==='/auth/v1/user')return route.fulfill({headers,json:user});
  if(method==='GET'&&url.pathname==='/rest/v1/study_state'){
   assert.equal(url.searchParams.get('user_id'),'eq.'+user.id);
   return route.fulfill({headers,json:[{user_id:user.id,state,updated_at:revision}]});
  }
  if(method==='POST'&&url.pathname==='/rest/v1/rpc/save_study_state'){
   const body=request.postDataJSON();
   assert.equal(body.p_user_id,user.id);
   assert.equal(body.p_expected_updated_at,revision);
   assert.deepEqual(body.p_state.tasks,originalState.tasks);
   state=body.p_state;
   revision='2026-12-12T10:00:00.'+String(123400+(++writes))+'+00:00';
   return route.fulfill({headers,json:revision});
  }
  if(method==='POST'&&url.pathname==='/rest/v1/feature_events')return route.fulfill({status:201,headers,body:''});
  if(method==='GET'&&url.pathname.startsWith('/rest/v1/'))return route.fulfill({headers,json:[]});
  return route.abort();
 });
 await context.addInitScript(({data,isOriginal,original,revision,suit})=>{
  if(isOriginal){
   window.syntheticStudyRow={state:original,updated_at:revision};
   window.syntheticStudySession=data;
   localStorage.setItem('simple-study-v1',JSON.stringify(original));
   localStorage.setItem('simple-study-v1:userId',data.user.id);
   localStorage.setItem('simple-study-v1:updatedAt',String(Date.parse(revision)));
   localStorage.setItem('simple-study-v1:cloudRevision',revision);
  }else localStorage.setItem('studylc-react-staging-'+suit,JSON.stringify(data));
 },{data:stored,isOriginal,original:originalState,revision,suit});
 const page=await context.newPage();
 await page.clock.setFixedTime(now);
 page.setDefaultTimeout(7500);
 return {context,page};
}

async function assertModes(dialog){
 assert.deepEqual(await dialog.getByRole('button').filter({hasText:new RegExp(modeLabels.join('|'))}).evaluateAll(matches=>
  matches.map(button=>button.querySelector('strong').textContent.trim().replace(/^\S+\s/,''))
 ),modeLabels);
 await dialog.getByText('Saved learning objectives:',{exact:false}).waitFor();
}

const legacySession={id:'fixture-legacy-session',reviewSessionId:'fixture-legacy-session',scopeDeckIds:['fixture-deck'],
 scopeKind:'deck',scopeLabel:'Fixture Arithmetic',typeMode:'mcq',status:'paused',stage:'first-pass',round:1,
 startedAt:now.getTime(),updatedAt:now.getTime(),totalAnswered:0,queueIds:[question.id],retryQueueIds:[],index:0,pendingAnswer:'',currentResult:null};
let originalPanel;
try{
 await server.listen();
 const origin='http://127.0.0.1:'+server.httpServer.address().port;
 browser=await chromium.launch({executablePath:process.env.STUDY_CHROME_BIN});
 if(reference){
  originalState.flashcardLearning.savedSessions=[legacySession];
  const {context,page}=await configure(reference.origin,true);
  await page.goto(reference.origin+(mobile?'/mobile/':'/'),{waitUntil:'domcontentloaded'});
  if(!mobile)await page.locator('[data-action=view][data-view=flashcards]').first().click();
  await shot(page,'original-library');
  await page.locator('[data-action=open-flashcard-deck][data-deck=fixture-deck]').first().click();
  await shot(page,'original-deck');
  if(!mobile){
   await page.locator('[data-action=flashcard-start-clickthrough]').first().click();
   await page.locator('#fc-card').waitFor();
   await shot(page,'original-flip-front');
   await page.locator('#fc-card').click();
   await page.locator('#fc-card.flipped').waitFor();
   await shot(page,'original-flip-back');
   await page.locator('[data-action=flashcard-exit-session]').first().click();
  }
  await page.locator('[data-action=open-flashcard-adaptive-choice]').first().click();
  const chooser=page.getByRole('dialog',{name:'AI practice — Fixture Arithmetic',exact:true});
  await assertModes(chooser);
  await shot(page,'original-adaptive-choice');
  await chooser.getByRole('button',{name:'Cancel',exact:true}).click();
  await page.locator('[data-action=flashcards-back-to-topics]').click();
  await page.locator('[data-action=flashcard-resume-adaptive]').first().click();
  await page.getByText(question.question,{exact:true}).waitFor();
  originalPanel=await page.locator('.fc-adaptive-panel').boundingBox();
  await shot(page,'original-adaptive-question');
  await page.locator('[data-action=flashcard-adaptive-select][data-choice-index="2"]').click();
  await page.getByText('100%',{exact:true}).waitFor();
  await shot(page,'original-adaptive-feedback');
  await context.close();
 }

 const {context,page}=await configure(origin);
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(origin+entry);
 await page.locator('.fc-deck').getByText('Fixture Arithmetic',{exact:true}).waitFor();
 await shot(page,'candidate-library');
 await page.getByRole('button',{name:/Study all subjects/}).click();
 const all=page.getByRole('dialog',{name:'AI practice — All subjects',exact:true});
 await assertModes(all);
 await all.getByRole('button',{name:'Cancel',exact:true}).click();
 if(mobile)await page.getByRole('group',{name:'Filter decks by subject'}).getByRole('button',{name:'Mathematics',exact:true}).click();
 else await page.goto(origin+'/flashcards?subject=fixture-maths');
 await page.getByRole('button',{name:/Study all Mathematics/}).click();
 const subject=page.getByRole('dialog',{name:'AI practice — Mathematics',exact:true});
 await assertModes(subject);
 await subject.press('Escape');
 await subject.waitFor({state:'detached'});
 await page.locator('.fc-deck').getByText('Fixture Arithmetic',{exact:true}).click();
 await shot(page,'candidate-deck');
 if(!mobile){
  await page.getByRole('button',{name:/Flip through/}).click();
  const face=page.getByRole('button',{name:'Flip card',exact:true});
  await face.waitFor();
  await shot(page,'candidate-flip-front');
  await page.locator('body').evaluate(body=>{if(document.activeElement instanceof HTMLElement)document.activeElement.blur();body.focus();});
  await page.keyboard.press('Space');
  await page.locator('.fc-legacy-card.flipped').waitFor();
  await page.locator('.fc-legacy-face.back').getByText('Four',{exact:true}).waitFor();
  await shot(page,'candidate-flip-back');
  await page.keyboard.press('ArrowRight');
  await page.locator('.fc-legacy-face.front').getByText('Three plus three',{exact:true}).waitFor();
  assert.equal(await face.getAttribute('aria-pressed'),'false');
  await page.keyboard.press('ArrowLeft');
  await page.locator('.fc-legacy-face.front').getByText('Two plus two',{exact:true}).waitFor();
  await face.click();
  await page.locator('.fc-legacy-card.flipped').waitFor();
  await page.getByRole('button',{name:'Exit',exact:true}).click();
  await page.getByRole('button',{name:/Flip through/}).waitFor();
  assert.equal(writes,0,'Flip-through is read only');
 }
 await page.getByRole('button',{name:/Test yourself/}).click();
 const chooser=page.getByRole('dialog',{name:'AI practice — Fixture Arithmetic',exact:true});
 await assertModes(chooser);
 await shot(page,'candidate-adaptive-choice');
 assert.equal(writes,0);
 await chooser.getByRole('button',{name:/Multiple choice only/}).click();
 await page.getByRole('heading',{name:question.question,exact:true}).waitFor();
 await shot(page,'candidate-adaptive-question');
 if(originalPanel&&!mobile){
  const panel=await page.locator('.fc-adaptive-panel').boundingBox();
  assert.ok(panel);
  for(const key of ['x','y','width','height'])assert.ok(Math.abs(panel[key]-originalPanel[key])<=2,key+': original '+originalPanel[key]+', candidate '+panel[key]);
 }
 assert.equal(state.flashcardLearning.savedSessions[0].typeMode,'mcq');
 assert.equal(state.flashcardLearning.savedSessions[0].queueIds[0],question.id);
 await page.getByRole('button',{name:'Four',exact:true}).click();
 await page.getByText('100%',{exact:true}).waitFor();
 await shot(page,'candidate-adaptive-feedback');
 assert.equal(state.flashcardLearning.reviewHistory.length,1);
 const id=state.flashcardLearning.savedSessions[0].id;
 await page.getByRole('button',{name:'Pause and save session',exact:true}).click();
 const resume=page.getByRole('region',{name:'Continue studying'});
 await resume.getByRole('button',{name:'Resume',exact:true}).waitFor();
 assert.equal(state.flashcardLearning.savedSessions[0].id,id);
 assert.equal(state.flashcardLearning.savedSessions[0].status,'paused');
 await page.reload();
 await resume.getByRole('button',{name:'Resume',exact:true}).click();
 await page.getByText('100%',{exact:true}).waitFor();
 assert.equal(state.flashcardLearning.reviewHistory.length,1);
 await page.getByRole('button',{name:'Pause and save session',exact:true}).click();
 page.once('dialog',dialog=>void dialog.accept());
 await resume.getByRole('button',{name:'Discard',exact:true}).click();
 await resume.waitFor({state:'detached'});
 assert.equal(state.flashcardLearning.savedSessions.length,0);
 assert.equal(state.flashcardLearning.sessions[0].status,'discarded');
 assert.equal(state.flashcardLearning.reviewHistory.length,1);
 assert.deepEqual(errors,[]);
 await context.close();

 state=structuredClone(originalState);
 const timeline={...question,id:'fixture-timeline',type:'timeline',question:'Put the steps in order.',
  answer:JSON.stringify(['Read the problem','Calculate the result','Check the answer']),
  taskData:{timelineItems:['Read the problem','Calculate the result','Check the answer']},sourceRefs:[{deckId:'fixture-deck',cardId:'fixture-card-2'}]};
 state.flashcardDecks[0].aiQuiz.questions.push(timeline);
 state.flashcardLearning.savedSessions=[{...legacySession,typeMode:'mixed'}];
 const restored=await configure(origin);
 await restored.page.goto(origin+entry);
 await restored.page.getByRole('region',{name:'Continue studying'}).getByRole('button',{name:'Resume',exact:true}).click();
 await restored.page.getByRole('button',{name:'Four',exact:true}).click();
 await restored.page.getByRole('button',{name:/Next question/}).click();
 await restored.page.getByRole('heading',{name:timeline.question,exact:true}).waitFor();
 const timelineList=restored.page.getByRole('list',{name:'Timeline order',exact:true});
 const sequence=()=>timelineList.locator('strong').allTextContents();
 const before=await sequence();
 await timelineList.getByRole('button',{name:'Move '+before[1]+' up',exact:true}).click();
 assert.deepEqual(await sequence(),[before[1],before[0],before[2]]);
 await restored.page.getByRole('button',{name:'Pause and save session',exact:true}).click();
 await restored.page.getByRole('region',{name:'Continue studying'}).getByRole('button',{name:'Resume',exact:true}).waitFor();
 assert.equal(state.flashcardLearning.savedSessions[0].id,legacySession.id);
 assert.deepEqual(state.flashcardLearning.savedSessions[0].timelineOrder,[before[1],before[0],before[2]]);
 await restored.page.reload();
 await restored.page.getByRole('region',{name:'Continue studying'}).getByRole('button',{name:'Resume',exact:true}).click();
 await timelineList.waitFor();
 assert.deepEqual(await sequence(),[before[1],before[0],before[2]]);
 await restored.context.close();

 state=structuredClone(originalState);
 const modelLine={id:'axis',t:'line',x1:80,y1:520,x2:900,y2:520,color:'#2356a8',sw:4};
 Object.assign(state.flashcardDecks[0].cards[0],{type:'graph',data:{board:{shapes:[modelLine]},notes:'Include the axes.'}});
 const diagram={...question,id:'fixture-diagram',type:'diagram_draw',question:'Sketch the axes.',answer:'Draw two perpendicular axes.'};
 state.flashcardDecks[0].aiQuiz.questions=[diagram];
 state.flashcardLearning.savedSessions=[];
 const drawing=await configure(origin);
 await drawing.page.goto(origin+entry);
 await drawing.page.locator('.fc-deck').getByText('Fixture Arithmetic',{exact:true}).click();
 await drawing.page.getByRole('button',{name:/Test yourself/}).click();
 await drawing.page.getByRole('button',{name:/Diagram focus/}).click();
 await drawing.page.getByRole('heading',{name:diagram.question,exact:true}).waitFor();
 await drawing.page.getByRole('button',{name:/Open drawing board/}).click();
 const board=drawing.page.getByRole('dialog',{name:'Drawing board',exact:true});
 await board.getByRole('button',{name:'Add axes',exact:true}).click();
 await board.getByRole('button',{name:'Use drawing',exact:true}).click();
 await board.waitFor({state:'detached'});
 assert.equal(state.flashcardLearning.savedSessions[0].diagramAnswerBoard.shapes.length,2);
 assert.deepEqual(state.flashcardDecks[0].cards[0].data.board.shapes,[modelLine]);
 await drawing.page.getByRole('button',{name:'Pause and save session',exact:true}).click();
 await drawing.page.reload();
 await drawing.page.getByRole('region',{name:'Continue studying'}).getByRole('button',{name:'Resume',exact:true}).click();
 await drawing.page.getByRole('button',{name:/Edit drawing/}).click();
 await board.getByRole('button',{name:'Add axes',exact:true}).click();
 await board.getByRole('button',{name:'Cancel',exact:true}).click();
 await board.waitFor({state:'detached'});
 assert.equal(state.flashcardLearning.savedSessions[0].diagramAnswerBoard.shapes.length,2);
 await drawing.context.close();
 console.log(suit.toUpperCase()+' '+(mobile?'mobile':'desktop')+' adaptive flashcards verified with synthetic transport. Launch, grading, pause, reload, resume, discard, legacy continuation, timeline order and drawing checkpoint passed.');
}finally{
 await browser?.close();
 await server.close();
}
