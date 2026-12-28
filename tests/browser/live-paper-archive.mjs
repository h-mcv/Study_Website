import assert from 'node:assert/strict';
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {chromium} from 'playwright';
import {build,preview} from 'vite';

// Real public source verification, not a synthetic renderer fixture.
// No account credentials, production endpoints, or personal student data.
const archive='https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/';
const renderer='https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/';
const temporary=await mkdtemp(path.join(tmpdir(),'study-live-papers-'));
let browser,server;
try{
 browser=await chromium.launch({executablePath:process.env.STUDY_CHROME_BIN});
 for(const variant of ['lc','jc']){
  Object.assign(process.env,{SITE_VARIANT:variant,STUDY_PARITY_SHELL:'1',STUDY_DESIGN_PREVIEW:'0',VITE_STUDY_STAGING_PUBLIC_KEY:'',STUDY_REACT_RELEASE_BUILD:'',STUDY_REACT_PRODUCTION_CANDIDATE:'',STUDY_REACT_PRODUCTION_PUBLIC_KEY:''});
  const outDir=path.join(temporary,variant);
  await build({logLevel:'error',build:{outDir}});
  server=await preview({logLevel:'error',build:{outDir},preview:{host:'127.0.0.1',port:0,strictPort:true}});
  const origin='http://127.0.0.1:'+server.httpServer.address().port;
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1280,height:900}});
  let blockArchive=false;
  await context.route('**/*',route=>{
   const url=route.request().url();
   if(url.startsWith(archive)&&blockArchive)return route.abort();
   if(new URL(url).origin===origin||url.startsWith(archive)||url.startsWith(renderer))return route.continue();
   return route.abort();
  });
  const page=await context.newPage();page.setDefaultTimeout(45000);
  const responses=new Map(),errors=[];
  page.on('response',response=>{if(response.ok())responses.set(response.url(),response);});
  page.on('pageerror',error=>errors.push(String(error)));
  const file=variant==='lc'?'lc/maths/2025/paper-paper-one-higher-level-ev.pdf':'jc/maths/2025/paper-higher-level-ev.pdf';
  const label=variant==='lc'?'Open Mathematics 2025 Paper One / Higher Level english-version':'Open Mathematics 2025 Higher Level english-version';
  await page.goto(origin+'/past-papers');
  const workspace=page.getByRole('region',{name:'Past papers',exact:true});
  async function openPaper(){
   await workspace.getByRole('button',{name:/Mathematics.*papers/,exact:false}).filter({has:page.getByText('Mathematics',{exact:true})}).click();
   await workspace.getByRole('region',{name:'Papers for 2025',exact:true}).getByRole('button',{name:label,exact:true}).click();
  }
  await openPaper();
  const editor=workspace.getByRole('region',{name:'Paper answer workspace',exact:true});
  await editor.getByText(/PDF loaded · [1-9]\d* pages/).waitFor();
  await editor.getByRole('img',{name:'Rendered PDF page 1',exact:true}).waitFor();
  const dimensions=await editor.getByRole('img',{name:'Rendered PDF page 1',exact:true}).evaluate(canvas=>{
   const ctx=canvas.getContext('2d');const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
   let dark=0;for(let i=0;i<pixels.length;i+=4){if(pixels[i+3]>0&&pixels[i]+pixels[i+1]+pixels[i+2]<600)dark++;}
   return {width:canvas.width,height:canvas.height,dark};
  });
  assert.ok(dimensions.width>100&&dimensions.height>100&&dimensions.dark>100,JSON.stringify(dimensions));
  assert.ok(responses.has(archive+'manifest.json'));
  assert.ok(responses.has(archive+file));
  assert.ok(responses.has(renderer+'legacy/build/pdf.min.mjs'));
  assert.ok(responses.has(renderer+'legacy/build/pdf.worker.min.mjs'));
  // Cancel unfinished automatic suggestions before adding our synthetic box.
  const answerOptions=editor.getByText('Answer options',{exact:true});
  await answerOptions.click();
  const stop=editor.getByRole('button',{name:'Stop automatic detection',exact:true});
  if(await stop.isVisible())await stop.click();
  await answerOptions.click();
  const firstPage=editor.locator('#paper-slot-pdf-1');
  const before=await firstPage.locator('[data-paper-field]').count();
  await editor.getByRole('group',{name:'Paper tool',exact:true}).getByRole('button',{name:'+ Answer box',exact:true}).click();
  await firstPage.getByRole('img',{name:'Ink drawing area',exact:true}).click({position:{x:50,y:50}});
  await editor.getByRole('group',{name:'Paper tool',exact:true}).getByRole('button',{name:'Select',exact:true}).click();
  await firstPage.getByRole('textbox',{name:'Positioned answer box '+(before+1),exact:true}).fill('Public archive smoke fixture');
  await editor.getByText('Saved',{exact:true}).waitFor();
  // Fetched again here: the browser may have discarded the body it downloaded earlier.
  const download=async url=>{const response=await fetch(url);assert.ok(response.ok,url);return Buffer.from(await response.arrayBuffer());};
  const localArchive=path.join(temporary,variant+'-local');
  const localPaper=path.join(localArchive,...file.split('/'));
  await mkdir(path.dirname(localPaper),{recursive:true});
  await writeFile(localPaper,await download(archive+file));
  await writeFile(path.join(localArchive,'manifest.json'),await download(archive+'manifest.json'));
  blockArchive=true;
  await page.reload();
  await workspace.getByRole('alert').getByText(/could not be loaded/).waitFor();
  await workspace.getByLabel('Connect a papers folder').setInputFiles(localArchive);
  await openPaper();
  await editor.getByRole('img',{name:'Rendered PDF page 1',exact:true}).waitFor();
  assert.equal(await firstPage.getByRole('textbox',{name:'Positioned answer box '+(before+1),exact:true}).inputValue(),'Public archive smoke fixture');
  assert.deepEqual(errors,[]);
  console.log(variant+' real archive/PDF.js render, local archive fallback and guest answer reload passed: '+file+' '+JSON.stringify(dimensions));
  await context.close();
  await new Promise(resolve=>server.httpServer.close(resolve));server=null;
 }
}finally{
 if(server)await new Promise(resolve=>server.httpServer.close(resolve));
 await browser?.close();await rm(temporary,{recursive:true,force:true});
}
