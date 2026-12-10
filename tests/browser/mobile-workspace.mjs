/** Isolated mobile UI/gesture and draft safety fixture. No account or network. */
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { build } from 'vite';

const [bundle]=await build({
 configFile:false,logLevel:'error',
 define:{'process.env.NODE_ENV':JSON.stringify('production')},
 build:{write:false,lib:{entry:fileURLToPath(new URL('./fixtures/mobile-workspace.tsx',import.meta.url)),formats:['es']}}
});
const module=bundle.output.find(asset=>asset.type==='chunk');
assert.ok(module);
const browser=await chromium.launch();
try{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const page=await context.newPage();
 page.setDefaultTimeout(5000);
 const errors=[];
 page.on('pageerror',error=>errors.push(String(error)));
 const origin='https://mobile.example.test';
 await page.route('**/*',route=>{
  const url=route.request().url();
  if(url===origin+'/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html data-surface="mobile"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div><script type="module" src="/fixture.js"></script></body></html>'});
  if(url===origin+'/fixture.js')return route.fulfill({contentType:'application/javascript',body:module.code});
  return route.abort();
 });
 await page.goto(origin);
 await page.getByRole('heading',{name:'first'}).waitFor();
 const tools=page.getByRole('group',{name:'Flashcard tools'});
 await page.getByRole('textbox',{name:'Practice answer'}).fill('unsubmitted practice');
 // The mobile workspace must not block a swipe on its study-card surface.
 await page.locator('[data-fixture-card]').evaluate(card=>{
  const start=new Touch({identifier:1,target:card,clientX:200,clientY:100});
  const end=new Touch({identifier:1,target:card,clientX:100,clientY:100});
  card.dispatchEvent(new TouchEvent('touchstart',{touches:[start],bubbles:true}));
  card.dispatchEvent(new TouchEvent('touchend',{changedTouches:[end],touches:[],bubbles:true}));
 });
 await page.getByText('Card 2',{exact:true}).waitFor();
 await tools.getByRole('button',{name:'Edit decks'}).click();
 const draft=page.getByRole('textbox',{name:'Draft answer'});
 await draft.fill('unsaved draft');
 await page.getByText(/You have unsaved edits/).waitFor();
 const beforeUnload=()=>page.evaluate(()=>{
  const event=new Event('beforeunload',{cancelable:true});
  window.dispatchEvent(event);
  return event.defaultPrevented;
 });
 assert.equal(await beforeUnload(),true);
 await tools.getByRole('button',{name:'Recover drafts'}).click();
 await page.getByText('Recovery fixture').waitFor();
 assert.equal(await draft.count(),0);
 await tools.getByRole('button',{name:'Study'}).click();
 assert.equal(await page.getByRole('textbox',{name:'Practice answer'}).inputValue(),'unsubmitted practice');
 await page.getByText('Card 2',{exact:true}).waitFor();
 await tools.getByRole('button',{name:'Edit decks'}).click();
 assert.equal(await draft.inputValue(),'unsaved draft');
 await page.getByRole('button',{name:'Start fixture save'}).click();
 assert.equal(await tools.getByRole('button',{name:'Study'}).isDisabled(),true);
 await page.getByRole('button',{name:'Confirm fixture save'}).click();
 await page.getByText('Saved: unsaved draft').waitFor();
 await page.getByText(/You have unsaved edits/).waitFor({state:'detached'});
 assert.equal(await beforeUnload(),false);
 await draft.fill('first owner only');
 await page.getByRole('button',{name:'Change fixture owner'}).click();
 await page.getByRole('heading',{name:'second'}).waitFor();
 await tools.getByRole('button',{name:'Edit decks'}).click();
 assert.equal(await draft.inputValue(),'');
 assert.equal(await beforeUnload(),false);
 assert.deepEqual(errors,[]);
 await context.close();
 console.log('Mobile workspace preserves local forms, gates pending saves, allows study swipe and isolates owner remounts.');
}finally{await browser.close();}
