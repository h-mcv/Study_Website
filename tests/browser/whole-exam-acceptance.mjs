/** Real browser font, PDF encoding/decoding and IndexedDB smoke.
 * --live uses the actual Gemini endpoint and real archive via a marked,
 * confirmed staging fixture. It fails when the fixture is unavailable. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';
import {build} from 'vite';
import {createClient} from '@supabase/supabase-js';
import {createAiPaperCloud} from '../../preview/src/features/papers/generated-exam-cloud.ts';

const live=process.argv.includes('--live');
const output=process.env.STUDY_EXAM_ARTIFACTS??'artifacts/exam-acceptance';
const origin='https://exam-acceptance.example.test';
const [bundle]=await build({configFile:false,logLevel:'error',build:{write:false,lib:{entry:fileURLToPath(new URL('./fixtures/whole-exam-acceptance.mjs',import.meta.url)),formats:['es']},rolldownOptions:{output:{inlineDynamicImports:true}}}});
const entry=bundle.output.find(asset=>asset.type==='chunk');assert.ok(entry);
const browser=await chromium.launch({executablePath:process.env.STUDY_CHROME_BIN});
let client;
const signal=new AbortController().signal;
try{
 await mkdir(output,{recursive:true});
 const page=await browser.newPage({serviceWorkers:'block'});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.route('**/*',async route=>{
  const url=route.request().url();
  if(url===origin+'/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><title>Exam acceptance</title>'});
  if(url===origin+'/fixture.js')return route.fulfill({contentType:'application/javascript',body:entry.code});
  if(live&&url.startsWith('https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/'))return route.continue();
  return route.abort();
 });
 await page.goto(origin);
 let pair,requests=0;
 if(live){
  const url='https://qsvttqhjbrxoqynwvqwt.supabase.co';
  const key=process.env.STUDY_STAGING_PUBLIC_KEY,email=process.env.STUDY_STAGING_FIXTURE_EMAIL,password=process.env.STUDY_STAGING_FIXTURE_PASSWORD;
  assert.ok(key&&email&&password,'Live acceptance requires configured disposable staging credentials.');
  client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const signed=await client.auth.signInWithPassword({email,password});
  assert.ok(!signed.error&&signed.data.user?.email_confirmed_at&&signed.data.user.app_metadata.stage_one_fixture===true,'Only a confirmed admin-marked staging fixture is permitted.');
  const owner=signed.data.user.id;
  const cloud=createAiPaperCloud(client,{getSnapshot:()=>({status:'account',accountId:owner})},owner);
  await page.exposeFunction('examProviderCall',body=>cloud.generateWhole(body,signal,()=>{requests++;},m=>console.log(m)));
  await page.exposeFunction('examLoadCurriculum',async id=>Array.from(await cloud.loadCurriculum(id,signal)));
  await page.exposeFunction('examProgress',m=>console.log(m));
  pair=await page.evaluate(async ({subject,scope})=>{
   const module=await import('/fixture.js');return module.runLive(subject,scope);
  },{subject:process.env.STUDY_EXAM_SUBJECT??'economics',scope:'acceptance:'+owner});
  const restored={id:pair.id,scope:'acceptance:'+owner,...pair.metadata,paperPdf:new Blob([Buffer.from(pair.paper,'base64')],{type:'application/pdf'}),schemePdf:new Blob([Buffer.from(pair.scheme,'base64')],{type:'application/pdf'})};
  await cloud.save(restored,signal);
  const receipt=await client.from('generated_exam_papers').select('paper_base64,scheme_base64').eq('user_id',owner).eq('paper_id',pair.id).single();
  assert.equal(receipt.error,null,'Account save must be confirmed');
  assert.equal(receipt.data.paper_base64,pair.paper);
  assert.equal(receipt.data.scheme_base64,pair.scheme);
 }else{
  pair=await page.evaluate(async()=>{
   const module=await import('/fixture.js');
   const block=(text,y,extra={})=>({type:'text',x:45,y,width:500,height:45,size:12,font:'sans',text,...extra});
   const page=blocks=>({width:595.28,height:841.89,blocks});
   const line=(y)=>({type:'line',x:45,y,x2:550,y2:y,weight:.5});
   const exam={minutes:120,total:20,questions:[{id:'Q1',marks:20,parts:[{id:'a',marks:20}]}],sections:[{choose:1,ids:['Q1']}],
    paper:[page([block('Synthetic examination fixture',60,{size:20,bold:true}),block('Question 1. Calculate the value of x. [20 marks]',140),block('Solve: 2x + 4 = 12',200),block('Mathematics: x² + √2; Gaeilge: áéíóú',260),line(340),line(370),{type:'rect',x:45,y:420,width:230,height:150,weight:.5},{type:'ellipse',x:315,y:420,width:130,height:100,weight:.5}]),page([block('Additional working space',60),line(150),line(190)])],
    scheme:[page([block('Synthetic marking scheme fixture',60,{size:20,bold:true}),block('Question 1. Worked answer: x = 4.',140),block('Award 20 marks for a complete correct solution.',205)])]};
   const source={id:'lc/maths/2026/paper.pdf',cycle:'lc',subjectId:'maths',subjectName:'Mathematics',year:2026,label:'Higher Level Paper 1',language:'English',kind:'paper',level:'higher',bytes:100};
   return module.renderAndStore(exam,source,'synthetic-exam-acceptance');
  });
 }
 assert.deepEqual(errors,[]);
 for(const kind of ['paper','scheme']){
  const file=join(output,kind+'.pdf');
  await writeFile(file,Buffer.from(pair[kind],'base64'));
  const info=execFileSync('pdfinfo',[file],{encoding:'utf8'});
  assert.equal(Number(/^Pages:\s+(\d+)/m.exec(info)?.[1]),pair[kind+'Pages']);
  const text=execFileSync('pdftotext',['-layout',file,'-'],{encoding:'utf8'});
  assert.match(text,kind==='paper'?/AI PAPER - NOT AN OFFICIAL SEC DOCUMENT/:/AI MARKING SCHEME - NOT AN OFFICIAL SEC DOCUMENT/);
  if(!live){
   assert.match(text,kind==='paper'?/Calculate the value of x/:/Worked answer: x = 4/);
   if(kind==='paper'){assert.match(text,/Additional working space/);assert.doesNotMatch(text,/Worked answer:/);}
  }
  execFileSync('pdftoppm',['-r','96','-png',file,join(output,kind)],{stdio:'pipe'});
 }
 await writeFile(join(output,'receipt.json'),JSON.stringify({mode:live?'live-staging-provider':'synthetic-browser',source:pair.source??null,elapsedMs:pair.elapsedMs??null,requests,paperPages:pair.paperPages,schemePages:pair.schemePages},null,2));
 console.log((live?'LIVE STAGING PROVIDER':'SYNTHETIC BROWSER')+' acceptance: both PDFs parsed and rasterized; local save verified'+(live?'; staging receipt verified':''));
}finally{
 if(client)await client.auth.signOut({scope:'local'});
 await browser.close();
}
