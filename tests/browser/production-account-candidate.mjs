import assert from 'node:assert/strict';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { build,preview } from 'vite';
import sites from '../../config/site-variants.json' with {type:'json'};

// No real keys, user data or network requests. Every canonical-host and API request is intercepted.
const directory=await mkdtemp(path.join(os.tmpdir(),'study-production-candidate-'));
const project='https://rlwfxvnwekkyfslxltus.supabase.co';
const storageKey='sb-rlwfxvnwekkyfslxltus-auth-token';
const user={id:'88a77c20-9564-4a60-9127-c403a26f0bcb',aud:'authenticated',role:'authenticated',email:'synthetic@example.test',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
const exp=Math.floor(Date.now()/1000)+3600;
const token=[{alg:'HS256',typ:'JWT'},{sub:user.id,aud:'authenticated',role:'authenticated',exp}].map(value=>Buffer.from(JSON.stringify(value)).toString('base64url')).join('.')+'.synthetic-signature';
const stored={access_token:token,refresh_token:'synthetic-refresh-token',token_type:'bearer',expires_in:3600,expires_at:exp,user};
const revision='2026-01-01T10:00:00.123456+00:00';
const snapshot=JSON.parse(await readFile(new URL('../fixtures/legacy-flashcard-state.json',import.meta.url),'utf8'));
snapshot.subjectNoteSections=[{id:'fixture-section',subjectId:'fixture-maths',name:'General'}];
snapshot.subjectNotes=[{id:'fixture-note',subjectId:'fixture-maths',sectionId:'fixture-section',title:'Fixture drawing',type:'maths',board:{canvasWidth:1000,canvasHeight:640,shapes:[{id:'shape',t:'rect',x:100,y:100,w:200,h:100,color:'#123456',sw:4}]},gridSize:28,updatedAt:10}];
let browser,server;
try{
 browser=await chromium.launch({executablePath:process.env.STUDY_CHROME_BIN});
 for(const variant of ['lc','jc']){
  process.env.SITE_VARIANT=variant;
  process.env.STUDY_REACT_PRODUCTION_CANDIDATE='1';
  process.env.STUDY_REACT_PRODUCTION_PUBLIC_KEY='sb_publishable_synthetic_candidate';
  process.env.VITE_STUDY_STAGING_PUBLIC_KEY='';
  process.env.STUDY_DESIGN_PREVIEW='0';
  const outDir=path.join(directory,variant);
  await build({logLevel:'error',build:{outDir}});
  // Vite preview serves the already-built files; do not enable candidate mode for its server configuration.
  delete process.env.STUDY_REACT_PRODUCTION_CANDIDATE;
  delete process.env.STUDY_REACT_PRODUCTION_PUBLIC_KEY;
  server=await preview({logLevel:'error',build:{outDir},preview:{host:'127.0.0.1',port:0,strictPort:true}});
  const local='http://127.0.0.1:'+server.httpServer.address().port;
  const canonical=sites[variant].origin;
  const context=await browser.newContext({serviceWorkers:'block'});
  const reads=[],unexpected=[],passwordUpdates=[],writes=[],formulaRequests=[],markingRequests=[],publicNotices=[];
  let remoteSnapshot=structuredClone(snapshot),remoteRevision=revision;
  await context.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());
   if([canonical,'https://candidate-preview.example.test',sites[variant==='lc'?'jc':'lc'].origin].includes(url.origin)){
    // Fetch only from the local build; never forward browser cookies, auth or requests to live sites.
    const response=await fetch(local+url.pathname+url.search,{redirect:'manual'});
    const headers=Object.fromEntries(response.headers);delete headers['content-encoding'];delete headers['content-length'];
    return route.fulfill({status:response.status,headers,body:Buffer.from(await response.arrayBuffer())});
   }
   if(url.href==='https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/manifest.json')return route.fulfill({headers:{'access-control-allow-origin':canonical},json:[]});
   if(url.origin===project){
    const headers={'access-control-allow-origin':canonical,'access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PUT,OPTIONS','content-type':'application/json'};
    if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
    if(url.pathname==='/rest/v1/announcements'&&request.method()==='GET'){
     assert.equal(url.searchParams.get('select'),'id,kind,message,active,created_at');
     assert.ok(!request.headers().authorization||request.headers().authorization==='Bearer '+token);
     if(url.searchParams.get('target_emails')==='is.null'){
      assert.equal(request.headers().authorization,undefined);
      publicNotices.push(true);
      return route.fulfill({headers,json:[{id:2,kind:'banner',message:'Public fixture announcement',active:true,created_at:'2026-01-01T10:00:00Z'}]});
     }
     return route.fulfill({headers,json:request.headers().authorization?[{id:1,kind:'banner',message:'Verified fixture announcement',active:true,created_at:'2026-01-01T10:00:00Z'}]:[]});
    }
    assert.equal(request.headers().authorization,'Bearer '+token);
    if(url.pathname==='/auth/v1/user'&&request.method()==='PUT'){
     const body=request.postDataJSON();
     assert.equal(body.password,'Synthetic-new-password-123');
     passwordUpdates.push(true);
     return route.fulfill({headers,json:user});
    }
    if(url.pathname==='/auth/v1/logout'&&request.method()==='POST')return route.fulfill({status:204,headers});
    if(url.pathname==='/rest/v1/rpc/study_game_leaderboard'&&request.method()==='POST'){
     const body=request.postDataJSON();assert.equal(body.p_game_id,'snake');
     return route.fulfill({headers,json:{ownerId:user.id,gameId:'snake',visible:true,revision:remoteRevision,entries:[],ownRank:null,ownScore:null}});
    }
    if(url.pathname==='/rest/v1/rpc/save_study_state'&&request.method()==='POST'){
     const body=request.postDataJSON();
     assert.equal(body.p_user_id,user.id);
     assert.equal(body.p_expected_updated_at,remoteRevision);
     if(writes.length===0)assert.deepEqual(body.p_state,{...remoteSnapshot,gameSettings:{snake:{speed:'fast'}}});
     else {
      assert.equal(writes.length,1);
      const record=body.p_state.pastPapers.find(row=>row.subjectId==='fixture-maths'&&row.year===2025);
      assert.ok(record?.id);
      assert.equal(record.result.markingType,'letter');assert.equal(record.result.letter,'A');assert.equal(record.result.percent,null);
      assert.equal(record.result.notes,'Fixture manual result');
      assert.deepEqual(body.p_state.subjects,remoteSnapshot.subjects);
      assert.deepEqual(body.p_state.flashcards,remoteSnapshot.flashcards);
      assert.deepEqual(body.p_state.gameSettings,remoteSnapshot.gameSettings);
     }
     remoteSnapshot=structuredClone(body.p_state);remoteRevision=writes.length===0?'2026-01-01T10:00:01.123456+00:00':'2026-01-01T10:00:02.123456+00:00';writes.push(body);
     return route.fulfill({headers,json:remoteRevision});
    }
    if(url.pathname==='/functions/v1/ai-chat'&&request.method()==='POST'){
     const body=request.postDataJSON();const input=JSON.parse(body.contents[0].parts[0].text);
     if(input.question==='Explain the fixture concept'){
      assert.deepEqual(input,{question:'Explain the fixture concept',scheme:'Award two marks for the definition',answer:'A partial definition',max:2});
      assert.match(body.systemInstruction.parts[0].text,/untrusted/);
      markingRequests.push(input);
      const points=[{criterion:'Definition',awarded:1,available:markingRequests.length===1?3:2,feedback:'Add the missing detail.'}];
      return route.fulfill({headers,json:{candidates:[{content:{parts:[{text:JSON.stringify({points,workedAnswer:'Complete definition',next:'Revise the definition',mistakeType:'recall'})}]}}]}});
     }
     assert.equal(variant,'lc');
     assert.equal(input.query,'zzxyuniqueconcept');assert.ok(input.catalogue.some(entry=>entry.id==='circle-disc'));formulaRequests.push(input.query);
     return route.fulfill({headers,json:{candidates:[{content:{parts:[{text:JSON.stringify({id:'circle-disc'})}]}}]}});
    }
    assert.equal(request.method(),'GET');
    if(url.pathname==='/auth/v1/user'){reads.push('user');return route.fulfill({headers,json:user});}
    if(url.pathname==='/rest/v1/study_state'&&url.searchParams.get('user_id')==='eq.'+user.id){
     reads.push('state');
     return route.fulfill({headers,json:[{user_id:user.id,updated_at:remoteRevision,state:remoteSnapshot}]});
    }
   }
   unexpected.push(url.origin+url.pathname);
   return route.abort();
  });
  await context.addInitScript(({canonical,storageKey,stored,snapshot,revision})=>{
   if(location.origin!==canonical)return;
   localStorage.setItem(storageKey,JSON.stringify(stored));
   localStorage.setItem('simple-study-v1',JSON.stringify(snapshot));
   localStorage.setItem('simple-study-v1:userId',stored.user.id);
   localStorage.setItem('simple-study-v1:updatedAt',String(Date.parse(revision)));
   localStorage.setItem('simple-study-v1:cloudRevision',revision);
   localStorage.setItem('simple-study-v1:dirty','0');
  },{canonical,storageKey,stored,snapshot,revision});
  try{
   const publicPage=await context.newPage();
   await publicPage.goto(canonical+'/scientific-calculator');
   const publicNotice=publicPage.getByRole('region',{name:'Study announcement'});
   await publicNotice.getByText('Public fixture announcement',{exact:true}).waitFor();
   assert.equal(await publicPage.getByText('Verified fixture announcement',{exact:true}).count(),0);
   assert.equal(reads.length,0);assert.equal(writes.length,0);assert.ok(publicNotices.length>=1);
   await publicNotice.getByRole('button',{name:'Dismiss announcement'}).click();
   await publicNotice.waitFor({state:'detached'});
   await publicPage.goto(canonical+'/'+(variant==='lc'?'leaving-cert':'junior-cycle')+'/exam-timetable/2026/');
   await publicPage.getByRole('region',{name:'Study announcement'}).getByText('Public fixture announcement',{exact:true}).waitFor();
   assert.equal(reads.length,0);assert.equal(writes.length,0);
   await publicPage.close();
   const page=await context.newPage();
   await page.goto(canonical+'/flashcards');
   const account=page.getByRole('region',{name:'Your study account'});
   await account.getByRole('button',{name:/Fixture Arithmetic/}).first().waitFor();
   assert.ok(reads.includes('user')&&reads.includes('state'));
   await account.getByRole('region',{name:'Study announcement'}).getByText('Verified fixture announcement').waitFor();
   assert.equal(await account.getByLabel('Staging email').count(),0);
   assert.equal(await page.evaluate(()=>localStorage.getItem('simple-study-v1')),JSON.stringify(snapshot));
   // Actual core route + account writer. The intercepted RPC is the only
   // expected write; private legacy cache and unrelated records stay unchanged.
   const nav=page.getByRole('navigation',{name:'Preview'});
   await nav.getByRole('link',{name:'Games',exact:true}).click();
   assert.equal(new URL(page.url()).pathname,'/games');
   const game=account.getByRole('region',{name:'Games workspace'});
   await game.getByRole('button',{name:'Snake',exact:true}).click();
   const speed=game.getByRole('group',{name:'Speed'});
   await speed.getByRole('button',{name:'Fast',exact:true}).click();
   await game.getByText('Unsaved game progress: settings',{exact:true}).waitFor();
   await nav.getByRole('link',{name:'Classes',exact:true}).click();
   await page.getByText('Save or cancel the open account work before leaving this page.',{exact:true}).waitFor();
   assert.equal(new URL(page.url()).pathname,'/games');
   assert.equal(writes.length,0);
   await game.getByRole('button',{name:'Save game progress'}).click();
   await game.getByText('Game progress saved.',{exact:true}).waitFor();
   assert.equal(writes.length,1);
   assert.equal(remoteSnapshot.gameSettings.snake.speed,'fast');
   await page.getByText('Save or cancel the open account work before leaving this page.',{exact:true}).waitFor({state:'detached'});
   await nav.getByRole('link',{name:'Classes',exact:true}).click();
   assert.equal(new URL(page.url()).pathname,'/classes');
   await nav.getByRole('link',{name:'Games',exact:true}).click();
   await game.getByRole('button',{name:'Snake',exact:true}).click();
   assert.equal(await speed.getByRole('button',{name:'Fast',exact:true}).getAttribute('aria-pressed'),'true');
   // The account notebook keeps a form mounted until save or explicit cancel;
   // a selected crop becomes an editable, unsent question in the same account.
   await nav.getByRole('link',{name:'Classes',exact:true}).click();
   const classes=account.getByRole('region',{name:'Saved classes'});
   await classes.getByRole('button',{name:'Mathematics · 0 in progress',exact:true}).click();
   await classes.getByRole('tab',{name:'Notes',exact:true}).click();
   await classes.getByRole('button',{name:'Fixture drawing · maths',exact:true}).click();
   await classes.getByRole('button',{name:'Shapes and element editing'}).click();
   await classes.locator('[role="tab"]:disabled').filter({hasText:'Topics'}).waitFor();
   assert.equal(await classes.getByRole('tab',{name:'Topics',exact:true}).isDisabled(),true);
   await account.getByRole('button',{name:'Sign out',exact:true}).click();
   await account.getByText('Save or cancel the open notebook or game changes before continuing.',{exact:true}).waitFor();
   await nav.getByRole('link',{name:'Flashcards',exact:true}).click();
   assert.equal(new URL(page.url()).pathname,'/classes');
   await classes.getByRole('button',{name:'Cancel',exact:true}).click();
   const selectedNote=classes.getByRole('region',{name:'Selected note: Fixture drawing',exact:true});
   await selectedNote.getByText('Prepare a question for Maths Helper',{exact:true}).click();
   await selectedNote.getByRole('button',{name:'Use saved drawing'}).click();
   await selectedNote.getByRole('img',{name:'Question image to crop'}).waitFor();
   await selectedNote.getByRole('button',{name:'Select entire image'}).click();
   await selectedNote.getByRole('button',{name:'Open question in Maths Helper'}).click();
   const maths=account.getByRole('region',{name:'Maths Helper workspace'});
   await maths.getByRole('img',{name:'Prepared question photo'}).waitFor();
   assert.equal(new URL(page.url()).pathname,'/maths-helper');
   assert.match(await maths.getByLabel('Maths question').inputValue(),/read the selected question/);
   assert.equal(await maths.getByRole('button',{name:'Send question'}).isEnabled(),true);
   assert.deepEqual(unexpected,[]);
   assert.equal(writes.length,1);
   if(variant==='lc'){
    await nav.getByRole('link',{name:'Formula book',exact:true}).click();
    const formula=account.getByRole('region',{name:'Formula book'});
    await formula.getByRole('textbox',{name:'Search formula or table',exact:true}).fill('zzxyuniqueconcept');
    await formula.getByRole('button',{name:'Search',exact:true}).click();
    await formula.getByText('No local match.',{exact:true}).waitFor();assert.equal(formulaRequests.length,0);
    await formula.getByRole('button',{name:'Search with AI',exact:true}).click();
    await formula.getByText('AI suggested Circle / Disc · page 9. Check the original booklet page.',{exact:true}).waitFor();
    assert.deepEqual(formulaRequests,['zzxyuniqueconcept']);assert.equal(writes.length,1);
   }else assert.equal(await nav.getByRole('link',{name:'Formula book',exact:true}).count(),0);
   await nav.getByRole('link',{name:'Flashcards',exact:true}).click();
   await account.getByRole('button',{name:/Fixture Arithmetic/}).first().waitFor();
   await nav.getByRole('link',{name:'Maths Helper',exact:true}).click();
   await maths.getByLabel('Maths question').waitFor();
   assert.equal(await maths.getByLabel('Maths question').inputValue(),'');
   assert.equal(await maths.getByRole('img',{name:'Prepared question photo'}).count(),0);
   await nav.getByRole('link',{name:'Flashcards',exact:true}).click();
   await account.getByRole('button',{name:/Fixture Arithmetic/}).first().waitFor();
   assert.equal(await page.evaluate(()=>localStorage.getItem('simple-study-v1')),JSON.stringify(snapshot));
   // Grade recording protects the open editor and uses the same verified CAS writer.
   await nav.getByRole('link',{name:'Classes',exact:true}).click();
   await classes.getByRole('button',{name:'Mathematics · 0 in progress',exact:true}).click();
   await classes.getByRole('tab',{name:'Past papers',exact:true}).click();
   const paperResults=classes.getByRole('region',{name:'Past paper results'});
   await paperResults.getByLabel('Paper year',{exact:true}).fill('2025');
   await paperResults.getByRole('button',{name:'Record result',exact:true}).click();
   await paperResults.getByLabel('Result notes').fill('Fixture manual result');
   await classes.locator('[role="tab"]:disabled').filter({hasText:'Topics'}).waitFor();
   await account.getByRole('button',{name:'Sign out',exact:true}).click();
   await account.getByText('Save or cancel the open grade result before continuing.',{exact:true}).waitFor();
   await nav.getByRole('link',{name:'Flashcards',exact:true}).click();
   assert.equal(new URL(page.url()).pathname,'/classes');
   assert.equal(writes.length,1);
   await paperResults.getByRole('button',{name:'Save result',exact:true}).click();
   await paperResults.getByRole('button',{name:'Edit 2025 result',exact:true}).waitFor();
   assert.equal(writes.length,2);
   await classes.getByRole('tab',{name:'Topics',exact:true}).click();
   await classes.getByRole('tab',{name:'Past papers',exact:true}).click();
   await paperResults.getByText('Fixture manual result',{exact:true}).waitFor();
   await nav.getByRole('link',{name:'Flashcards',exact:true}).click();
   await account.getByRole('button',{name:/Fixture Arithmetic/}).first().waitFor();
   // Real React marking form; all AI requests are intercepted and no grade is saved.
   await nav.getByRole('link',{name:'Past papers',exact:true}).click();
   await account.getByRole('button',{name:'AI answer correction',exact:true}).click();
   const marking=account.getByRole('region',{name:'AI practice marking'});
   await marking.getByLabel('Question including number').fill('Explain the fixture concept');
   await marking.getByLabel('Relevant marking scheme excerpt').fill('Award two marks for the definition');
   await marking.getByLabel('Available marks').fill('2');
   await marking.getByLabel('Your typed answer').fill('A partial definition');
   await marking.getByRole('button',{name:'Get estimated feedback'}).click();
   await marking.getByText('The AI returned an inconsistent mark breakdown. Check the scheme excerpt and try again.',{exact:true}).waitFor();
   assert.equal(await marking.getByRole('region',{name:'Estimated marking feedback'}).count(),0);
   await marking.getByRole('button',{name:'Get estimated feedback'}).click();
   await marking.getByText('Estimated mark: 1 / 2 (50%)',{exact:true}).waitFor();
   assert.equal(markingRequests.length,2);assert.equal(writes.length,2);
   await account.getByRole('button',{name:'Sign out',exact:true}).click();
   await account.getByText('Clear the open AI marking form before continuing.',{exact:true}).waitFor();
   page.once('dialog',dialog=>dialog.accept());
   await marking.getByRole('button',{name:'Clear marking form'}).click();
   await marking.getByRole('region',{name:'Estimated marking feedback'}).waitFor({state:'detached'});
   await nav.getByRole('link',{name:'Flashcards',exact:true}).click();
   await account.getByRole('button',{name:/Fixture Arithmetic/}).first().waitFor();
   // A real fragment-shaped synthetic legacy callback, with all backend requests
   // intercepted. Verify the previously opened tab is locked before any study
   // reads can run under the recovery session.
   const beforeRecoveryReads=reads.filter(value=>value==='state').length;
   const recoveryPage=await context.newPage();
   recoveryPage.once('dialog',async dialog=>{
    assert.ok(dialog.message().includes(user.email));
    await dialog.accept();
   });
   const fragment=new URLSearchParams({access_token:token,refresh_token:stored.refresh_token,token_type:'bearer',type:'recovery'});
   await recoveryPage.goto(canonical+'/account-preview#'+fragment);
   const recovering=recoveryPage.getByRole('region',{name:'Your study account'});
   await recovering.getByRole('heading',{name:'Set a new password'}).waitFor();
   await account.getByText('Account access is locked while a password recovery attempt is active in this browser.').waitFor();
   assert.equal(await account.getByRole('button',{name:/Fixture Arithmetic/}).count(),0);
   assert.equal(new URL(recoveryPage.url()).hash,'');
   assert.equal(reads.filter(value=>value==='state').length,beforeRecoveryReads);
   const sharedKey=storageKey+':password-recovery:shared';
   assert.ok((await recoveryPage.evaluate(key=>localStorage.getItem(key),sharedKey)).endsWith(':'+user.id));
   await recoveryPage.reload();
   await recovering.getByRole('heading',{name:'Set a new password'}).waitFor();
   await recovering.getByLabel('New password',{exact:true}).fill('Synthetic-new-password-123');
   await recovering.getByLabel('Confirm new password',{exact:true}).fill('Synthetic-new-password-123');
   await recovering.getByRole('button',{name:'Update password'}).click();
   await recovering.getByLabel('Email',{exact:true}).waitFor();
   await account.getByLabel('Email',{exact:true}).waitFor();
   assert.equal(passwordUpdates.length,1);
   assert.equal(await recoveryPage.evaluate(key=>localStorage.getItem(key),sharedKey),null);
   assert.equal(await recoveryPage.evaluate(key=>localStorage.getItem(key),storageKey),null);
   assert.equal(await recoveryPage.evaluate(()=>localStorage.getItem('simple-study-v1')),JSON.stringify(snapshot));
   assert.equal(reads.filter(value=>value==='state').length,beforeRecoveryReads);
   await recoveryPage.close();

   const wrong=await context.newPage();
   const before=reads.length;
   for(const origin of ['https://candidate-preview.example.test',sites[variant==='lc'?'jc':'lc'].origin]){
    await wrong.goto(origin+'/account-preview');
    await wrong.getByRole('heading',{name:'Guest preview'}).waitFor();
    assert.equal(await wrong.getByRole('region',{name:'Your study account'}).count(),0);
   }
   assert.equal(reads.length,before);
   assert.deepEqual(unexpected,[]);
  }finally{await context.close();}
  await new Promise(resolve=>{server.httpServer.close(resolve);server.httpServer.closeAllConnections();});server=null;
  console.log(variant+' candidate verified with intercepted canonical host, legacy auth storage and wrong-origin refusal.');
 }
}finally{
 await browser?.close();
 if(server)await new Promise(resolve=>{server.httpServer.close(resolve);server.httpServer.closeAllConnections();});
 await rm(directory,{recursive:true,force:true});
}
