import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {chromium} from 'playwright';
import {build,preview} from 'vite';
import sites from '../../config/site-variants.json' with {type:'json'};
const production=process.env.STUDY_TEST_PRODUCTION_PARITY==='1';
const temporary=await mkdtemp(path.join(os.tmpdir(),'study-parity-shell-'));
const project=production?'https://rlwfxvnwekkyfslxltus.supabase.co':'https://qsvttqhjbrxoqynwvqwt.supabase.co';
const revision='2026-01-01T10:00:00.123456+00:00';
const user={id:'88a77c20-9564-4a60-9127-c403a26f0bcb',aud:'authenticated',role:'authenticated',email:'synthetic@example.test',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
const exp=Math.floor(Date.now()/1000)+3600;
const token=[{alg:'HS256',typ:'JWT'},{sub:user.id,aud:'authenticated',role:'authenticated',exp}].map(v=>Buffer.from(JSON.stringify(v)).toString('base64url')).join('.')+'.synthetic-signature';
const stored={access_token:token,refresh_token:'synthetic-refresh-token',token_type:'bearer',expires_in:3600,expires_at:exp,user};
const base=JSON.parse(await readFile(new URL('../fixtures/legacy-flashcard-state.json',import.meta.url),'utf8'));
const snapshot={...base,settings:{...base.settings,firstName:'Aoife',yearGroup:'6th',schoolId:'other',theme:'light',sidebarMode:'expanded'},events:[{id:'class',name:'Maths class',type:'class',subjectId:'fixture-maths',color:'#335CFF',slots:[{id:'slot',days:[0],start:'09:00',end:'10:00'}]},{id:'fixture-exam-study',name:'Synthetic supervised study',type:'study',studyKind:'supervised',skippable:false,inSchool:true,examPeriodId:'exam-schedule',date:'2099-06-02',slots:[{id:'exam-study-slot',days:[],start:'13:00',end:'14:30'}]}],tasks:[],holidays:[],caoCourses:[{id:'course-one',code:'TR032',name:'Synthetic engineering choice',lastYearPoints:550,notes:'Fixture only',order:0},{id:'course-two',code:'DN150',name:'Synthetic second choice',lastYearPoints:530,notes:'',order:1}],exams:[
 {id:'future-test',assessmentType:'test',name:'Synthetic upcoming test',start:'2099-01-15',end:'2099-01-15',sittings:[{subjectId:'fixture-maths',subjectName:'Mathematics',date:'2099-01-15',time:'09:00',end:'10:00'}]},
 {id:'past-test',assessmentType:'test',name:'Synthetic waiting test',start:'2020-01-15',end:'2020-01-15',sittings:[{subjectId:'fixture-maths',subjectName:'Mathematics',date:'2020-01-15',time:'09:00',end:'10:00'}]},
 {id:'graded-test',assessmentType:'test',name:'Synthetic completed test',start:'2020-01-12',end:'2020-01-12',sittings:[{subjectId:'fixture-maths',subjectName:'Mathematics',date:'2020-01-12',time:'09:00',end:'10:00',result:{markingType:'letter',letter:'A',percent:90}}]},
 {id:'exam-schedule',assessmentType:'exam',kind:'mock',name:'Synthetic exam schedule',start:'2099-06-01',end:'2099-06-12',sittings:[{subjectId:'fixture-maths',subjectName:'Mathematics',date:'2099-06-01',time:'09:30',end:'11:30'}]}
 ]};
let browser,server;
try{
 browser=await chromium.launch({executablePath:process.env.STUDY_CHROME_BIN});
 for(const variant of ['lc','jc']){
  process.env.SITE_VARIANT=variant;
  process.env.STUDY_PARITY_SHELL='1';
  process.env.VITE_STUDY_STAGING_PUBLIC_KEY=production?'':'sb_publishable_synthetic_parity';
  if(production){
   process.env.STUDY_REACT_PRODUCTION_CANDIDATE='1';
   process.env.STUDY_REACT_RELEASE_BUILD='1';
   process.env.STUDY_REACT_PRODUCTION_PUBLIC_KEY='sb_publishable_synthetic_candidate';
  }
  process.env.STUDY_DESIGN_PREVIEW='0';
  const outDir=path.join(temporary,variant);
  await build({logLevel:'error',build:{outDir}});
  delete process.env.STUDY_REACT_PRODUCTION_CANDIDATE;
  delete process.env.STUDY_REACT_RELEASE_BUILD;
  delete process.env.STUDY_REACT_PRODUCTION_PUBLIC_KEY;
  server=await preview({logLevel:'error',build:{outDir},preview:{host:'127.0.0.1',port:0,strictPort:true}});
  const local='http://127.0.0.1:'+server.httpServer.address().port;
  const origin=production?sites[variant].origin:local;
  const brand=variant==='lc'?'StudyLC':'StudyJC';
  const errors=[],writes=[];
  async function context(signedIn){
   const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:1280,height:900}});
   await ctx.route('**/*',async route=>{
    const url=new URL(route.request().url()),method=route.request().method();
    if(url.origin===origin){
     if(!production)return route.continue();
     // Canonical-origin simulation: serve only local compiled files, never contact production.
     const response=await fetch(local+url.pathname+url.search,{redirect:'manual'});
     const headers=Object.fromEntries(response.headers);delete headers['content-encoding'];delete headers['content-length'];
     return route.fulfill({status:response.status,headers,body:Buffer.from(await response.arrayBuffer())});
    }
    if(url.href==='https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/manifest.json'&&method==='GET'){
      const archive=['lc','jc'].flatMap(level=>['mathematics','english'].flatMap(subjectId=>[2025,2024].flatMap(year=>{
        const subjectName=subjectId==='mathematics'?'Mathematics':'English',root=level+'/'+subjectId+'/'+year+'/';
        return [{level,subjectId,subjectName,year,label:'Higher Level Paper 1',language:'english',file:root+'paper.pdf',markingSchemeFile:root+'marking-scheme.pdf',bytes:1000},{level,subjectId,subjectName,year,label:'Higher Level Paper 1 Marking Scheme',language:'english',file:root+'marking-scheme.pdf',bytes:1000}];
      })));
      return route.fulfill({headers:{'access-control-allow-origin':origin,'content-type':'application/json'},json:archive});
    }
    // Completely synthetic document and renderer, intercepted by Playwright.
    if(url.href.startsWith('https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/')&&url.pathname.endsWith('.pdf')){
      return route.fulfill({headers:{'access-control-allow-origin':'*'},contentType:'application/pdf',body:'%PDF-1.7\\nSynthetic fixture'});
    }
    if(url.href==='https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/pdf.min.mjs'){
      return route.fulfill({headers:{'access-control-allow-origin':'*'},contentType:'application/javascript',body:`
        export const GlobalWorkerOptions={};
        export const OPS={constructPath:91,rectangle:19,moveTo:13,lineTo:14,curveTo:15,curveTo2:16,curveTo3:17,closePath:18,stroke:20,closeStroke:21,fill:22,eoFill:23,fillStroke:24,eoFillStroke:25,closeFillStroke:26,closeEOFillStroke:27,endPath:28,clip:29,eoClip:30};
        export function getDocument(options){
          if(options.data[0]!==37)throw Error('Missing fixture header');
          const document={numPages:2,async getPage(number){return {getViewport({scale}){return {width:600*scale,height:800*scale,scale,transform:[1,0,0,1,0,0],convertToViewportPoint(x,y){return [x,y];}};},async getOperatorList(){return number===2?{fnArray:[91,20,91,20],argsArray:[[[19],[100,100,200,80]],[],[[19],[350,100,20,20]],[]]}:{fnArray:[],argsArray:[]};},async getTextContent(){return {items:[]};},render({canvas}){const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='black';ctx.fillText('Fixture page '+number,20,20);return {promise:Promise.resolve(),cancel(){}};},cleanup(){}};},async destroy(){}};
          return {promise:Promise.resolve(document),async destroy(){}};
        }`
      });
    }
    if(url.origin!==project)return route.abort();
    const headers={'access-control-allow-origin':origin,'access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS','content-type':'application/json'};
    if(method==='OPTIONS')return route.fulfill({status:204,headers});
    if(url.pathname==='/auth/v1/user'&&signedIn)return route.fulfill({headers,json:user});
    if(url.pathname==='/rest/v1/study_state'&&signedIn){assert.equal(url.searchParams.get('user_id'),'eq.'+user.id);return route.fulfill({headers,json:[{user_id:user.id,state:snapshot,updated_at:'2026-01-01T10:00:00.123456+00:00'}]});}
    if(url.pathname==='/rest/v1/announcements')return route.fulfill({headers,json:[]});
    if(url.pathname==='/rest/v1/feature_events'&&method==='POST')return route.fulfill({status:201,headers,body:''});
    // This RPC is a read, despite PostgREST using POST for its transport.
    if(url.pathname==='/rest/v1/rpc/study_game_leaderboard'&&method==='POST'&&signedIn){
      return route.fulfill({headers,json:{ownerId:user.id,gameId:'tictactoe',visible:true,revision:'synthetic-revision',entries:[],ownRank:null,ownScore:null}});
    }
    // All room and score data below are fabricated browser fixtures.
    const demoRoom='33333333-3333-4333-8333-333333333333',demoMember='22222222-2222-4222-8222-222222222222';
    if(signedIn&&method==='GET'&&url.pathname==='/rest/v1/chat_messages'){
      if(url.searchParams.get('select')==='id::text,room_id,user_id')return route.fulfill({headers,json:[{id:'100',room_id:demoRoom,user_id:demoMember}]});
      assert.equal(url.searchParams.get('room_id'),'eq.'+demoRoom);
      return route.fulfill({headers,json:[{id:'100',room_id:demoRoom,user_id:demoMember,author_name:'Fixture classmate',body:'Hello @[Aoife]',created_at:'2026-01-01T10:00:00Z',image_path:null}]});
    }
    if(signedIn&&method==='GET'&&url.pathname==='/rest/v1/chat_rooms')return route.fulfill({headers,json:[{id:demoRoom,name:'Synthetic study room',is_global:false,is_dm:false,auto_key:null,created_by:demoMember}]});
    if(signedIn&&method==='GET'&&url.pathname==='/rest/v1/chat_room_members'){
      assert.equal(url.searchParams.get('room_id'),'eq.'+demoRoom);
      return route.fulfill({headers,json:url.searchParams.has('user_id')?[{room_id:demoRoom,user_id:user.id}]:[{room_id:demoRoom,user_id:user.id,member_name:'Fixture student'},{room_id:demoRoom,user_id:demoMember,member_name:'Fixture classmate'}]});
    }
    if(signedIn&&method==='GET'&&url.pathname==='/rest/v1/user_public_stats'){
      assert.equal(url.searchParams.get('user_id'),'in.('+user.id+','+demoMember+')');
      return route.fulfill({headers,json:[{user_id:demoMember,memory_points:42,streak_days:3,cards_reviewed_total:7}]});
    }
    if(url.pathname.startsWith('/rest/v1/')&&method==='GET')return route.fulfill({headers,json:[]});
    writes.push(url.pathname);return route.fulfill({status:400,headers,json:{message:'Blocked synthetic request'}});
   });
   if(signedIn)await ctx.addInitScript(({key,stored,origin,production,snapshot,revision})=>{
    if(location.origin!==origin)return;
    localStorage.setItem(key,JSON.stringify(stored));
    if(production){
     localStorage.setItem('simple-study-v1',JSON.stringify(snapshot));
     localStorage.setItem('simple-study-v1:userId',stored.user.id);
     localStorage.setItem('simple-study-v1:updatedAt',String(Date.parse(revision)));
     localStorage.setItem('simple-study-v1:cloudRevision',revision);
     localStorage.setItem('simple-study-v1:dirty','0');
    }
   },{key:production?'sb-rlwfxvnwekkyfslxltus-auth-token':'studylc-react-staging-'+variant,stored,origin,production,snapshot,revision});
   const page=await ctx.newPage();page.setDefaultTimeout(15000);page.on('pageerror',err=>errors.push(String(err)));return {ctx,page};
  }
  const guest=await context(false);
  await guest.page.goto(origin);
  await guest.page.getByRole('heading',{name:'Study smarter, not just harder.'}).waitFor();
  assert.equal(await guest.page.locator('.landing-nav .brand').textContent(),'✦ '+brand);
  assert.equal(await guest.page.locator('.preview-header').count(),0);
  assert.equal(await guest.page.locator('.parity-surface').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(245, 245, 251)');
  await guest.page.getByRole('button',{name:'Get started — it\'s free'}).first().click();
  await guest.page.getByRole('heading',{name:'Create your account'}).waitFor();
  assert.equal(await guest.page.getByLabel('Confirm password',{exact:true}).isVisible(),true);
  await guest.page.getByRole('button',{name:'Sign in',exact:true}).click();
  await guest.page.getByRole('heading',{name:'Welcome back'}).waitFor();
  await guest.page.getByRole('button',{name:'Forgot password?'}).click();
  await guest.page.getByRole('heading',{name:'Reset your password'}).waitFor();
  await guest.page.getByRole('button',{name:'← Back'}).click();
  await guest.page.getByRole('heading',{name:'Study smarter, not just harder.'}).waitFor();
  await guest.page.getByRole('button',{name:'Privacy'}).click();
  await guest.page.getByRole('heading',{name:'Privacy',exact:true}).waitFor();
  await guest.page.getByRole('button',{name:'← Back'}).click();
  await guest.page.getByRole('link',{name:/Scientific calculator/}).click();
  await guest.page.getByRole('navigation',{name:'Main navigation'}).waitFor();
  assert.equal(await guest.page.getByRole('link',{name:'Web',exact:true}).count(),0);
  await guest.page.getByRole('heading',{name:'Scientific Calculator',exact:true}).waitFor();
  await guest.page.getByRole('group',{name:'Calculator layout'}).getByRole('button',{name:'Casio fx-85GT CW',exact:true}).click();
  assert.equal(await guest.page.locator('.mh-calculator.fx85-gtcw').count(),1);
  const scientific=guest.page.getByRole('textbox',{name:'Calculator expression'});
  await scientific.fill('sin(30)');await scientific.press('Enter');
  await guest.page.locator('.mh-calc-result').getByText('0.5',{exact:true}).waitFor();
  await guest.page.getByRole('button',{name:'Angle mode',exact:true}).click();
  assert.equal(await guest.page.getByRole('button',{name:'Angle mode',exact:true}).textContent(),'RAD mode');
  await guest.page.getByRole('link',{name:'← Back to Tools',exact:true}).click();
  await guest.page.getByRole('link',{name:/Quadratic Solver/}).click();
  await guest.page.getByRole('heading',{name:'Quadratic Solver',exact:true}).waitFor();
  const quadratic=guest.page.locator('.parity-tool-page');
  assert.equal(await quadratic.getByRole('textbox',{name:'Coefficient a'}).inputValue(),'');
  await quadratic.getByRole('textbox',{name:'Coefficient a'}).fill('2');
  await quadratic.getByRole('textbox',{name:'Coefficient b'}).fill('0');
  await quadratic.getByRole('textbox',{name:'Coefficient c'}).fill('-1');
  await quadratic.locator('.stat').filter({hasText:'Solution'}).getByText(/√/).waitFor();
  await quadratic.getByRole('group',{name:'Answer format'}).getByRole('button',{name:'Decimal',exact:true}).click();
  await quadratic.locator('.stat').filter({hasText:'Solution'}).getByText(/0\.707/).waitFor();
  await guest.page.goto(origin+'/unit-converter');
  const converter=guest.page.locator('.parity-tool-page');
  await converter.getByRole('group',{name:'Category'}).getByRole('button',{name:'Temperature',exact:true}).click();
  await converter.getByRole('textbox',{name:'Value',exact:true}).fill('100');
  await converter.locator('.cao-calc-total').getByText('212',{exact:true}).waitFor();
  await converter.getByRole('button',{name:'Swap from and to units'}).click();
  await converter.getByRole('textbox',{name:'Value',exact:true}).fill('32');
  await converter.locator('.cao-calc-total').getByText('0',{exact:true}).waitFor();
  await guest.page.goto(origin+'/statistics-calculator');
  await guest.page.getByRole('textbox',{name:'Data values'}).fill('1, 2, 3, 4');
  await guest.page.locator('.stat').filter({hasText:'Mean'}).getByText('2.5',{exact:true}).waitFor();
  await guest.page.goto(origin+'/periodic-table');
  const grid=guest.page.getByRole('region',{name:'Periodic table grid'});
  await grid.getByRole('button',{name:'Oxygen (O)',exact:true}).click();
  await guest.page.locator('.periodic-detail').getByText('Oxygen',{exact:true}).waitFor();
  await guest.page.getByRole('textbox',{name:'Find element'}).fill('Oxygen');
  assert.equal(await grid.locator('.dimmed').count(),117);
  if(variant==='lc'){
   await guest.page.goto(origin+'/cao-points-calculator');
   await guest.page.getByRole('button',{name:'Yes',exact:true}).click();
   await guest.page.getByRole('button',{name:'Maths grade H1',exact:true}).click();
   for(let i=0;i<5;i++)await guest.page.getByRole('button',{name:'Add grade H1',exact:true}).click();
   await guest.page.locator('[aria-label="Total points"]').filter({hasText:'625'}).waitFor();
   await guest.page.getByRole('button',{name:'Add grade H2',exact:true}).click();
   assert.equal(await guest.page.locator('[aria-label="Total points"]').textContent(),'625');
   await guest.page.getByRole('button',{name:'Start over',exact:true}).click();
   await guest.page.getByRole('heading',{name:'Did you do Higher Level maths?',exact:true}).waitFor();
  }

  await guest.page.goto(origin+'/translate');
  const translator=guest.page.locator('.parity-tool-page');
  await translator.getByRole('combobox',{name:'To',exact:true}).selectOption('en');
  await translator.getByRole('textbox',{name:'Text to translate',exact:true}).fill('Synthetic translation input');
  assert.equal(await translator.locator('.translate-output').textContent(),'Translation');
  await translator.getByRole('button',{name:'Translate',exact:true}).click();
  await translator.locator('.translate-output').getByText('Synthetic translation input',{exact:true}).waitFor();
  if(variant==='lc'){
   await guest.page.goto(origin+'/leaving-cert-grade-explorer');
   await guest.page.getByRole('group',{name:'Sort by grade bracket'}).getByRole('button',{name:'H1–H2',exact:true}).click();
   await guest.page.getByRole('textbox',{name:'Search subjects'}).fill('Mathematics');
   assert.equal(await guest.page.locator('.grade-explorer-row:not(.grade-explorer-head)').count(),1);
   await guest.page.getByRole('button',{name:/Mathematics H1:/}).click();
   await guest.page.getByRole('status').getByText(/Mathematics · H1:.*estimated/).waitFor();
   await guest.page.goto(origin+'/formula-book');
   const book=guest.page.getByRole('region',{name:'Formula book',exact:true});
   await book.getByRole('button',{name:'✕ Hide contents list',exact:true}).click();
   assert.equal(await book.locator('.formula-toc').count(),0);
   await book.getByRole('button',{name:'☰ Show contents list',exact:true}).click();
   assert.equal(await book.locator('.formula-toc').count(),1);
  }
  await guest.page.goto(origin+'/tools');
  const directory=guest.page.getByRole('region',{name:'Study tool directory',exact:true});
  await directory.getByRole('heading',{name:'Organisation',exact:true}).waitFor();
  await directory.getByRole('link',{name:/Graph plotter/}).getByText('Plot a function of x and inspect sampled values on the graph.',{exact:true}).waitFor();
  await guest.page.goto(origin+'/past-papers');
  const openGuestPaper=async()=>{
   const papers=guest.page.getByRole('region',{name:'Past papers',exact:true});
   const recent=papers.getByRole('region',{name:'Recently opened documents'});
   if(await recent.count())await recent.getByRole('button',{name:'Continue',exact:true}).click();
   else {
    await papers.getByRole('button',{name:/Junior Cycle.*papers available/}).click();
    await papers.getByRole('button',{name:/Mathematics.*papers/}).click();
    await papers.getByRole('region',{name:'Papers for 2025',exact:true}).getByRole('button',{name:'Open Mathematics 2025 Higher Level Paper 1 english',exact:true}).click();
   }
   const editor=papers.getByRole('region',{name:'Paper answer workspace',exact:true});
   await editor.getByRole('group',{name:'Paper tool',exact:true}).waitFor();
   await editor.getByRole('img',{name:'Rendered PDF page 1',exact:true}).waitFor();
   return editor;
  };
  const guestEditor=await openGuestPaper();
  await guestEditor.getByText(/Automatically detected [1-9]\d* answer field/).waitFor();
  assert.equal(await guest.page.evaluate(()=>Object.keys(localStorage).some(key=>key.startsWith('study-react-guest-paper:'))),false);
  await guestEditor.getByRole('group',{name:'Paper tool',exact:true}).getByRole('button',{name:'+ Answer box',exact:true}).click();
  await guestEditor.locator('#paper-slot-pdf-1').getByRole('img',{name:'Ink drawing area',exact:true}).click({position:{x:50,y:50}});
  await guestEditor.getByRole('group',{name:'Paper tool',exact:true}).getByRole('button',{name:'Select',exact:true}).click();
  await guestEditor.locator('#paper-slot-pdf-1').getByRole('textbox',{name:'Positioned answer box 1',exact:true}).fill('Guest work retained');
  await guestEditor.getByText('Answers saved to this browser.',{exact:true}).waitFor();
  const field=guestEditor.locator('#paper-slot-pdf-1 [data-paper-field="text"]').first();
  const resizeHandle=guestEditor.locator('#paper-slot-pdf-1').getByRole('button',{name:'Resize positioned answer box 1',exact:true});
  const handle=await resizeHandle.boundingBox(),beforeResize=await field.boundingBox();
  assert.ok(handle&&beforeResize);
  await guest.page.mouse.move(handle.x+handle.width/2,handle.y+handle.height/2);
  await guest.page.mouse.down();await guest.page.mouse.move(handle.x+handle.width/2+35,handle.y+handle.height/2+25,{steps:5});await guest.page.mouse.up();
  await guest.page.waitForFunction(()=>{const el=document.querySelector('#paper-slot-pdf-1 [data-paper-field="text"]');return !!el&&el.style.height.endsWith('%');});
  const afterResize=await field.boundingBox();
  assert.ok(afterResize&&afterResize.width>beforeResize.width+10&&afterResize.height>beforeResize.height+10);
  assert.equal(await guestEditor.locator('#paper-slot-pdf-1').getByRole('textbox',{name:'Positioned answer box 1',exact:true}).inputValue(),'Guest work retained');
  await guestEditor.getByText('Answers saved to this browser.',{exact:true}).waitFor();

  await guest.page.reload();
  const restoredEditor=await openGuestPaper();
  assert.equal(await restoredEditor.locator('#paper-slot-pdf-1').getByRole('textbox',{name:'Positioned answer box 1',exact:true}).inputValue(),'Guest work retained');
  assert.equal(await guest.page.evaluate(()=>Object.keys(localStorage).some(key=>key.startsWith('simple-study-exam-answers:'))),false);
  await guest.page.getByRole('button',{name:'Settings',exact:true}).click();
  const localSettings=guest.page.getByRole('region',{name:'Browser settings',exact:true});
  await localSettings.getByRole('heading',{name:'Settings on this device',exact:true}).waitFor();
  const appearance=localSettings.getByRole('region',{name:'Saved appearance and accessibility preferences',exact:true});
  await appearance.getByRole('button',{name:'Edit appearance and accessibility'}).click();
  await appearance.getByRole('group',{name:'Appearance',exact:true}).getByRole('button',{name:/Dark/}).click();
  await appearance.getByRole('button',{name:'Save appearance preferences',exact:true}).click();
  await appearance.getByText('Browser preferences saved.',{exact:true}).waitFor();
  await guest.page.locator('.parity-surface[data-theme="dark"]').waitFor();
  await guest.page.reload();
  await guest.page.locator('.parity-surface[data-theme="dark"]').waitFor();
  const localMaintenance=localSettings.getByRole('region',{name:'Sample data and planner reset',exact:true});
  await localMaintenance.getByRole('button',{name:'Add sample week',exact:true}).click();
  await localMaintenance.getByRole('button',{name:'Confirm sample week',exact:true}).click();
  await localMaintenance.getByText('Sample timetable, tasks and topics added.',{exact:true}).waitFor();
  await guest.page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Tasks',exact:true}).click();
  await guest.page.getByText('Complete algebra problem set',{exact:true}).waitFor();
  await guest.page.getByRole('button',{name:'Settings',exact:true}).click();
  await localMaintenance.getByRole('button',{name:'Reset planner',exact:true}).click();
  const resetReview=localMaintenance.getByRole('region',{name:'Review planner reset',exact:true});
  assert.equal(await resetReview.getByRole('button',{name:'Confirm planner reset',exact:true}).isEnabled(),false);
  await resetReview.getByRole('textbox',{name:'Type RESET PLANNER to confirm'}).fill('RESET PLANNER');
  assert.equal(await resetReview.getByRole('button',{name:'Confirm planner reset',exact:true}).isEnabled(),false);
  const localBackup=guest.page.waitForEvent('download');
  await resetReview.getByRole('button',{name:'Export browser planner before reset',exact:true}).click();
  assert.equal((await localBackup).suggestedFilename(),'study-before-planner-reset.json');
  await resetReview.getByRole('button',{name:'Confirm planner reset',exact:true}).click();
  await localMaintenance.getByText('Planner schedule reset. Other study data was retained.',{exact:true}).waitFor();
  await guest.page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Tasks',exact:true}).click();
  assert.equal(await guest.page.getByText('Complete algebra problem set',{exact:true}).count(),0);
  await guest.page.goto(origin+'/past-papers');
  const finalGuestPaper=await openGuestPaper();
  assert.equal(await finalGuestPaper.locator('#paper-slot-pdf-1').getByRole('textbox',{name:'Positioned answer box 1',exact:true}).inputValue(),'Guest work retained');
  await guest.ctx.close();
  const account=await context(true);
  await account.page.goto(origin);
  await account.page.getByRole('heading',{name:/Good (morning|afternoon|evening), Aoife/}).waitFor();
  await account.page.getByRole('region',{name:'This week',exact:true}).waitFor();
  const nav=account.page.getByRole('navigation',{name:'Main navigation'});
  const oneAccount=async()=>assert.equal(await account.page.getByRole('region',{name:'Study account',exact:true}).count(),1,'One persistent account workspace');
  await oneAccount();
  await account.page.getByRole('button',{name:'Ask Sparky',exact:true}).click();
  const assistant=account.page.getByRole('region',{name:'Floating study assistant',exact:true});
  await assistant.getByRole('textbox',{name:'Ask Sparky',exact:true}).fill('Unsaved ordinary chat question');
  await assistant.getByRole('button',{name:'Close Sparky',exact:true}).click();
  assert.equal(await assistant.isVisible(),false);
  await nav.getByRole('link',{name:'Tasks',exact:true}).click();
  await account.page.getByRole('button',{name:'Ask Sparky',exact:true}).click();
  assert.equal(await assistant.getByRole('textbox',{name:'Ask Sparky',exact:true}).inputValue(),'Unsaved ordinary chat question');
  await assistant.getByRole('button',{name:'Clear conversation',exact:true}).click();
  await account.page.keyboard.press('Escape');
  await account.page.getByRole('button',{name:'Ask Sparky',exact:true}).waitFor();
  await nav.getByRole('link',{name:'Dashboard',exact:true}).click();
  await account.page.getByRole('region',{name:'This week',exact:true}).waitFor();
  const labels=await nav.getByRole('link').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label')));
  assert.deepEqual(labels,['Dashboard','Tasks','Study','Classes','Flashcards','Tests & Exams','Past Papers',"Sparky's Closet",...(variant==='lc'?['CAO Planning']:[]),'Insights','Timetable','Tools','Games','Chat']);
  const range=account.page.getByRole('region',{name:'This week',exact:true}).locator('.view-range');const before=await range.textContent();
  await account.page.getByRole('button',{name:'Next week'}).click();assert.notEqual(await range.textContent(),before);
  await account.page.getByRole('button',{name:'Today',exact:true}).click();assert.equal(await range.textContent(),before);
  await account.page.getByRole('button',{name:'Zoom out'}).click();assert.equal(await account.page.locator('.mw-day-row').count(),28);
  await account.page.getByRole('button',{name:'Zoom in'}).click();
  assert.equal(await account.page.getByRole('region',{name:'This week',exact:true}).locator('.day-head').count(),7);
  assert.equal(await account.page.getByRole('region',{name:'This week',exact:true}).locator('.timetable-grid').evaluate(e=>getComputedStyle(e).display),'grid');
  assert.equal(await account.page.getByRole('region',{name:'This week',exact:true}).locator('.day-body').first().evaluate(e=>getComputedStyle(e).position),'relative');
  await nav.getByRole('link',{name:'Timetable',exact:true}).click();
  const timetable=account.page.getByRole('region',{name:'Weekly timetable',exact:true});
  await timetable.waitFor();assert.equal(await timetable.locator('.day-head').count(),7);
  const event=timetable.getByRole('button',{name:/View timetable details: Maths class/});await event.first().click();
  const eventDialog=account.page.getByRole('dialog',{name:'Event details'});await eventDialog.getByRole('button',{name:'Edit Maths class',exact:true}).waitFor();await eventDialog.getByRole('button',{name:'Close',exact:true}).click();
  await account.page.getByRole('button',{name:'＋ Add event',exact:true}).click();const eventForm=account.page.getByRole('dialog',{name:'Edit timetable event'});await eventForm.getByLabel('Name',{exact:true}).fill('Unsaved timetable fixture');
  await account.page.waitForFunction(()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true})));
  await eventForm.getByRole('button',{name:'Cancel',exact:true}).click();
  await account.page.waitForFunction(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true})));
  await account.page.getByRole('button',{name:'Add holiday or day off',exact:true}).click();await account.page.getByRole('dialog',{name:'Add dates away'}).getByRole('button',{name:'Cancel',exact:true}).click();
  await nav.getByRole('link',{name:'Study',exact:true}).click();
  const study=account.page.getByRole('region',{name:'Dated study plan',exact:true});await study.waitFor();
  await study.getByRole('button',{name:'▶ Start Study Mode',exact:true}).waitFor();await study.getByRole('button',{name:'Previous day',exact:true}).click();
  assert.equal(await study.getByRole('button',{name:'▶ Start Study Mode',exact:true}).count(),0);
  await study.getByRole('button',{name:'Today',exact:true}).click();await study.getByRole('button',{name:'Planning options',exact:true}).click();
  await study.getByText('Study planning mode',{exact:true}).waitFor();
  await study.getByRole('button',{name:'▶ Start Study Mode',exact:true}).click();
  const guided=account.page.getByRole('region',{name:'Guided study mode',exact:true});
  await guided.getByRole('button',{name:'Start timed study',exact:true}).click();
  const focusDialog=account.page.getByRole('dialog',{name:'Study Mode',exact:true});
  await focusDialog.waitFor();
  assert.ok(await focusDialog.evaluate(dialog=>dialog.getBoundingClientRect().width>=innerWidth*.95&&dialog.getBoundingClientRect().height>=innerHeight*.95));
  await account.page.keyboard.press('Escape');
  await focusDialog.waitFor({state:'detached'});
  const compact=account.page.getByRole('region',{name:'Active guided study',exact:true});
  await compact.getByRole('timer',{name:'Overall guided study clock',exact:true}).waitFor();
  await nav.getByRole('link',{name:'Flashcards',exact:true}).click();
  await compact.getByRole('timer',{name:'Overall guided study clock',exact:true}).waitFor();
  await nav.getByRole('link',{name:'Tasks',exact:true}).click();
  await compact.getByRole('button',{name:'Return to guided study',exact:true}).click();
  await guided.getByRole('button',{name:'Finish task',exact:true}).click();
  await guided.getByRole('button',{name:'Take a break, then next task',exact:true}).click();
  await guided.getByRole('button',{name:'Play a quick game',exact:true}).click();
  const breakGames=guided.getByRole('region',{name:'Study break games',exact:true});
  await breakGames.getByRole('button',{name:'Tic-Tac-Toe',exact:true}).click();
  await breakGames.getByRole('group',{name:'Tic-Tac-Toe board',exact:true}).getByRole('button').first().click();
  await guided.getByRole('timer',{name:'Suggested break remaining',exact:true}).waitFor();
  await breakGames.getByRole('button',{name:'Return to break',exact:true}).click();
  assert.equal(await breakGames.count(),0);
  await guided.getByRole('button',{name:'Start Task 2',exact:true}).click();
  await guided.getByRole('button',{name:'Finish task',exact:true}).click();
  await guided.getByRole('button',{name:'Finish session',exact:true}).click();
  await guided.getByRole('heading',{name:'What did you study?',exact:true}).waitFor();
  account.page.once('dialog',dialog=>dialog.accept());
  await guided.getByRole('button',{name:'Discard session',exact:true}).click();
  await guided.getByRole('button',{name:'Start timed study',exact:true}).waitFor();
  await nav.getByRole('link',{name:'Flashcards',exact:true}).click();
  await account.page.getByRole('button',{name:/Fixture Arithmetic/}).first().click();
  await account.page.getByRole('button',{name:/Flip through/}).click();
  const face=account.page.getByRole('button',{name:'Flip card',exact:true});await face.click();assert.equal(await face.getAttribute('aria-pressed'),'true');
  await account.page.getByRole('button',{name:'Next card',exact:true}).click();assert.equal(await face.getAttribute('aria-pressed'),'false');
  await account.page.getByRole('button',{name:'Exit',exact:true}).click();await account.page.getByRole('button',{name:/All decks/}).click();
  assert.equal(await account.page.getByRole('heading',{name:'Local study planner'}).isVisible(),false);
  await nav.getByRole('link',{name:'Dashboard',exact:true}).click();
  await account.page.getByRole('heading',{name:/Good (morning|afternoon|evening), Aoife/}).waitFor();
  await account.page.getByRole('button',{name:'Search',exact:true}).click();
  const search=account.page.getByRole('dialog',{name:'Search'});
  await search.getByRole('searchbox').fill('scientific');
  await search.getByRole('link',{name:'Scientific calculator',exact:true}).waitFor();
  await search.getByRole('button',{name:'Close',exact:true}).click();
  await nav.getByRole('link',{name:'Tasks',exact:true}).click();
  await account.page.getByRole('region',{name:'Overdue tasks',exact:true}).waitFor();await account.page.getByRole('region',{name:'This week tasks',exact:true}).waitFor();
  await account.page.getByRole('button',{name:'+ Add task',exact:true}).click();const taskForm=account.page.getByRole('dialog',{name:'Add task'});await taskForm.getByLabel('Task name').fill('Synthetic unsaved task');
  await account.page.waitForFunction(()=>{const event=new Event('beforeunload',{cancelable:true});return !window.dispatchEvent(event);});
  assert.equal(await taskForm.getByLabel('Task name').inputValue(),'Synthetic unsaved task');
  await taskForm.getByRole('button',{name:'Cancel',exact:true}).click();
  await account.page.waitForFunction(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true})));
  await nav.getByRole('link',{name:'Classes',exact:true}).click();await account.page.getByRole('button',{name:'Mathematics',exact:true}).click();await account.page.getByRole('heading',{name:'Mathematics',exact:true}).waitFor();await account.page.getByRole('button',{name:'← All subjects'}).click();
  await nav.getByRole('link',{name:'Tests & Exams',exact:true}).click();
  const assessment=account.page.getByRole('region',{name:'Saved assessments'});await assessment.waitFor();
  assert.equal(await assessment.locator('.tests-exams-columns').evaluate(e=>getComputedStyle(e).display),'grid');
  for(const [group,title] of [['Upcoming tests','Synthetic upcoming test'],['Waiting for results','Synthetic waiting test'],['Completed tests','Synthetic completed test'],['Exams','Synthetic exam schedule']]){
    const section=assessment.getByRole('region',{name:group,exact:true});
    await section.locator('summary').getByText(title,{exact:true}).waitFor();
    assert.equal(await section.locator('.count').textContent(),'1');
  }
  const waiting=assessment.getByRole('region',{name:'Waiting for results',exact:true});
  await waiting.locator('summary').click();await waiting.getByRole('button',{name:'Edit Mathematics result',exact:true}).click();
  await waiting.getByRole('heading',{name:'Edit Mathematics result',exact:true}).waitFor();await waiting.getByRole('button',{name:'Cancel',exact:true}).click();
  const manage=assessment.getByRole('button',{name:'＋ Add a test or exam',exact:true});
  const examGroup=assessment.getByRole('region',{name:'Exams',exact:true});
  await examGroup.locator('summary').click();
  await examGroup.getByRole('button',{name:'View exam timetable Synthetic exam schedule',exact:true}).click();
  const examSchedule=account.page.getByRole('dialog',{name:'Synthetic exam schedule',exact:true});
  if(variant==='lc'){await examSchedule.getByRole('region',{name:'Exam CAO points summary'}).getByText('Awaiting results',{exact:true}).waitFor();}else assert.equal(await examSchedule.getByRole('region',{name:'Exam CAO points summary'}).count(),0);
  await examSchedule.getByRole('button',{name:'View timetable details: Mathematics exam · 09:30 – 11:30',exact:true}).click();
  await examSchedule.getByRole('region',{name:'Selected exam timetable block'}).getByText('Mathematics exam',{exact:true}).waitFor();
  await examSchedule.getByRole('button',{name:'View timetable details: Synthetic supervised study · 13:00 – 14:30',exact:true}).waitFor();
  assert.equal(await examSchedule.getByRole('button',{name:/View timetable details: Maths class/}).count(),0);
  await examSchedule.getByRole('button',{name:'Next exam week',exact:true}).click();
  assert.equal(await examSchedule.getByRole('button',{name:/View timetable details: Mathematics exam/}).count(),0);
  await examSchedule.getByRole('button',{name:'Previous exam week',exact:true}).click();
  await examSchedule.getByRole('button',{name:'Add supervised study to this period',exact:true}).click();
  const requestedSetup=assessment.getByRole('region',{name:'Set up examinations',exact:true});
  await requestedSetup.getByText('Existing linked study block (retained unchanged).',{exact:true}).waitFor();
  await requestedSetup.getByText('Add the same study time on multiple dates',{exact:true}).click();
  const dates=requestedSetup.getByRole('group',{name:'Supervised study dates',exact:true});
  await dates.getByRole('checkbox').nth(0).check();await dates.getByRole('checkbox').nth(1).check();
  await requestedSetup.getByRole('button',{name:'Add selected study dates',exact:true}).click();
  await requestedSetup.getByText('2 supervised blocks added to this draft.',{exact:true}).waitFor();
  assert.equal(await requestedSetup.getByRole('button',{name:/Remove supervised block/}).count(),2);
  await requestedSetup.getByRole('button',{name:'Cancel exam setup',exact:true}).click();
  await assessment.getByRole('button',{name:'Add test',exact:true}).waitFor();await assessment.getByRole('button',{name:'New exam schedule',exact:true}).waitFor();
  const testsEditor=assessment.getByRole('region',{name:'Manage tests',exact:true});
  await testsEditor.getByRole('button',{name:'Add test',exact:true}).click();
  await testsEditor.getByLabel('Test name',{exact:true}).fill('Unsaved test fixture');
  await account.page.waitForFunction(()=>document.querySelector('[aria-label="Saved assessments"] button[aria-expanded="true"]')?.disabled===true);
  await nav.getByRole('link',{name:'Dashboard',exact:true}).click();
  await account.page.getByText('Save or cancel the open account work before leaving this page.',{exact:true}).waitFor();
  assert.equal(await testsEditor.getByLabel('Test name',{exact:true}).inputValue(),'Unsaved test fixture');
  await testsEditor.getByRole('button',{name:'Cancel',exact:true}).click();
  const examEditor=assessment.getByRole('region',{name:'Set up examinations',exact:true});
  await examEditor.getByRole('button',{name:'New exam schedule',exact:true}).click();
  await examEditor.getByLabel('Exam kind',{exact:true}).selectOption('other');
  await examEditor.getByLabel('Custom exam name',{exact:true}).fill('Unsaved exam fixture');
  await nav.getByRole('link',{name:'Tasks',exact:true}).click();
  assert.equal(await examEditor.getByLabel('Custom exam name',{exact:true}).inputValue(),'Unsaved exam fixture');
  await examEditor.getByRole('button',{name:'Cancel exam setup',exact:true}).click();
  await manage.click();assert.equal(await assessment.getByRole('button',{name:'Add test',exact:true}).isVisible(),false);
  const coursework=assessment.getByRole('region',{name:'Exam tasks and coursework',exact:true});
  await coursework.getByRole('button',{name:'Add coursework',exact:true}).click();
  await coursework.getByLabel('Coursework title',{exact:true}).fill('Unsaved coursework fixture');
  await nav.getByRole('link',{name:'Dashboard',exact:true}).click();
  assert.equal(await coursework.getByLabel('Coursework title',{exact:true}).inputValue(),'Unsaved coursework fixture');
  await coursework.getByRole('button',{name:'Cancel',exact:true}).click();
  await account.page.setViewportSize({width:700,height:900});
  assert.equal((await assessment.locator('.tests-exams-columns').evaluate(e=>getComputedStyle(e).gridTemplateColumns)).split(' ').length,1);
  await account.page.setViewportSize({width:1280,height:900});
  if(variant==='lc'){
   await nav.getByRole('link',{name:'CAO Planning',exact:true}).click();
   const cao=account.page.getByRole('region',{name:'Saved CAO planner'});await cao.getByRole('region',{name:'Your CAO trajectory'}).waitFor();
   await cao.getByRole('region',{name:'Deadlines',exact:true}).waitFor();
   const shortlist=cao.getByRole('region',{name:'Course shortlist',exact:true});
   assert.equal(await shortlist.locator('.cao-course-row').count(),2);
   assert.equal(await shortlist.getByRole('button',{name:'Move Synthetic engineering choice up'}).isDisabled(),true);
   await shortlist.getByRole('button',{name:'Edit Synthetic engineering choice'}).click();
   const edit=account.page.getByRole('dialog',{name:'Edit course',exact:true});await edit.waitFor();
   assert.equal(await edit.getByLabel('CAO code').inputValue(),'TR032');
   await edit.getByLabel('Course name').fill('Unsaved edit');await edit.getByRole('button',{name:'Cancel',exact:true}).click();
   await shortlist.getByText('1. Synthetic engineering choice',{exact:true}).waitFor();
   await shortlist.getByRole('button',{name:'+ Add a course',exact:true}).click();
   const add=account.page.getByRole('dialog',{name:'Add a course',exact:true});await add.waitFor();
   assert.equal(await add.getByLabel('CAO code').inputValue(),'');await add.getByRole('button',{name:'Cancel',exact:true}).click();
  }
  await nav.getByRole('link',{name:'Insights',exact:true}).click();
  const insights=account.page.getByRole('region',{name:'Saved study insights'});await insights.getByRole('heading',{name:'Subject results over time',exact:true}).waitFor();
  await insights.getByRole('heading',{name:'Study time vs results',exact:true}).waitFor();
  if(variant==='lc')await insights.getByRole('heading',{name:'CAO trajectory over time',exact:true}).waitFor();
  await insights.getByRole('link',{name:'Exam readiness',exact:true}).waitFor();
  assert.equal(await insights.getByRole('link',{name:'Exam readiness',exact:true}).getAttribute('href'),'/insights?section=readiness');
  await insights.getByText(/View recorded results \(/).click();
  await insights.getByRole('table',{name:/Recorded results/}).waitFor();
  await nav.getByRole('link',{name:'Past Papers',exact:true}).click();
  const papers=account.page.getByRole('region',{name:'Past papers',exact:true});
  await papers.getByRole('button',{name:/Leaving Certificate.*papers available/}).waitFor();
  await papers.getByRole('button',{name:/Junior Cycle.*papers available/}).click();
  await papers.getByRole('heading',{name:'Junior Cycle — Past Papers',exact:true}).waitFor();
  await papers.getByLabel('Search subjects').fill('mathe');
  assert.equal(await papers.locator('.class-grid .class-tile').count(),1);
  await papers.getByRole('button',{name:/Mathematics.*papers/}).click();
  const year= papers.getByRole('region',{name:'Papers for 2025',exact:true});
  await year.getByRole('button',{name:'Open marking scheme',exact:true}).waitFor();
  await year.getByRole('button',{name:'Open Mathematics 2025 Higher Level Paper 1 english',exact:true}).click();
  const viewer=papers.getByRole('region',{name:'Selected exam document'});await viewer.waitFor();
  await oneAccount();
  const paperEditor=viewer.getByRole('region',{name:'Paper answer workspace',exact:true});
  await paperEditor.getByText('PDF loaded · 2 pages',{exact:true}).waitFor();
  await paperEditor.getByRole('group',{name:'Paper tool',exact:true}).waitFor();
  assert.equal(await paperEditor.locator('.parity-paper-slot').count(),2);
  assert.equal(await paperEditor.getByRole('button',{name:'Turn off positioned PDF editor',exact:true}).count(),1);
  await viewer.getByRole('button',{name:'Marking Scheme',exact:true}).click();
  await viewer.getByRole('region',{name:'Selected marking scheme',exact:true}).waitFor();
  await viewer.getByRole('button',{name:'← Back to Past Papers',exact:true}).click();
  await papers.getByRole('button',{name:'← Back to subjects',exact:true}).click();
  await papers.getByRole('button',{name:'← Back to levels',exact:true}).click();
  await papers.getByRole('region',{name:'Recently opened documents'}).getByRole('button',{name:'Continue',exact:true}).waitFor();
  await nav.getByRole('link',{name:'Games',exact:true}).click();
  const games=account.page.getByRole('region',{name:'Games workspace'});
  await games.locator('.class-grid').waitFor();
  assert.equal(await games.locator('.class-tile').count(),20);
  await games.getByRole('button',{name:'Tic-Tac-Toe',exact:true}).getByText(/Classic 3x3/).waitFor();
  await games.getByRole('button',{name:'Tic-Tac-Toe',exact:true}).click();
  await games.getByRole('group',{name:'Tic-Tac-Toe board',exact:true}).waitFor();
  await games.getByRole('complementary',{name:'Leaderboard',exact:true}).waitFor();
  await games.getByRole('checkbox',{name:'Show me on leaderboards'}).waitFor();
  assert.equal(await games.locator('.parity-game-layout').evaluate(e=>getComputedStyle(e).display),'grid');
  await games.getByRole('button',{name:'← Back to Games',exact:true}).click();await games.locator('.class-grid').waitFor();
  await games.getByRole('button',{name:'Ultimate Tic-Tac-Toe',exact:true}).click();
  await games.getByRole('region',{name:'Online Ultimate Tic-Tac-Toe'}).waitFor();
  assert.equal(await games.getByRole('link',{name:/Open original online multiplayer/}).count(),0);
  assert.equal(await games.getByRole('group',{name:'Ultimate Tic-Tac-Toe board',exact:true}).isVisible(),false);
  await games.getByText('Play locally on this device',{exact:true}).click();
  await games.getByRole('group',{name:'Ultimate Tic-Tac-Toe board',exact:true}).waitFor();
  await games.getByRole('button',{name:'← Back to Games',exact:true}).click();
  await nav.getByRole('link',{name:'Chat',exact:true}).click();
  const chat=account.page.getByRole('region',{name:'Chat rooms',exact:true});
  await oneAccount();
  await chat.getByRole('region',{name:'Direct Messages',exact:true}).waitFor();
  await chat.getByRole('region',{name:'Rooms',exact:true}).waitFor();
  const uniqueChat=async(label)=>{const actual=await account.page.locator('[data-chat-workspace]').count();if(actual!==1)console.log(label,JSON.stringify(await account.page.locator('[data-chat-workspace]').evaluateAll(nodes=>nodes.map(node=>{const ancestors=[];let parent=node.parentElement;while(parent){ancestors.push({tag:parent.tagName,cls:parent.className,role:parent.getAttribute('aria-label')});parent=parent.parentElement;}return {ancestors,childCount:node.childElementCount};}))));assert.equal(actual,1,label);};
  await uniqueChat('One chat workspace before opening composer');
  await chat.getByRole('button',{name:'+ New room',exact:true}).click();
  const roomDialog=account.page.getByRole('dialog',{name:'New room',exact:true});await roomDialog.getByLabel('New room name').fill('Unsaved synthetic room');
  await roomDialog.getByRole('button',{name:'Cancel',exact:true}).click();
  await uniqueChat('One chat workspace after cancelling composer');
  await oneAccount();
  const newDirect=chat.locator('#chat-new-direct-message');
  const composerCount=await newDirect.count();
  if(composerCount!==1){
    const diagnostics=await account.page.locator('#chat-new-direct-message').evaluateAll(nodes=>nodes.map(node=>({outer:node.outerHTML,section:node.closest('section')?.outerHTML.slice(0,1200),parent:node.parentElement?.outerHTML.slice(0,1200)})));
    console.log('Direct composer duplicates',JSON.stringify({chatSections:await chat.count(),directPanels:await chat.getByRole('region',{name:'Direct Messages',exact:true}).count(),diagnostics}));
  }
  assert.equal(composerCount,1,'One direct-message composer action must be rendered');
  await newDirect.click();
  const dm=account.page.getByRole('dialog',{name:'New message',exact:true});await dm.getByLabel('Exact name or email').waitFor();
  await dm.getByRole('button',{name:'Cancel',exact:true}).click();
  await nav.locator('a[href="/chat-rooms"] .nav-activity-badge').getByText('1',{exact:true}).waitFor();
  await chat.getByRole('button',{name:'Open Synthetic study room',exact:true}).getByText('New',{exact:true}).waitFor();
  await chat.getByRole('button',{name:'Open Synthetic study room',exact:true}).click();
  await chat.locator('.chat-mention').getByText('@Aoife',{exact:true}).waitFor();
  await nav.locator('a[href="/chat-rooms"] .nav-activity-badge').waitFor({state:'detached'});
  const composerInput=chat.getByRole('textbox',{name:'Message',exact:true});
  await composerInput.fill('Hello @Fixture');
  await chat.getByRole('group',{name:'Mention a room member'}).getByRole('button',{name:/Fixture classmate/}).click();
  assert.equal(await composerInput.inputValue(),'Hello @[Fixture classmate] ');
  await chat.getByRole('button',{name:'Discard message',exact:true}).click();

  const tabs=chat.getByRole('group',{name:'Room section',exact:true});
  await tabs.getByRole('button',{name:/Leaderboard/}).click();
  const scores=chat.getByRole('region',{name:'Room leaderboard',exact:true});
  await scores.getByText('#1 Fixture classmate',{exact:true}).waitFor();
  await tabs.getByRole('button',{name:/Settings/}).click();
  const settings=chat.getByRole('region',{name:'Room settings',exact:true});
  await settings.getByText('Fixture classmate',{exact:true}).waitFor();
  await settings.getByRole('button',{name:'+ Invite someone',exact:true}).click();
  await account.page.getByRole('dialog',{name:'Invite someone',exact:true}).getByRole('button',{name:'Cancel',exact:true}).click();
  await chat.getByRole('button',{name:'← All chats',exact:true}).click();
  await oneAccount();

  await nav.getByRole('link',{name:"Sparky's Closet",exact:true}).click();
  const closet=account.page.getByRole('region',{name:'Sparky’s Closet',exact:true});
  await closet.getByRole('heading',{name:'Expressions',exact:true}).waitFor();
  await closet.getByRole('heading',{name:'Subject Expressions',exact:true}).waitFor();
  await closet.getByRole('heading',{name:'Colours',exact:true}).waitFor();
  await closet.getByRole('img',{name:'Current Sparky preview'}).waitFor();
  assert.ok(await closet.locator('.closet-grid .closet-tile').count()>20);
  await nav.getByRole('link',{name:'Tools',exact:true}).click();await account.page.getByRole('link',{name:/Scientific Calculator/}).click();await nav.getByRole('link',{name:'Chat',exact:true}).waitFor();
  await nav.getByRole('link',{name:'Dashboard',exact:true}).click();await account.page.getByRole('heading',{name:/Good (morning|afternoon|evening), Aoife/}).waitFor();
  await account.page.getByRole('button',{name:'Settings',exact:true}).click();
  await account.page.getByRole('heading',{name:'Settings',exact:true}).waitFor();
  await account.page.getByRole('button',{name:production?'Sign out':'Sign out of staging'}).waitFor();
  const profile=account.page.getByRole('region',{name:'Account profile and study preferences'});
  await profile.getByRole('button',{name:'Edit profile and preferences',exact:true}).click();
  const yearChoices=profile.getByRole('group',{name:'School year',exact:true});
  assert.equal(await yearChoices.getByRole('radio',{name:'6th Year',exact:true}).isChecked(),true);
  await yearChoices.getByRole('radio',{name:'5th Year',exact:true}).check();
  await nav.getByRole('link',{name:'Dashboard',exact:true}).click();
  await account.page.getByText('Save or cancel the open account work before leaving this page.',{exact:true}).waitFor();
  await profile.getByRole('button',{name:'Close profile editor',exact:true}).click();
  const school=account.page.getByRole('region',{name:'School choice',exact:true});
  await school.getByRole('button',{name:'Change school',exact:true}).click();
  await school.getByRole('group',{name:'School',exact:true}).waitFor();
  await school.getByRole('button',{name:'Cancel',exact:true}).click();
  const preferences=account.page.getByRole('region',{name:'Saved appearance and accessibility preferences'});
  await preferences.getByRole('button',{name:'Edit appearance and accessibility'}).click();
  const theme=preferences.getByRole('group',{name:'Appearance',exact:true});
  await theme.getByRole('button',{name:/Dark/}).click();
  assert.equal(await theme.getByRole('button',{name:/Dark/}).getAttribute('aria-pressed'),'true');
  await preferences.getByRole('group',{name:'Sidebar',exact:true}).getByRole('button',{name:'Always collapsed'}).click();
  await preferences.getByRole('button',{name:'Close appearance editor'}).click();
  const planning=account.page.getByRole('region',{name:'Study planning preference',exact:true});
  await planning.getByRole('button',{name:'Edit study planning mode',exact:true}).click();
  const planningChoices=planning.getByRole('group',{name:'Study planning mode',exact:true});
  await planningChoices.getByRole('button',{name:/Subject only/}).click();
  await planning.getByRole('button',{name:'Cancel planning edit',exact:true}).click();
  await planning.getByRole('button',{name:'Edit study planning mode',exact:true}).waitFor();
  const maintenance=account.page.getByRole('region',{name:'Sample data and planner reset',exact:true});
  await maintenance.getByRole('button',{name:'Add sample week',exact:true}).click();
  const sample=maintenance.getByRole('region',{name:'Review sample week',exact:true});
  await sample.getByRole('button',{name:'Confirm sample week',exact:true}).waitFor();
  await nav.getByRole('link',{name:'Dashboard',exact:true}).click();
  await account.page.getByText('Save or cancel the open account work before leaving this page.',{exact:true}).waitFor();
  await sample.getByRole('button',{name:'Cancel',exact:true}).click();
  const privacy=account.page.getByRole('region',{name:'Privacy settings',exact:true});
  await privacy.getByRole('button',{name:'View privacy notice',exact:true}).click();
  await privacy.getByRole('heading',{name:'Where it\'s stored',exact:true}).waitFor();
  await privacy.getByRole('button',{name:'Close privacy notice',exact:true}).click();
  assert.equal(await privacy.getByRole('heading',{name:'Privacy',exact:true}).count(),0);


  await nav.getByRole('link',{name:'Dashboard',exact:true}).click();
  await account.page.getByRole('heading',{name:/Good (morning|afternoon|evening), Aoife/}).waitFor();
  await oneAccount();

  if(production)assert.equal(await account.page.evaluate(()=>localStorage.getItem('simple-study-v1')),JSON.stringify(snapshot));
  await account.ctx.close();
  const phone=await context(true);await phone.page.setViewportSize({width:390,height:844});
  await phone.page.goto(origin+'/mobile/');
  await phone.page.getByRole('button',{name:/Fixture Arithmetic/}).first().click();
  assert.equal(await phone.page.getByRole('navigation',{name:'Main navigation'}).count(),0);
  assert.equal(await phone.page.locator('.preview-header').count(),0);
  await phone.page.getByRole('button',{name:/Flip through/}).click();await phone.page.getByRole('button',{name:'Flip card',exact:true}).click();
  assert.equal(await phone.page.getByRole('button',{name:'Flip card',exact:true}).getAttribute('aria-pressed'),'true');
  await phone.page.getByRole('button',{name:'Exit',exact:true}).click();await phone.ctx.close();
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
  await new Promise(resolve=>server.httpServer.close(resolve));server=null;
  console.log(brand+(production?' production candidate':' staging')+' parity shell: guest landing, authentication entry, original navigation, dashboard, native flashcards and settings verified with synthetic account.');
 }
}finally{if(server)await new Promise(resolve=>server.httpServer.close(resolve));await browser?.close();await rm(temporary,{recursive:true,force:true});}
