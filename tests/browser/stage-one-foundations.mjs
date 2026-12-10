import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {build} from 'vite';
export async function checkFoundationComponents(){
 const [bundle]=await build({configFile:false,logLevel:'error',define:{'process.env.NODE_ENV':JSON.stringify('production'),__STUDY_SITE_VARIANT__:JSON.stringify('lc'),__STUDY_DESIGN_PREVIEW__:'false'},build:{write:false,lib:{entry:fileURLToPath(new URL('./fixtures/stage-one-foundations.tsx',import.meta.url)),formats:['es']}}});
 const module=bundle.output.find(asset=>asset.type==='chunk');assert.ok(module);
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage();page.setDefaultTimeout(5000);const errors=[];page.on('pageerror',error=>errors.push(String(error)));
  const origin='https://foundations.example.test';
  await page.route('**/*',route=>{
   const url=route.request().url();
   if(url===origin+'/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><body><div id="root"></div><script type="module" src="/fixture.js"></script></body></html>'});
   if(url===origin+'/fixture.js')return route.fulfill({contentType:'application/javascript',body:module.code});
   return route.abort();
  });
  await page.goto(origin);
  const social=page.getByRole('region',{name:'Social fixture'});
  const notice=social.getByRole('region',{name:'Chat and multiplayer notifications'});
  await notice.getByRole('button',{name:'Chat activity · 0 unread rooms · 1 invitations'}).waitFor();
  await social.getByRole('button',{name:'Receive activity'}).click();
  await notice.getByRole('button',{name:'Chat activity · 2 unread rooms · 1 invitations'}).waitFor();
  await notice.getByRole('button',{name:'Chat activity · 2 unread rooms · 1 invitations'}).click();
  await social.getByText('Navigation attempts: 1',{exact:true}).waitFor();
  await notice.getByRole('button',{name:'Chat activity · 2 unread rooms · 1 invitations'}).waitFor();
  await social.getByRole('button',{name:'Open room A'}).click();
  await notice.getByRole('button',{name:'Chat activity · 1 unread rooms · 1 invitations'}).waitFor();
  await social.getByRole('button',{name:'Open room B'}).click();
  await notice.getByRole('button',{name:'Chat activity · 0 unread rooms · 1 invitations'}).waitFor();
  await social.getByRole('button',{name:'Switch social owner'}).click();
  await notice.getByRole('button',{name:/Chat activity/}).waitFor({state:'detached'});
  const physics=page.locator('[aria-label="Physics cohort"]');
  await physics.getByText('Written examination: 60%',{exact:true}).waitFor();
  await physics.getByText('Physics in Practice Investigation: 40%',{exact:true}).waitFor();
  const maths=page.locator('[aria-label="Maths cohort"]');
  await maths.getByText(/plans redevelopment no earlier than 2028/).waitFor();
  assert.equal(await maths.getByText(/60%/).count(),0);
  const jc=page.locator('[aria-label="Junior cycle"]');
  await jc.getByText(/Official Junior Cycle subject specification/).waitFor();
  assert.match(await jc.getByRole('link',{name:'Check official curriculum and assessment guidance'}).getAttribute('href'),/junior-cycle/);
  assert.deepEqual(errors,[]);
  console.log('Stage-one curriculum and notification components passed');
 }finally{await browser.close();}
}
