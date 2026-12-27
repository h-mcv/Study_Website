// Local provider acceptance. Only public reference material reaches Gemini.
// No Supabase credentials, production calls, or account writes.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {stripTypeScriptTypes} from 'node:module';
import {build} from 'vite';
import {chromium} from 'playwright';
import {randomUUID} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
const dry=process.argv.includes('--sources-only');
const subjects=process.argv.slice(2).filter(s=>s!=='--sources-only');
if(!subjects.length||subjects.length>40||subjects.some(x=>!/^[a-z-]+$/.test(x)))throw Error('Specify 1–40 archive subject IDs.');
const output=process.env.STUDY_EXAM_ARTIFACTS??'artifacts/live-free';
await mkdir(output,{recursive:true});
const [bundle]=await build({configFile:false,logLevel:'error',build:{write:false,lib:{entry:'tests/browser/fixtures/whole-exam-acceptance.mjs',formats:['es']},rolldownOptions:{output:{codeSplitting:false}}}});
const browser=await chromium.launch({executablePath:process.env.STUDY_CHROME_BIN});
try{
 const origin='https://exam-acceptance.example.test';
 const page=await browser.newPage({serviceWorkers:'block'});
 await page.route('**/*',route=>{
  const url=route.request().url();
  if(url===origin+'/')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>LC exam checks</title>'});
  if(url===origin+'/fixture.js')return route.fulfill({contentType:'application/javascript',body:bundle.output.find(o=>o.type==='chunk').code});
  if(/^https:\/\/(?:cdn\.jsdelivr\.net\/(?:gh\/h-mcv\/sec-exam-papers-public@main|npm\/pdfjs-dist@6\.5\.438)|raw\.githubusercontent\.com\/h-mcv\/sec-exam-papers-public\/main)\//.test(url))return route.continue();
  return route.abort();
 });
 await page.goto(origin);
 const edge=await readFile('supabase/functions/whole-exam-background/index.ts','utf8');
 const fixture=()=>({auth:{getUser:async()=>({data:{user:{id:'local-test'}}})},rpc:async()=>({data:true})});
 const key=dry?'sources-only':process.env.GEMINI_API_KEY||execFileSync('osascript',['-e','text returned of (display dialog "Paste your FREE Gemini API key to run local StudyLC paper tests. Sent only to Google. Cancel to stop." default answer "" with hidden answer buttons {"Cancel", "Run tests"} default button "Run tests")'],{encoding:'utf8'}).trim();
 if(!key)throw Error('No key entered.');
 const secret=randomUUID();
 let handler,stop=false;
 const provider=async(url,options)=>{
  if(!String(url).startsWith('https://generativelanguage.googleapis.com/v1beta/'))throw Error('Unexpected provider');
  if(dry){
   if(!options.body)return new Response('{}',{status:404});
   const data=JSON.parse(options.body);
   console.log('Verified input',subject,data.model,data.input.reduce((n,x)=>n+(x.text?.length||x.data?.length||0),0));
   return Response.json({status:'completed',output_text:'sources-only'});
  }
  const response=await fetch(url,{...options,redirect:'error'});
  console.log('Gemini',options.method,response.status);
  if(!response.ok&&[401,403,429].includes(response.status))stop=true;
  return response;
 };
 new Function('Deno','createClient','fetch',stripTypeScriptTypes(edge.replace(/^import .*?;\n/,'')))({serve:f=>{handler=f;},env:{get:n=>n==='GEMINI_API_KEY'?key:n==='LC_COMPACT_MODEL'?process.env.LC_COMPACT_MODEL:secret}},fixture,provider);
 await page.exposeFunction('examProgress',m=>console.log(m));
 await page.exposeFunction('examLoadCurriculum',async id=>{
  const src=await readFile('supabase/functions/exam-curriculum-pdf/index.ts','utf8');
  if(!/^lc-[a-z-]+$/.test(id))throw Error('Missing specification');
  const url=src.match(new RegExp('"'+id+'": "(https://(?:www[.])?curriculumonline[.]ie/[^"]+)"'))?.[1];
  if(!url)throw Error('No verified syllabus for '+id);
  const r=await fetch(url);if(!r.ok)throw Error('Syllabus unavailable');
  return Array.from(new Uint8Array(await r.arrayBuffer()));
 });
 let subject,calls;
 await page.exposeFunction('examProviderCall',async body=>{
  if(++calls!==1||body.stage!=='generate'||!body.format.startsWith('one-shot-'))throw Error('Only one submission per paper');
  if(!dry){
   if(submissions.length>=12)await wait(Math.max(0,submissions.shift()+3601000-Date.now()));
   submissions.push(Date.now());
  }
  for(let i=0;i<60;i++){
   const response=await handler(new Request('https://local.invalid/',{method:'POST',body:JSON.stringify(body)}));
   const job=await response.json();
   if(job.status==='completed'){
    if(dry)throw Error('Sources verified');
    await writeFile(output+'/'+subject+'.txt',job.result,{mode:0o600});
    return job.result;
   }
   if(/quota exhausted|RESOURCE_EXHAUSTED|rate limit/i.test(job.error??''))stop=true;
   if(job.status!=='pending')throw Error(job.error||'Provider failure');
   body={stage:'poll',ticket:job.ticket??body.ticket};
   await wait(Math.max(20000,job.pollAfterMs||0));
  }
  throw Error('Provider deadline exceeded');
 });
 const submissions=[];
 for(subject of subjects){
  if(stop){console.log('Stopped before',subject,'after provider limit');process.exitCode=1;break;}
  calls=0;
  try{
   console.log('Testing',subject);
   const pair=await page.evaluate(async s=>(await import('/fixture.js')).runLive(s,'local:'+s),subject);
   for(const kind of ['paper','scheme']){
    const file=output+'/'+subject+'-'+kind+'.pdf';
    await writeFile(file,Buffer.from(pair[kind],'base64'));
    const count=Number(/^Pages:\s+(\d+)/m.exec(execFileSync('pdfinfo',[file],{encoding:'utf8'}))?.[1]);
    if(count!==pair[kind+'Pages']||count<2)throw Error('PDF page check failed');
    execFileSync('pdftoppm',['-scale-to','260','-png',file,output+'/'+subject+'-'+kind]);
   }
   console.log('Rendered and reopened',subject,pair.paperPages,pair.schemePages);
  }catch(e){if(dry&&e.message.includes('Sources verified'))continue;console.error(subject,e.message.split('\n')[0].replaceAll(key,'[redacted]'));process.exitCode=1;}
 }
}finally{await browser.close();}
