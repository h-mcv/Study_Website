import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {createClient} from '@supabase/supabase-js';
import {chromium} from 'playwright';
import {build,preview} from 'vite';

// Dedicated real staging integration check. Never a real student's account.
// This is opt-in. The password stays in this process, never in the repo/logs.
const project='https://qsvttqhjbrxoqynwvqwt.supabase.co';
const key=process.env.STUDY_STAGING_PUBLIC_KEY;
const runId=process.env.GITHUB_RUN_ID;
if(!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key??'')||!/^\d+$/.test(runId??''))throw Error('Explicit staging fixture runner configuration required.');
const email='stage-one-auth-'+runId+'@example.invalid';
const password=randomBytes(32).toString('base64url');
const client=createClient(project,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const tmp=await mkdtemp(path.join(tmpdir(),'study-real-staging-auth-'));
let browser,server,signed=false;
const archive='https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/';
const renderer='https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/';
function fail(label,error){throw Error(label+' ('+String(error?.code??error?.status??'unavailable')+')');}
async function readState(userId){
 const result=await client.from('study_state').select('state,updated_at').eq('user_id',userId).maybeSingle();
 if(result.error)fail('Fixture study-state read failed',result.error);return result.data;
}
try{
 const signup=await client.auth.signUp({email,password,options:{data:{stageOneFixture:runId}}});
 if(signup.error)fail('Reserved disposable staging sign-up refused',signup.error);
 let session=signup.data.session;
 if(!session){
  console.log('Reserved synthetic account created; confirmation required before password sign-in.');
  // The operator may confirm only this exact reserved fixture via staging SQL.
  for(let n=0;n<12&&!session;n++){
   await delay(10000);
   const login=await client.auth.signInWithPassword({email,password});
   if(login.error&&login.error.code!=='email_not_confirmed')fail('Staging password sign-in refused',login.error);
   session=login.data.session;
  }
 }
 if(!session)throw Error('Synthetic staging email confirmation was not completed.');
 signed=true;
 const verified=await client.auth.getUser();
 if(verified.error||verified.data.user?.email!==email||verified.data.user?.user_metadata?.stageOneFixture!==runId)throw Error('Fixture identity mismatch; no state writes performed.');
 const userId=verified.data.user.id;
 if(await readState(userId))throw Error('Disposable fixture workspace already exists; refusing replacement.');
 const base=JSON.parse(await readFile(new URL('../fixtures/legacy-flashcard-state.json',import.meta.url),'utf8'));
 const snapshot={...base,settings:{...base.settings,firstName:'Fixture',lastName:'Student',yearGroup:'6th',schoolId:'other',theme:'light',sidebarMode:'expanded'},flashcardDecks:base.flashcardDecks.filter(d=>d.id==='fixture-deck'),events:[],tasks:[],holidays:[],exams:[]};
 const created=await client.rpc('save_study_state',{p_user_id:userId,p_state:snapshot,p_expected_updated_at:null});
 if(created.error||!created.data)fail('Fixture initial verified save failed',created.error);
 browser=await chromium.launch();
 for(const variant of ['lc','jc']){
  Object.assign(process.env,{SITE_VARIANT:variant,STUDY_PARITY_SHELL:'1',STUDY_DESIGN_PREVIEW:'0',VITE_STUDY_STAGING_PUBLIC_KEY:key,STUDY_REACT_RELEASE_BUILD:'',STUDY_REACT_PRODUCTION_CANDIDATE:'',STUDY_REACT_PRODUCTION_PUBLIC_KEY:''});
  const outDir=path.join(tmp,variant);
  await build({logLevel:'error',build:{outDir}});
  server=await preview({logLevel:'error',build:{outDir},preview:{host:'127.0.0.1',port:0,strictPort:true}});
  const origin='http://127.0.0.1:'+server.httpServer.address().port;
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1280,height:900}});
  await context.route('**/*',route=>{
   const url=route.request().url();
   return new URL(url).origin===origin||new URL(url).origin===project||url.startsWith(archive)||url.startsWith(renderer)?route.continue():route.abort();
  });
  const page=await context.newPage();page.setDefaultTimeout(30000);
  const errors=[];page.on('pageerror',error=>errors.push(error.name));
  await page.goto(origin);
  await page.getByRole('button',{name:'Sign in',exact:true}).first().click();
  await page.getByLabel('Email',{exact:true}).fill(email);
  await page.getByLabel('Password',{exact:true}).fill(password);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.getByRole('heading',{name:/Good (morning|afternoon|evening), Fixture/}).waitFor();
  const nav=page.getByRole('navigation',{name:'Main navigation'});
  await nav.getByRole('link',{name:'Tasks',exact:true}).click();
  if(variant==='jc')await page.getByText('Synthetic lc homework',{exact:true}).waitFor();
  const title='Synthetic '+variant+' homework';
  await page.getByRole('button',{name:'+ Add task',exact:true}).click();
  const form=page.getByRole('dialog',{name:'Add task',exact:true});
  await form.getByLabel('Task name').fill(title);
  await form.locator('select[name="subject"]').selectOption('fixture-maths');
  await form.getByRole('button',{name:'Save task',exact:true}).click();
  await form.waitFor({state:'detached'});
  await page.getByText(title,{exact:true}).waitFor();
  await page.reload();await page.getByText(title,{exact:true}).waitFor();
  const saved=await readState(userId);assert.ok(saved?.state?.tasks?.some(t=>t.title===title),'Actual cloud task persistence');
  assert.equal(saved.state.flashcardDecks[0].id,'fixture-deck');
  await page.goto(origin+'/mobile/');
  await page.getByRole('button',{name:/Fixture Arithmetic/}).first().click();
  await page.getByRole('button',{name:/Flip through/}).click();
  await page.getByRole('button',{name:'Flip card',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'Flip card',exact:true}).getAttribute('aria-pressed'),'true');
  await page.getByRole('button',{name:'Exit',exact:true}).click();
  assert.deepEqual(errors,[]);
  console.log(variant+' real password sign-in, verified cloud task save/reload and mobile flashcard read passed.');
  await context.close();
  await new Promise(resolve=>server.httpServer.close(resolve));server=null;
 }
 console.log('Both brands used the same disposable staging account and retained both tasks.');
}finally{
 // Never log a password/session/token. Revoke fixture sessions if established.
 await browser?.close();
 if(server)await new Promise(resolve=>server.httpServer.close(resolve));
 if(signed)await client.auth.signOut({scope:'global'}).catch(()=>{});
 await rm(tmp,{recursive:true,force:true});
}
