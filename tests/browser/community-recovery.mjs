import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {build} from 'vite';
const [bundle]=await build({configFile:false,logLevel:'error',define:{'process.env.NODE_ENV':JSON.stringify('production'),__STUDY_SITE_VARIANT__:JSON.stringify('lc'),__STUDY_DESIGN_PREVIEW__:'false'},build:{write:false,lib:{entry:fileURLToPath(new URL('./fixtures/community-recovery.tsx',import.meta.url)),formats:['es']}}});
const module=bundle.output.find(asset=>asset.type==='chunk');assert.ok(module);
const browser=await chromium.launch();
try{
 const page=await browser.newPage();page.setDefaultTimeout(5000);const errors=[];page.on('pageerror',error=>errors.push(String(error)));
 const origin='https://community.example.test';await page.route('**/*',route=>{
  const url=route.request().url();
  if(url===origin+'/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><body><div id="root"></div><script type="module" src="/fixture.js"></script></body></html>'});
  if(url===origin+'/fixture.js')return route.fulfill({contentType:'application/javascript',body:module.code});
  return route.abort();
 });
 await page.goto(origin);await page.getByRole('button',{name:'Browse Community',exact:true}).click();
 await page.getByRole('button',{name:'Preview Algebra',exact:true}).click();
 const diff=page.getByRole('region',{name:'Compare your published deck'});await diff.getByText('1 missing from your library · 1 local-only cards').waitFor();
 await diff.getByText('Review missing cards').click();await diff.getByText('Recovered answer',{exact:true}).waitFor();
 page.once('dialog',dialog=>dialog.accept());await diff.getByRole('button',{name:'Add missing cards from Community'}).click();
 await page.getByText('Missing cards restored to your account.',{exact:true}).waitFor();
 const state=JSON.parse((await page.getByText(/^Deck state:/).innerText()).slice('Deck state: '.length));
 assert.deepEqual(state[0].cards.slice(0,2).map(card=>card.id),['keep','local']);assert.equal(state[0].cards[0].learning.score,1);assert.equal(state[0].cards[2].front,'Missing');assert.equal(state[0].isPrivate,false);
 await page.getByRole('button',{name:'Browse Community',exact:true}).click();
 await page.getByRole('button',{name:'Preview Algebra',exact:true}).click();await diff.getByText('0 missing from your library · 1 local-only cards').waitFor();assert.equal(await diff.getByRole('button',{name:'Add missing cards from Community'}).count(),0);
 await page.getByRole('button',{name:'Back to Community'}).click();await page.getByRole('button',{name:'Preview Foreign deck'}).click();
 page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Report deck',exact:true}).click();await page.getByText('Report submitted for moderation.',{exact:true}).waitFor();
 await page.getByText('Fixture reports: 1',{exact:true}).waitFor();
 page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Report deck',exact:true}).click();await page.getByText('A report has already been attempted in this session.',{exact:true}).waitFor();assert.equal(await page.getByText('Fixture reports: 1',{exact:true}).count(),1);
 assert.deepEqual(errors,[]);console.log('Community reviewed missing-card restoration and foreign report confirmed; no overwrite or repeat report.');
}finally{await browser.close();}
