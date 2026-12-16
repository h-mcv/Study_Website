import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {chromium} from 'playwright';
import {build,preview} from 'vite';
import sites from '../../config/site-variants.json' with {type:'json'};

// Real production-presentation guest flow, isolated using a synthetic key.
// Canonical URLs are intercepted and served locally; no real backend access.
const directory=await mkdtemp(path.join(tmpdir(),'study-legacy-guest-'));
const project='https://rlwfxvnwekkyfslxltus.supabase.co';
const snapshot={settings:{theme:'dark',sidebarMode:'expanded'},subjects:[{id:'one',name:'Maths',color:'#335CFF',active:true}],tasks:[{id:'old-task',title:'Original guest homework',type:'homework',subjectId:'one',due:'2099-01-15',minutes:30,done:false}],events:[],customMetadata:{value:'preserve'}};
const original=JSON.stringify(snapshot);
let browser,server;
try{
 browser=await chromium.launch();
 for(const variant of ['lc','jc']){
  Object.assign(process.env,{SITE_VARIANT:variant,STUDY_PARITY_SHELL:'1',STUDY_DESIGN_PREVIEW:'0',VITE_STUDY_STAGING_PUBLIC_KEY:'',STUDY_REACT_RELEASE_BUILD:'1',STUDY_REACT_PRODUCTION_CANDIDATE:'1',STUDY_REACT_PRODUCTION_PUBLIC_KEY:'sb_publishable_synthetic_candidate'});
  const outDir=path.join(directory,variant);
  await build({logLevel:'error',build:{outDir}});
  delete process.env.STUDY_REACT_RELEASE_BUILD;delete process.env.STUDY_REACT_PRODUCTION_CANDIDATE;delete process.env.STUDY_REACT_PRODUCTION_PUBLIC_KEY;
  server=await preview({logLevel:'error',build:{outDir},preview:{host:'127.0.0.1',port:0,strictPort:true}});
  const local='http://127.0.0.1:'+server.httpServer.address().port,canonical=sites[variant].origin;
  for(const foreign of [false,true]){
   const context=await browser.newContext({serviceWorkers:'block',acceptDownloads:true});
   const unexpected=[],errors=[];
   await context.route('**/*',async route=>{
    const url=new URL(route.request().url()),method=route.request().method();
    if(url.origin===canonical){
     const result=await fetch(local+url.pathname+url.search,{redirect:'manual'});
     const headers=Object.fromEntries(result.headers);delete headers['content-encoding'];delete headers['content-length'];
     return route.fulfill({status:result.status,headers,body:Buffer.from(await result.arrayBuffer())});
    }
    if(url.origin===project&&method==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':canonical,'access-control-allow-headers':'*','access-control-allow-methods':'GET,OPTIONS'}});
    if(url.origin===project&&method==='GET'&&url.pathname==='/rest/v1/announcements')return route.fulfill({headers:{'access-control-allow-origin':canonical},json:[]});
    if(url.origin===project)unexpected.push(method+' '+url.pathname);
    return route.abort();
   });
   await context.addInitScript(({canonical,original,foreign})=>{
    if(location.origin!==canonical||localStorage.getItem('guest-recovery-fixture'))return;
    localStorage.setItem('simple-study-v1',original);
    if(foreign)localStorage.setItem('simple-study-v1:userId','another-account');
    localStorage.setItem('guest-recovery-fixture','1');
   },{canonical,original,foreign});
   const page=await context.newPage();page.setDefaultTimeout(20000);
   page.on('pageerror',error=>errors.push(String(error)));
   await page.goto(canonical+'/account-preview?section=settings');
   const settings=page.getByRole('region',{name:'Browser settings',exact:true});
   const recovery=settings.getByRole('region',{name:'Original browser recovery',exact:true});
   await recovery.getByRole('button',{name:'Review original browser copy',exact:true}).click();
   if(foreign){
    await recovery.getByText('An account owns this browser copy.',{exact:false}).waitFor();
    assert.equal(await recovery.getByRole('button',{name:'Restore into empty browser planner',exact:true}).count(),0);
   }else{
    await recovery.getByText('Original unsigned browser copy is available.',{exact:true}).waitFor();
    page.once('dialog',dialog=>{assert.match(dialog.message(),/original unsigned study data/);void dialog.accept();});
    await recovery.getByRole('button',{name:'Restore into empty browser planner',exact:true}).click();
    await recovery.getByText('Original browser copy restored.',{exact:false}).waitFor();
    await page.locator('.parity-surface[data-theme="dark"]').waitFor();
    const backups=settings.locator('details.settings-disclosure').filter({has:page.getByText('Backups',{exact:true})});
    await backups.locator('summary').click();
    const [download]=await Promise.all([page.waitForEvent('download'),backups.getByRole('button',{name:'Export browser planner',exact:true}).click()]);
    const copy=JSON.parse(await readFile(await download.path(),'utf8'));
    assert.deepEqual(copy,snapshot);
    await page.reload();await page.locator('.parity-surface[data-theme="dark"]').waitFor();
    await recovery.getByRole('button',{name:'Review original browser copy',exact:true}).click();
    assert.equal(await recovery.getByRole('button',{name:'Restore into empty browser planner',exact:true}).isEnabled(),false);
   }
   assert.equal(await page.evaluate(()=>localStorage.getItem('simple-study-v1')),original);
   assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
   await context.close();
  }
  console.log(variant+' original guest recovery, owner refusal, exact snapshot export and retained original passed.');
  await new Promise(resolve=>server.httpServer.close(resolve));server=null;
 }
}finally{if(server)await new Promise(resolve=>server.httpServer.close(resolve));await browser?.close();await rm(directory,{recursive:true,force:true});}
