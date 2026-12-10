/** Isolated mobile UI/gesture and draft safety fixture. No account or network. */
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { build } from 'vite';

const [bundle]=await build({
 configFile:false,logLevel:'error',
 define:{'process.env.NODE_ENV':JSON.stringify('production'),__STUDY_SITE_VARIANT__:JSON.stringify('lc'),__STUDY_DESIGN_PREVIEW__:'false'},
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
 // Exercise the real shared flashcard editor, not just the guard fixture.
 await page.getByRole('button',{name:'Open actual editor fixture'}).click();
 await page.getByRole('heading',{name:'first actual editor'}).waitFor();
 await tools.getByRole('button',{name:'Edit decks'}).click();
 await page.getByLabel('Private deck').selectOption('deck');
 await page.getByRole('button',{name:'Add card',exact:true}).click();
 await page.getByLabel('Card prompt').fill('Actual mobile draft');
 await page.getByLabel('Card answer').fill('Retain until receipt');
 await page.getByText('Unfinished form saved on this device.',{exact:true}).waitFor();
 await page.getByText(/You have unsaved edits/).waitFor();
 // The actual owner workspace is destroyed and recreated; restore from storage,
 // not from a hidden component or its parent state.
 await page.getByRole('button',{name:'Change fixture owner'}).click();
 await page.getByRole('heading',{name:'second actual editor'}).waitFor();
 await tools.getByRole('button',{name:'Edit decks'}).click();
 assert.equal(await page.getByRole('button',{name:'Resume saved form'}).count(),0);
 await page.getByRole('button',{name:'Change fixture owner'}).click();
 await page.getByRole('heading',{name:'first actual editor'}).waitFor();
 await tools.getByRole('button',{name:'Edit decks'}).click();
 await page.getByRole('button',{name:'Resume saved form'}).click();
 assert.equal(await page.getByLabel('Card prompt').inputValue(),'Actual mobile draft');
 assert.equal(await page.getByLabel('Card answer').inputValue(),'Retain until receipt');
 await page.getByText(/You have unsaved edits/).waitFor();
 await tools.getByRole('button',{name:'Study'}).click();
 await page.getByRole('button',{name:'Attempt leave actual editor'}).click();
 assert.equal(await page.getByText('Leave allowed',{exact:true}).count(),0);
 await tools.getByRole('button',{name:'Edit decks'}).click();
 assert.equal(await page.getByLabel('Card prompt').inputValue(),'Actual mobile draft');
 await page.getByRole('button',{name:'Save card',exact:true}).click();
 await page.getByRole('button',{name:'Reject actual save'}).waitFor();
 assert.equal(await tools.getByRole('button',{name:'Study'}).isDisabled(),true);
 assert.equal(await page.getByLabel('Card answer').isDisabled(),true);
 await page.getByRole('button',{name:'Reject actual save'}).click();
 await page.getByText('Fixture save not confirmed',{exact:true}).waitFor();
 await page.getByText(/You have unsaved edits/).waitFor();
 assert.equal(await page.getByLabel('Card answer').inputValue(),'Retain until receipt');
 await page.getByRole('button',{name:'Save card',exact:true}).click();
 await page.getByRole('button',{name:'Confirm actual save'}).click();
 await page.getByText('Fixture receipt confirmed',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Edit Actual mobile draft',exact:true}).waitFor();
 await page.getByText(/You have unsaved edits/).waitFor({state:'detached'});
 assert.equal(await page.evaluate(()=>Object.keys(localStorage).filter(key=>key.startsWith('study-react:flashcard-form:v1:lc:first:')).length),0);
 await page.getByRole('button',{name:'Resume saved form'}).waitFor({state:'detached'});
 assert.equal(await beforeUnload(),false);
 await page.getByRole('button',{name:'Attempt leave actual editor'}).click();
 await page.getByText('Leave allowed',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Edit Actual mobile draft',exact:true}).click();
 await page.getByLabel('Card answer').fill('First owner secret');
 await page.getByRole('button',{name:'Change fixture owner'}).click();
 await page.getByRole('heading',{name:'second actual editor'}).waitFor();
 await tools.getByRole('button',{name:'Edit decks'}).click();
 await page.getByLabel('Private deck').selectOption('deck');
 await page.getByRole('button',{name:'Edit second prompt',exact:true}).click();
 assert.equal(await page.getByLabel('Card answer').inputValue(),'Original answer');
 page.once('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 await page.getByText(/You have unsaved edits/).waitFor({state:'detached'});
 assert.deepEqual(errors,[]);
 await context.close();
 console.log('Mobile workspace preserves local forms, gates pending saves, allows study swipe and isolates owner remounts.');
}finally{await browser.close();}
