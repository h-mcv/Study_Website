import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {build} from 'vite';

const browser=await chromium.launch({executablePath:process.env.STUDY_CHROME_BIN});
try{
 for(const brand of ['lc','jc']){
  const [bundle]=await build({
   configFile:false,logLevel:'error',
   define:{'process.env.NODE_ENV':'"production"',__STUDY_SITE_VARIANT__:JSON.stringify(brand),__STUDY_DESIGN_PREVIEW__:'false'},
   build:{write:false,rolldownOptions:{output:{codeSplitting:false}},lib:{entry:fileURLToPath(new URL('./fixtures/setup-assistant.tsx',import.meta.url)),formats:['es']}}
  });
  const chunk=bundle.output.find(asset=>asset.type==='chunk');
  assert.ok(chunk);
  const css=bundle.output.filter(asset=>asset.type==='asset'&&asset.fileName.endsWith('.css')).map(asset=>Buffer.from(asset.source).toString('utf8')).join('\n');
  const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'});
  page.setDefaultTimeout(7500);
  const origin='https://setup-assistant.example.test';
  const unexpected=[];
  page.on('pageerror',error=>unexpected.push(String(error)));
  await page.route('**/*',route=>{
   switch(route.request().url()){
    case origin+'/':return route.fulfill({contentType:'text/html',body:'<!doctype html><link rel="stylesheet" href="/fixture.css"><div id="app"></div><script type="module" src="/fixture.js"></script>'});
    case origin+'/fixture.js':return route.fulfill({contentType:'application/javascript',body:chunk.code});
    case origin+'/fixture.css':return route.fulfill({contentType:'text/css',body:css});
    default:unexpected.push(new URL(route.request().url()).origin);return route.abort();
   }
  });
  await page.clock.setFixedTime(new Date('2026-12-13T10:00:00Z'));
  await page.goto(origin);
  const assistant=page.getByRole('complementary',{name:'Sparky setup assistant'});
  const recall=page.getByRole('button',{name:'Need Sparky?'});
  const go=name=>assistant.getByRole('button',{name,exact:true}).click();
  await recall.click();
  await assistant.getByText("I don't see any classes yet",{exact:false}).waitFor();
  const target=page.getByRole('button',{name:'Add to timetable'});
  assert.equal(await target.evaluate(node=>node.classList.contains('setup-assistant-highlight')),true);
  await go('Dismiss');
  await recall.waitFor();
  assert.equal(await recall.evaluate(node=>document.activeElement===node),true);
  await page.getByRole('button',{name:'Finish onboarding fixture'}).click();
  await assistant.getByText(/Hi Aoife!/).waitFor();
  await go('📷 I have a photo');
  const conversation=page.getByRole('region',{name:'Floating study assistant'});
  await conversation.getByText(/Tap the 📷 button below/).waitFor();
  assert.deepEqual(await page.evaluate(async()=>(await import('/fixture.js')).requestBodies()),[]);
  assert.equal(await conversation.getByRole('button',{name:'Attach a photo of a timetable or exam schedule'}).isEnabled(),true);
  await conversation.getByRole('textbox',{name:'Ask Sparky'}).fill('What can I do now?');
  await conversation.getByRole('button',{name:'Send',exact:true}).click();
  await conversation.getByText('Fixture answer').waitFor();
  const [sent]=await page.evaluate(async()=>(await import('/fixture.js')).requestBodies());
  assert.doesNotMatch(JSON.stringify(sent),/attach your photo, and I'll take it/);
  await conversation.getByRole('button',{name:'Close Sparky'}).click();
  await page.getByRole('button',{name:'Finish onboarding fixture'}).click();
  await go("✎ I'll do it by hand");
  await go('Okay →');
  await page.getByRole('button',{name:'Save a class fixture'}).click();
  await go("I'm done for now");
  await assistant.getByText(/I don't see a sleep schedule yet/).waitFor();
  await go("Okay, I'll add that");
  await page.getByRole('button',{name:'Save a sleep fixture'}).click();
  await go("I'm done for now");
  await go("Yes, let's do it");
  const preferences=page.getByRole('dialog',{name:'Study preferences'});
  await preferences.waitFor();
  assert.equal(await preferences.getByText("Points you're hoping for").count(),brand==='lc'?1:0);
  await preferences.getByRole('button',{name:'Moderate — a solid regular routine'}).click();
  await preferences.getByRole('button',{name:'Save',exact:true}).click();
  await preferences.waitFor({state:'detached'});
  assert.equal(await page.getByLabel('Saved intensity').textContent(),'moderate');
  await go('Done');
  await go('Sure, show me');
  for(const path of ['/','/timetable','/classes','/tests-and-exams','/study','/tasks']){
   await page.getByRole('heading',{name:'Fixture page '+path,exact:true}).waitFor();
   await go(path==='/tasks'?'All done!':'Next →');
  }
  assert.equal(await recall.count(),0);
  await page.getByRole('button',{name:'Begin onboarding form fixture'}).click();
  const onboarding=step=>page.getByRole('dialog',{name:'Welcome · Step '+step+' of 6'});
  const next=step=>onboarding(step).getByRole('button',{name:'Continue →',exact:true}).click();
  const previousWrites=(await page.evaluate(async()=>(await import('/fixture.js')).savedSnapshots())).length;
  await onboarding(1).getByRole('textbox',{name:'First name'}).fill('Niamh');
  await page.keyboard.press('Escape');
  assert.equal(await onboarding(1).isVisible(),true);
  assert.equal(await onboarding(1).getByRole('textbox',{name:'First name'}).inputValue(),'Niamh');
  await next(1);
  await onboarding(2).getByRole('heading',{name:"When's your birthday, Niamh?"}).waitFor();
  await onboarding(2).getByRole('button',{name:'Skip',exact:true}).click();
  const year=brand==='lc'?'6th':'3rd';
  await onboarding(3).getByRole('button',{name:year+' Year',exact:true}).click();
  await next(3);
  const knownSchool=brand==='lc';
  const schoolId=knownSchool?'st-andrews-college':'other';
  await onboarding(4).getByRole('button',{name:knownSchool?"St Andrew's College":'Other / not listed',exact:true}).click();
  await next(4);
  await onboarding(5).getByRole('button',{name:'Term starts',exact:true}).click();
  await onboarding(5).getByRole('button',{name:'Today',exact:true}).click();
  await next(5);
  await onboarding(6).getByText(knownSchool?/'s periods so you can quickly set up/:/assistant will help you set everything up/).waitFor();
  assert.equal((await page.evaluate(async()=>(await import('/fixture.js')).savedSnapshots())).length,previousWrites);
  await onboarding(6).getByRole('button',{name:"Let's go →",exact:true}).click();
  await onboarding(6).waitFor({state:'detached'});
  assert.equal(await page.getByLabel('Saved onboarding school').textContent(),schoolId);
  const saved=await page.evaluate(async()=>(await import('/fixture.js')).savedSnapshots());
  assert.equal(saved.length,previousWrites+1);
  assert.deepEqual(saved.at(-1).subjects,[{id:'retained-maths',name:'Mathematics'}]);
  assert.deepEqual(saved.at(-1).events,[{id:'class',type:'class'},{id:'sleep',type:'sleep'}]);
  assert.equal(saved.at(-1).settings.onboarded,true);
  assert.equal(saved.at(-1).settings.firstName,'Niamh');
  assert.equal(saved.at(-1).settings.yearGroup,year);
  assert.equal(saved.at(-1).settings.termStart,'2026-12-13');
  assert.deepEqual(unexpected,[]);
  await page.close();
  console.log(brand+' onboarding modal, setup recall, photo, preferences and page tour passed');
 }
}finally{await browser.close();}
