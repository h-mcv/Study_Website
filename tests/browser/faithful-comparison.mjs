import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const output=process.env.STUDY_CAPTURE;
if(!output)throw Error('Set STUDY_CAPTURE to the evidence output directory.');
const variant=process.env.SITE_VARIANT??'lc';
if(!['lc','jc'].includes(variant))throw Error('Set SITE_VARIANT to lc or jc.');
const isDark=process.env.STUDY_CAPTURE_THEME==='dark';
const pwa=process.env.STUDY_CAPTURE_PWA==='1';
const mobile=pwa||process.env.STUDY_CAPTURE_MOBILE==='1';
function loopback(name,fallback){
 const url=new URL(process.env[name]??fallback);
 if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||url.username||url.password||url.pathname!=='/')throw Error(name+' must be an HTTP loopback origin.');
 return url.origin;
}
const referenceOrigin=loopback('STUDY_REFERENCE_ORIGIN','http://127.0.0.1:4311');
const candidateOrigin=loopback('STUDY_CANDIDATE_ORIGIN','http://127.0.0.1:4312');
await mkdir(output,{recursive:true});
const base=JSON.parse(await readFile(new URL('../fixtures/legacy-flashcard-state.json',import.meta.url),'utf8'));
const now=new Date('2026-12-13T10:00:00Z'), revision='2026-12-12T10:00:00.123456+00:00';
const user={id:'88a77c20-9564-4a60-9127-c403a26f0bcb',aud:'authenticated',role:'authenticated',email:'synthetic@example.test',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
const exp=now.getTime()/1000+86_400;
const token=[{alg:'HS256',typ:'JWT'},{sub:user.id,aud:'authenticated',role:'authenticated',exp}].map(v=>Buffer.from(JSON.stringify(v)).toString('base64url')).join('.')+'.synthetic-signature';
const stored={access_token:token,refresh_token:'synthetic-refresh-token',token_type:'bearer',expires_in:86_400,expires_at:exp,user};
const snapshot={...base,settings:{...base.settings,firstName:'Aoife',yearGroup:variant==='lc'?'6th':'3rd',graduationYear:2027,schoolId:'other',theme:isDark?'dark':'light',sidebarMode:'expanded',tourVersion:3,studyEngineDisabled:true},subjects:[{...base.subjects[0],active:true,category:'stem'},{id:'fixture-french',name:'French',taxonomyId:'french',active:true,category:'language',color:'#af4a93'}],
 flashcardDecks:[base.flashcardDecks[0]],events:[{id:'class',name:'Maths class',type:'class',subjectId:'fixture-maths',color:'#2e63f6',slots:[{id:'slot',days:[0],start:'09:00',end:'10:00'}]},{id:'french',name:'French class',type:'class',subjectId:'fixture-french',color:'#af4a93',slots:[{id:'fr-slot',days:[4],start:'09:00',end:'10:00'}]},{id:'class-copy',name:'French class duplicate',type:'class',subjectId:'fixture-french',color:'#af4a93',slots:[{id:'copy-slot',days:[4,5],start:'09:00',end:'10:00'}]},{id:'study-sunday',name:'Sunday revision',type:'study',studyKind:'supervised',inSchool:false,color:'#2d9b6c',slots:[{id:'slot-sunday',days:[6],start:'14:30',end:'15:30'}]}],tasks:[{id:'homework-algebra',title:'Finish algebra worksheet',type:'homework',subjectId:'fixture-maths',due:'2026-12-07',minutes:30,details:'Questions 1–8',online:false,important:false,done:false}],holidays:[],
 studyPlans:{'2026-12-13':{blocks:[{blockEventId:'study-sunday',blockSlotId:'slot-sunday',start:870,end:930,items:[{id:'plan-fixture',subjectId:'fixture-maths',label:'Review: Equations',minutes:30,logged:false,loggedLabel:'',kind:'classtopic',classTopicId:'equations'}]}]}},
 wordbankVocab:[{id:'fr-p',subjectId:'fixture-french',phrase:'je pense que',english:'I think that',addedDate:'2026-12-01'}],
 wordbankVerbs:[{id:'fr-v',subjectId:'fixture-french',infinitive:'aller',english:'to go',addedDate:'2026-12-01',conjugations:{present:{irregular:true,forms:[{pronoun:'je',form:'vais'},{pronoun:'tu',form:'vas'},{pronoun:'il / elle / on',form:'va'},{pronoun:'nous',form:'allons'},{pronoun:'vous',form:'allez'},{pronoun:'ils / elles',form:'vont'}]}}}],
 wordbankLearnedTenses:{'fixture-french':['present']},
 wordbankSynonyms:[{id:'fr-s',subjectId:'fixture-french',word:'beau',synonyms:['joli','magnifique']}],
 essayMarks:[{id:'fr-e',subjectId:'fixture-french',text:'Nous avons un chat.',overallComment:'A clear sentence.',rating:'good',spelling:[],grammar:[],suggestions:[],topicIds:['fr-t'],inputMode:'text',date:'2026-12-01',createdAt:Date.parse('2026-12-01')}],
 classTopics:[{id:'fr-t',subjectId:'fixture-french',label:'Family',status:'done'},{id:'equations',subjectId:'fixture-maths',label:'Equations',status:'learning',createdDate:'2026-12-01'},{id:'fractions',subjectId:'fixture-maths',label:'Fractions',status:'done',rating:'good',completedDate:'2026-12-01'}],
 subjectNoteSections:[{id:'general',subjectId:'fixture-maths',name:'General'}],
 subjectNotes:[{id:'algebra',subjectId:'fixture-maths',sectionId:'general',title:'Algebra',type:'document',html:'<p>Important <b>formula</b></p>',board:{shapes:[]},blocks:[],ink:[],createdAt:Date.parse(revision),updatedAt:Date.parse(revision)}],
 exams:[{id:'fixture-test',assessmentType:'test',name:'Synthetic maths test',start:'2026-12-10',end:'2026-12-10',sittings:[{subjectId:'fixture-maths',subjectName:'Mathematics',date:'2026-12-10',time:'09:00',end:'10:00',result:{markingType:'letter',letter:'A',percent:90,recordedDate:'2026-12-11'}}]}]};
const archiveFixture=['lc','jc'].flatMap(level=>['maths','french'].flatMap(subjectId=>[2025,2024].flatMap(year=>{
 const subjectName=subjectId==='maths'?'Mathematics':'French',root=level+'/'+subjectId+'/'+year+'/';
 return [{level,subjectId,subjectName,year,label:'Higher Level',language:'english-version',file:root+'paper.pdf',markingSchemeFile:root+'marking-scheme.pdf',bytes:1000},
 {level,subjectId,subjectName,year,label:'Higher Level Marking Scheme',language:'english-version',file:root+'marking-scheme.pdf',bytes:1000}];
})));
function examplePdf(){
 const stream='BT /F1 18 Tf 60 730 Td (Comparison fixture - Mathematics) Tj 0 -50 Td (1. Find the value of x.) Tj ET 60 620 m 540 620 l S';
 const objects=[
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  '<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream'
 ];
 let body='%PDF-1.4\n';
 const offsets=objects.map((object,index)=>{
  const offset=body.length;body+=(index+1)+' 0 obj\n'+object+'\nendobj\n';return offset;
 });
 return Buffer.from(body+'xref\n0 6\n0000000000 65535 f \n'+offsets.map(offset=>String(offset).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+body.length+'\n%%EOF\n');
}
const pdfFixture=examplePdf();
const archiveOrigin='https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/';
const legacyClient=`
const make=table=>{
 const query={select:()=>query,eq:()=>query,neq:()=>query,in:()=>query,not:()=>query,order:()=>query,limit:()=>query,gte:()=>query,is:()=>query,or:()=>query,insert:()=>query,
  maybeSingle:async()=>({data:table==='study_state'?window.syntheticStudyRow:null,error:null}),
  upsert:()=>query,then:(...args)=>Promise.resolve({data:[],error:null,count:0}).then(...args)};
 return query;
};
window.supabase={createClient:()=>({from:make,auth:{
 onAuthStateChange:callback=>{queueMicrotask(()=>callback('INITIAL_SESSION',window.syntheticStudySession));return {data:{subscription:{unsubscribe(){}}}};},
 getSession:async()=>({data:{session:window.syntheticStudySession}})
},rpc:async()=>({data:null,error:null})})};`;
const browser=await chromium.launch({executablePath:process.env.STUDY_CHROME_BIN});
const results=[];
async function run(kind){
 const isOriginal=kind==='original';
 const origin=isOriginal?referenceOrigin:candidateOrigin;
 const ctx=await browser.newContext({serviceWorkers:'block',viewport:mobile?{width:390,height:844}:{width:1280,height:900},isMobile:mobile,hasTouch:mobile,timezoneId:'Europe/Dublin',locale:'en-IE',colorScheme:isDark?'dark':'light',deviceScaleFactor:1});
 try{
  await ctx.routeWebSocket('**/*',ws=>ws.close());
  await ctx.route('**/*',async route=>{
   const url=new URL(route.request().url()), method=route.request().method();
   if(url.origin===origin&&method==='GET')return route.continue();
   if(method==='GET'&&url.href===archiveOrigin+'manifest.json')return route.fulfill({headers:{'access-control-allow-origin':origin},json:archiveFixture});
   if(method==='GET'&&url.href.startsWith(archiveOrigin)&&archiveFixture.some(row=>url.href===archiveOrigin+row.file))return route.fulfill({headers:{'access-control-allow-origin':origin},contentType:'application/pdf',body:pdfFixture});
   if(!pwa&&method==='GET'&&url.origin==='https://cdn.jsdelivr.net'&&/^\/npm\/pdfjs-dist@(3\.11\.174|6\.5\.438)\/(?:legacy\/)?build\/pdf(?:\.worker)?\.min\.m?js$/.test(url.pathname))return route.continue();
   if(isOriginal&&url.host==='cdn.jsdelivr.net'&&url.pathname.endsWith('/supabase.js'))return route.fulfill({contentType:'application/javascript',body:legacyClient});
   if(!isOriginal&&url.origin==='https://qsvttqhjbrxoqynwvqwt.supabase.co'){
    const headers={'access-control-allow-origin':origin,'access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS'};
    if(method==='OPTIONS')return route.fulfill({status:204,headers});
    if(method==='GET'&&url.pathname==='/auth/v1/user')return route.fulfill({headers,json:user});
    if(method==='GET'&&url.pathname==='/rest/v1/study_state'){
     if(url.searchParams.get('user_id')!=='eq.'+user.id)throw Error('Incorrect synthetic owner filter');
     return route.fulfill({headers,json:[{user_id:user.id,state:snapshot,updated_at:revision}]});
    }
    if(method==='GET'&&url.pathname.startsWith('/rest/v1/'))return route.fulfill({headers,json:[]});
    if(method==='POST'&&url.pathname==='/rest/v1/feature_events')return route.fulfill({status:201,headers,body:''});
   }
   return route.abort();
  });
  await ctx.addInitScript(({snapshot,stored,revision,isOriginal,variant})=>{
   if(isOriginal){
    window.syntheticStudyRow={state:snapshot,updated_at:revision};
    window.syntheticStudySession=stored;
    localStorage.setItem('simple-study-v1',JSON.stringify(snapshot));
    localStorage.setItem('simple-study-v1:userId',stored.user.id);
    localStorage.setItem('simple-study-v1:updatedAt',String(Date.parse(revision)));
    localStorage.setItem('simple-study-v1:cloudRevision',revision);
   }else localStorage.setItem('studylc-react-staging-'+variant,JSON.stringify(stored));
  },{snapshot,stored,revision,isOriginal,variant});
  const page=await ctx.newPage();
  await page.clock.setFixedTime(now);
  page.setDefaultTimeout(8500);
  page.on('pageerror',error=>results.push({kind,error:error.message}));
  await ctx.tracing.start({screenshots:true,snapshots:true});
  await page.goto(origin+(pwa?'/mobile/':'/'),{waitUntil:'domcontentloaded'});
  const action=key=>page.locator('[data-action="'+key+'"]').first();
  const button=name=>page.getByRole('button',{name,exact:true});
  const deck=()=>isOriginal?page.locator('[data-action=open-flashcard-deck][data-deck=fixture-deck]').first():page.getByRole('button',{name:/Fixture Arithmetic/}).first();
  const snapshots=pwa?[
   ['pwa-library',()=>deck().waitFor()],
   ['pwa-deck',async()=>{await deck().tap();await page.getByRole('heading',{name:'Fixture Arithmetic',exact:true}).waitFor();}],
   ['pwa-card-front',async()=>{await page.getByRole('button',{name:/Flip through/}).tap();await button('Flip card').waitFor();}],
   ['pwa-card-back',async()=>{await button('Flip card').tap();await page.locator(isOriginal?'.fc-card.flipped .fc-face.back':'.fc-legacy-card.flipped .fc-legacy-face.back').filter({hasText:'Four'}).waitFor();}],
   ['pwa-card-swipe',async()=>{
    await button('Flip card').evaluate(card=>{
     const start=new Touch({identifier:1,target:card,clientX:240,clientY:180});
     const end=new Touch({identifier:1,target:card,clientX:110,clientY:186});
     card.dispatchEvent(new TouchEvent('touchstart',{touches:[start],bubbles:true}));
     card.dispatchEvent(new TouchEvent('touchend',{changedTouches:[end],touches:[],bubbles:true}));
    });
    await page.locator(isOriginal?'.fc-card .fc-face.front':'.fc-legacy-card .fc-legacy-face.front').filter({hasText:'Three plus three'}).waitFor();
   }],
  ]:[
   ['dashboard',()=>page.getByRole('heading',{name:/Good morning, Aoife/}).waitFor()],
   ['setup-recall',async()=>{await (isOriginal?page.locator('#sparky-recall'):button('Need Sparky?')).click();await page.getByText(/don't see a sleep schedule yet/).waitFor();}],
   ['dashboard-event',async()=>{await (isOriginal?page.locator('#mascot-close'):button('Dismiss')).click();await (isOriginal?page.locator('[data-action="open-event"]').filter({hasText:'Maths class'}).first():page.getByRole('button',{name:/View timetable details: Maths class/}).first()).click();await page.getByRole('dialog',{name:'Maths class',exact:true}).waitFor();}],
   ['dashboard-task',async()=>{const event=page.getByRole('dialog',{name:'Maths class',exact:true});await event.getByRole('button',{name:/^Finish algebra worksheet/}).click();await page.getByRole('dialog',{name:'Edit task',exact:true}).getByLabel('Task',{exact:true}).waitFor();}],
   ['search-empty',async()=>{await page.getByRole('dialog',{name:'Edit task',exact:true}).getByRole('button',{name:'Cancel',exact:true}).click();await button('Search').press('Enter');await page.getByText('Type at least 2 characters.',{exact:true}).waitFor();}],
   ['search-results',async()=>{const search=page.getByRole('dialog',{name:'Search',exact:true});await search.getByPlaceholder(/Search tasks, subjects/).fill('algebra');await search.getByText('Finish algebra worksheet',{exact:true}).waitFor();}],
   ['search-task',async()=>{const search=page.getByRole('dialog',{name:'Search',exact:true});await search.getByText('Finish algebra worksheet',{exact:true}).click();await page.getByRole('dialog',{name:'Edit task',exact:true}).getByLabel('Task',{exact:true}).waitFor();}],
   ['sparky',async()=>{await page.getByRole('dialog',{name:'Edit task',exact:true}).getByRole('button',{name:'Cancel',exact:true}).click();await (isOriginal?page.locator('#ai-chat-toggle'):button('Ask Sparky')).click();await page.getByPlaceholder('Ask Sparky, or attach a timetable photo...').waitFor();}],
   ['settings',async()=>{await (isOriginal?page.locator('#ai-chat-close'):button('Close Sparky')).click();if(isOriginal)await action('open-settings').press('Enter');else await button('Settings').click();await page.getByRole('dialog',{name:'Settings',exact:true}).getByLabel('First name',{exact:true}).waitFor();}],
   ['study-preferences',async()=>{const settings=page.getByRole('dialog',{name:'Settings',exact:true});await (isOriginal?action('open-study-preferences'):settings.getByRole('button',{name:'Edit',exact:true})).click();await page.getByRole('dialog',{name:'Study preferences',exact:true}).waitFor();}],
   ['timetable',async()=>{const preferences=page.getByRole('dialog',{name:'Study preferences',exact:true});await preferences.getByRole('button',{name:'Cancel',exact:true}).click();await nav('timetable','Timetable');await page.getByRole('heading',{name:'Your weekly schedule',exact:true}).waitFor();}],
   ['timetable-add',async()=>{await (isOriginal?action('open-event-form'):button('Add to timetable')).click();await page.getByRole('dialog',{name:'Add to timetable',exact:true}).waitFor();}],
   ['study',async()=>{await page.getByRole('dialog',{name:'Add to timetable',exact:true}).getByRole('button',{name:'Cancel',exact:true}).click();await nav('study','Study');await page.getByText('Review: Equations',{exact:true}).waitFor();}],
   ['study-topic-history',async()=>{if(isOriginal)await page.locator('.study-item-main[data-topic=equations]').click();else await page.getByRole('button',{name:/Review: Equations/}).click();await page.getByRole('dialog',{name:'Equations',exact:true}).waitFor();}],
   ['study-log',async()=>{await closeDialogIfVisible();await button('Log this').first().click();await page.getByPlaceholder('What did you actually study?').waitFor();}],
   ['study-mode-start',async()=>{await button('Cancel').last().click();await page.getByRole('button',{name:/Start Study Mode/}).click();await page.getByRole('dialog',{name:'Start Study Mode',exact:true}).waitFor();}],
   ['study-mode-task',async()=>{await page.getByRole('button',{name:/^Just start/}).click();await button('Finish task').waitFor();}],
   ['study-mode-choice',async()=>{await button('Finish task').click();await button('Take a break, then next task').waitFor();}],
   ['study-mode-break',async()=>{await button('Take a break, then next task').click();await page.getByRole('button',{name:/Play a quick game/}).waitFor();}],
   ['study-mode-review',async()=>{await (isOriginal?action('sm-finish-now'):page.getByRole('button',{name:/Finish guided session|⏹ Finish session/})).click();await page.getByRole('heading',{name:isOriginal?'What did you study?':'Session summary',exact:true}).waitFor();}],
   ['study-mode-scheduled',async()=>{
    if(isOriginal)await page.locator('[data-action=sm-save-log]').press('Enter');else {page.once('dialog',dialog=>dialog.accept());await button('Discard session').click();}
    await page.clock.setFixedTime(new Date('2026-12-13T14:35:00Z'));
    await page.getByRole('button',{name:/Start Study Mode/}).click();
    await (isOriginal?page.locator('#study-mode-overlay'):page.getByRole('dialog',{name:'Study Mode',exact:true})).getByText('Review: Equations',{exact:true}).waitFor();
   }],
   ['study-mode-compact',async()=>{await (isOriginal?action('sm-minimize'):page.getByRole('button',{name:/Minimize — I need to check something/})).click();await (isOriginal?page.locator('#study-mode-pip'):page.getByRole('region',{name:'Active guided study',exact:true})).waitFor();}],
   ['tasks',async()=>{await nav('tasks','Tasks');await page.getByText('Finish algebra worksheet',{exact:true}).waitFor();}],
   ['tasks-add',async()=>{await button('+ Add task').click();await page.getByRole('dialog',{name:'Add task',exact:true}).getByLabel('Time needed (minutes)',{exact:true}).waitFor();}],
   ['tasks-project',async()=>{const task=page.getByRole('dialog',{name:'Add task',exact:true});await task.getByRole('combobox',{name:'Type',exact:true}).selectOption('project');await task.getByLabel('Important / graded').waitFor();}],
   ['classes',async()=>{await page.getByRole('dialog',{name:'Add task',exact:true}).getByRole('button',{name:'Cancel',exact:true}).click();await nav('classes','Classes');await page.getByRole('button',{name:isOriginal?/Mathematics/:/^Mathematics$/}).first().waitFor();}],
   ['class-duplicate-review',async()=>{await button('Review and clean up').click();const modal=page.getByRole('dialog',{name:'Clean up duplicate classes',exact:true});await modal.waitFor();const second=modal.getByRole('checkbox').nth(1);if(await second.isChecked())throw Error('The second exact duplicate should start unticked');}],
   ['class-duplicate-choice',async()=>{const modal=page.getByRole('dialog',{name:'Clean up duplicate classes',exact:true});await modal.getByRole('checkbox').nth(1).check();await modal.getByRole('checkbox').nth(2).uncheck();}],
   ['subject-default',async()=>{await page.getByRole('dialog',{name:'Clean up duplicate classes',exact:true}).getByRole('button',{name:'Cancel',exact:true}).click();await page.getByRole('button',{name:isOriginal?/Mathematics/:/^Mathematics$/}).first().click();await page.getByRole('heading',{name:'Mathematics',exact:true}).waitFor();}],
   ['subject-performance',async()=>{await page.locator('.performance-summary-card').first().click();await page.getByRole('dialog',{name:'Mathematics performance'}).waitFor();}],
   ['subject-topics',async()=>{await closeDialogIfVisible();await page.getByRole('button',{name:'Topics',exact:true}).or(page.getByRole('tab',{name:'Topics',exact:true})).click();await page.getByText('Equations',{exact:true}).first().waitFor();}],
   ['subject-topic-history',async()=>{await (isOriginal?page.locator('[data-action="open-topic-detail"]').filter({hasText:'Equations'}):page.getByRole('button',{name:'Equations',exact:true})).click();await page.getByRole('dialog',{name:'Equations',exact:true}).waitFor();}],
   ['notebook',async()=>{await closeDialogIfVisible();await page.getByRole('button',{name:'Notes',exact:true}).or(page.getByRole('tab',{name:'Notes',exact:true})).click();await page.getByRole('button',{name:/Algebra/}).first().waitFor();}],
   ['notebook-document',async()=>{if(isOriginal)await page.locator('[data-notes-action=open-note]').first().click();else await page.getByRole('button',{name:/Algebra/}).first().click();}],
   ['tests-exams',async()=>{await closeNotebookIfVisible();await nav('tests-exams','Tests & Exams');await page.getByText('Synthetic maths test',{exact:true}).first().waitFor();}],
   ['flashcard-library',async()=>{await nav('flashcards','Flashcards');await page.getByText('Fixture Arithmetic',{exact:true}).first().waitFor();}],
   ['flashcard-deck',async()=>{await (isOriginal?page.locator('[data-action=open-flashcard-deck][data-deck=fixture-deck]').first():page.getByRole('button',{name:/Fixture Arithmetic/}).first()).click();await page.getByRole('heading',{name:'Fixture Arithmetic',exact:true}).waitFor();}],
   ['vocabulary',async()=>{await closeNotebookIfVisible();await nav('classes','Classes');await page.getByRole('button',{name:isOriginal?/French/:/^French$/}).first().click();await button('Word Bank').click();await page.getByText('je pense que',{exact:true}).waitFor();}],
   ['add-phrase',async()=>{await button('+ Add phrase').click();await page.getByRole('dialog',{name:'Add a phrase'}).waitFor();}],
   ['verbs',async()=>{await button('Cancel').click();await page.getByRole('button',{name:'Verbs',exact:true}).click();await page.getByText('aller',{exact:true}).waitFor();}],
   ['verb-detail',async()=>{if(isOriginal)await action('open-verb-detail').click();else await button('aller').click();await page.getByText('vais',{exact:true}).waitFor();}],
   ['synonyms',async()=>{await closeDialogIfVisible();await page.getByRole('button',{name:'Synonyms',exact:true}).click();await page.getByText('beau',{exact:true}).waitFor();}],
   ['essay',async()=>{await button('Essay Marking').click();await page.getByText('Mark my work',{exact:true}).waitFor();}],
   ['essay-history',async()=>{if(isOriginal)await action('view-essay-history').click();else await page.getByRole('button',{name:/1 Dec/}).first().click();await page.getByText('A clear sentence.',{exact:true}).waitFor();}],
   ['papers-subjects',async()=>{await closeDialogIfVisible();await nav('exam-papers','Past Papers');await page.getByRole('heading',{name:variant==='lc'?'Leaving Certificate — Past Papers':'Junior Cycle — Past Papers',exact:true}).waitFor();await page.getByRole('button',{name:/Mathematics.*2 papers/}).waitFor();}],
   ['papers-year',async()=>{await page.getByRole('button',{name:/Mathematics.*2 papers/}).click();await page.getByRole('heading',{name:'Mathematics — Past Papers',exact:true}).waitFor();await page.getByRole('button',{name:'Open marking scheme',exact:true}).first().waitFor();}],
   ['papers-topic-search',async()=>{await page.getByText('AI topic search',{exact:true}).click();await page.getByPlaceholder(/Search a topic across every paper below/).waitFor();}],
   ['paper-viewer',async()=>{const paper=isOriginal?page.locator('[data-action=examp-open-paper][data-file="'+variant+'/maths/2025/paper.pdf"]'):page.getByRole('button',{name:'Open Mathematics 2025 Higher Level english-version',exact:true});await paper.click();const canvas=isOriginal?page.locator('canvas.exam-pdf-canvas').first():page.getByRole('img',{name:'Rendered PDF page 1',exact:true});await canvas.waitFor({timeout:25_000});await canvas.evaluate(canvas=>new Promise((resolve,reject)=>{let attempts=0;function check(){if(canvas.width>300&&canvas.height>400){const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;if(pixels.some((pixel,index)=>index%4===0&&pixel<130&&pixels[index+3]>0))return resolve();}if(++attempts>200)return reject(Error('PDF page did not paint'));requestAnimationFrame(check);}check();}));}],
   ['paper-viewer-answer-tool',async()=>{await button('+ Answer box').click();if(isOriginal)await page.locator('.exam-page-wrap.tool-text').first().waitFor();else if(await button('+ Answer box').getAttribute('aria-pressed')!=='true')throw Error('Answer box tool not active');}],
   ['quadratic-empty',async()=>{await openTool('quadratic-solver','Quadratic Solver');await page.getByText('Enter a, b and c to see the roots.',{exact:true}).waitFor();}],
   ['quadratic-roots',async()=>{await fillCoefficients([['a','2'],['b','-3'],['c','1']]);await page.locator('.quad-root').nth(1).waitFor();await page.getByRole('heading',{name:'Graph',exact:true}).waitFor();}],
   ['quadratic-decimal',async()=>{await button('Decimals').click();await page.getByText('x = 0.5',{exact:true}).waitFor();}],
   ['equations-results',async()=>{await openTool('simultaneous-equation-solver','Simultaneous Equations');await fillCoefficients([['a₁','2'],['b₁','1'],['c₁','5'],['a₂','1'],['b₂','3'],['c₂','5']]);await page.locator('.cao-subject-chip').nth(1).waitFor();}],
   ['motion-results',async()=>{await openTool('suvat-calculator','Motion Solver');await fillCoefficients([['u (m/s)','0'],['a (m/s²)','2'],['t (s)','5']]);await page.getByText('25 m',{exact:true}).waitFor();}],
   ['trigonometry-results',async()=>{await openTool('trigonometry-solver','Trigonometry Solver');await fillCoefficients([['Opposite (units)','3'],['Adjacent (units)','4']]);await page.getByText('36.869898°',{exact:true}).waitFor();}]

  ];
  async function openTool(slug,title){
   await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
   await nav('tools','Tools');
   await page.locator('a[href="/'+slug+'"]').filter({hasText:title}).first().click();
   await page.getByRole('heading',{name:title,exact:true}).waitFor();
  }
  async function fillCoefficients(values){
   for(const [label,value] of values)await page.getByLabel(label,{exact:true}).fill(value);
  }
  async function closeNotebookIfVisible(){
   const close=isOriginal?page.locator('[data-notes-action=close-workspace]').first():button('Done').first();
   if(await close.isVisible())await close.click();
  }
  async function closeDialogIfVisible(){
   const dialog=page.getByRole('dialog').last();
   if(await dialog.isVisible())await dialog.getByRole('button',{name:'Close',exact:true}).last().click();
  }
  async function nav(action,label){
   if(isOriginal)await page.locator('[data-action=view][data-view="'+action+'"]').first().click();
   else await page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:label,exact:true}).click();
  }
  for(const [state,step] of snapshots){
      try{
    await step();
    await page.screenshot({path:output+'/'+kind+'-'+state+'.png',animations:'disabled'});
    const structure=await page.locator('body').evaluate(body=>Array.from(body.querySelectorAll('h1,h2,[role=dialog],dialog[open]')).flatMap(node=>{
     const element=node,rect=element.getBoundingClientRect();
     return rect.width&&rect.height?[{tag:element.tagName,text:element.getAttribute('aria-label')||element.textContent.trim(),top:Math.round(rect.top),left:Math.round(rect.left),width:Math.round(rect.width),height:Math.round(rect.height)}]:[];
    }));
    results.push({kind,state,capture:true,url:page.url(),structure});
   }catch(error){results.push({kind,state,error:String(error)});}
  }
  await ctx.tracing.stop({path:output+'/'+kind+'-trace.zip'});
 }finally{await ctx.close();}
}
try{await Promise.all(['original','candidate'].filter(kind=>!process.env.STUDY_CAPTURE_ONLY||kind===process.env.STUDY_CAPTURE_ONLY).map(run));}
finally{await browser.close();await writeFile(output+'/results.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results.map(({structure,...result})=>result),null,2));}


if(results.some(result=>result.error))process.exitCode=1;
