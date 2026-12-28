// Local provider acceptance for the Custom Exam Builder, using your own FREE
// Gemini key. Only public reference material reaches Gemini. No Supabase
// credentials, production calls or account writes.
//
//   node tests/browser/live-free-exams.mjs                 every subject
//   node tests/browser/live-free-exams.mjs maths physics   chosen subjects
//
// Run the same command again to carry on: subjects that passed are skipped and
// a saved reply is converted again instead of being requested again.
//
//   --redo           request a new paper even if one passed or a reply is saved
//   --all-papers     also English, Irish and Maths second papers
//   --all-levels     every paper at every level, including Ordinary and Foundation
//   --junior         Junior Cycle subjects instead of Leaving Certificate
//   --sources-only   check the reference papers load; no key, no AI request
//   --replay <dir>   convert saved replies (<subject>.txt); no key, no AI request
//   --list           show the subject IDs
//
// STUDY_EXAM_ARTIFACTS  output folder (default ~/Documents/StudyLC-exam-tests)
// STUDY_EXAM_ARCHIVE    optional local copy of the paper archive
// GEMINI_API_KEY        optional; otherwise a hidden input box asks for it
import {readFile,mkdir,writeFile,readdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {stripTypeScriptTypes} from 'node:module';
import {homedir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'vite';
import {chromium} from 'playwright';
import {randomUUID} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';

const args=process.argv.slice(2);
const flag=name=>{const i=args.indexOf(name);if(i<0)return false;args.splice(i,1);return true;};
const dry=flag('--sources-only'),redo=flag('--redo'),allPapers=flag('--all-papers'),allLevels=flag('--all-levels'),junior=flag('--junior'),list=flag('--list');
let replay;
{const i=args.indexOf('--replay');if(i>=0){replay=args[i+1];if(!replay)throw Error('--replay needs a folder.');args.splice(i,2);}}
const chosen=args;
if(chosen.some(x=>!/^[a-z0-9-]+$/.test(x)))throw Error('Subject IDs use lower-case letters and hyphens. Run with --list to see them.');
const root=fileURLToPath(new URL('../..',import.meta.url));
const output=resolve(process.env.STUDY_EXAM_ARTIFACTS??join(homedir(),'Documents','StudyLC-exam-tests'));
const local=process.env.STUDY_EXAM_ARCHIVE&&resolve(process.env.STUDY_EXAM_ARCHIVE);
await mkdir(output,{recursive:true});
const resultsFile=join(output,replay?'replay-results.json':dry?'source-results.json':'results.json');
const results=await readFile(resultsFile,'utf8').then(JSON.parse).catch(()=>({}));
const save=()=>writeFile(resultsFile,JSON.stringify(results,null,1));
const saved=key=>readFile(join(output,key+'.txt'),'utf8').catch(()=>null);

const [bundle]=await build({root,configFile:false,logLevel:'error',build:{write:false,lib:{entry:join(root,'tests/browser/fixtures/whole-exam-acceptance.mjs'),formats:['es']},rolldownOptions:{output:{codeSplitting:false}}}});
const browser=await chromium.launch({executablePath:process.env.STUDY_CHROME_BIN});
const order=[],outcome={};
let key='';
const redact=text=>key?String(text).replaceAll(key,'[redacted]'):String(text);
try{
 const origin='https://exam-acceptance.example.test';
 const page=await browser.newPage({serviceWorkers:'block'});
 await page.route('**/*',async route=>{
  const url=route.request().url();
  if(url===origin+'/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><title>LC exam checks</title>'});
  if(url===origin+'/fixture.js')return route.fulfill({contentType:'application/javascript',body:bundle.output.find(o=>o.type==='chunk').code});
  const mirror=/^https:\/\/(?:cdn\.jsdelivr\.net\/gh\/h-mcv\/sec-exam-papers-public@main|raw\.githubusercontent\.com\/h-mcv\/sec-exam-papers-public\/main)\/([^?#]+)$/.exec(url);
  if(mirror&&local){
   const file=resolve(local,decodeURIComponent(mirror[1]));
   const body=file.startsWith(local+sep)?await readFile(file).catch(()=>null):null;
   if(body)return route.fulfill({contentType:file.endsWith('.json')?'application/json':'application/pdf',headers:{'access-control-allow-origin':'*'},body});
  }
  if(mirror||url.startsWith('https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/'))return route.continue();
  return route.abort();
 });
 await page.goto(origin);
 const call=(name,...values)=>page.evaluate(async([name,values])=>(await import('/fixture.js'))[name](...values),[name,values]);
 const formats=await call('listFormats',allPapers,allLevels,junior?'jc':'lc');
 if(list){for(const f of formats)console.log(f.key.padEnd(28),f.unavailable?'not offered: '+f.unavailable:f.subject+' · '+f.year+' '+f.label);process.exitCode=0;}
 else{
  const unknown=chosen.filter(s=>!formats.some(f=>f.key===s||f.subjectId===s));
  if(unknown.length)throw Error('Unknown subject: '+unknown.join(', ')+'. Run with --list.');
  let selected=chosen.length?formats.filter(f=>chosen.includes(f.key)||chosen.includes(f.subjectId)):formats;
  if(replay&&!chosen.length){
   const files=new Set((await readdir(replay)).filter(n=>n.endsWith('.txt')).map(n=>n.slice(0,-4)));
   selected=formats.filter(f=>files.has(f.key));
  }
  const edge=await readFile(join(root,'supabase/functions/whole-exam-background/index.ts'),'utf8');
  const fixture=()=>({auth:{getUser:async()=>({data:{user:{id:'local-test'}}})},rpc:async()=>({data:true})});
  const secret=randomUUID(),submissions=[];
  let handler,stop='',current,calls=0;
  const provider=async(url,options)=>{
   if(!String(url).startsWith('https://generativelanguage.googleapis.com/v1beta/'))throw Error('Unexpected provider');
   if(dry){
    if(!options.body)return new Response('{}',{status:404});
    const data=JSON.parse(options.body);
    outcome[current]={references:data.input.reduce((n,x)=>n+(x.text?.length||x.data?.length||0),0)};
    return Response.json({status:'completed',output_text:'sources-only'});
   }
   const response=await fetch(url,{...options,redirect:'error'});
   console.log('Gemini',options.method,response.status);
   if(response.status===429)stop='the free Gemini quota is used up. Run the same command again after it resets';
   else if(response.status===401||response.status===403)stop='Gemini refused the key';
   return response;
  };
  new Function('Deno','createClient','fetch',stripTypeScriptTypes(edge.replace(/^import .*?;\n/,'')))({serve:f=>{handler=f;},env:{get:n=>n==='GEMINI_API_KEY'?key:n==='LC_COMPACT_MODEL'?process.env.LC_COMPACT_MODEL:secret}},fixture,provider);
  await page.exposeFunction('examProgress',m=>console.log(' ',m));
  await page.exposeFunction('examLoadCurriculum',async id=>{
   const src=await readFile(join(root,'supabase/functions/exam-curriculum-pdf/index.ts'),'utf8');
   if(!/^(lc|jc)-[a-z-]+$/.test(id))throw Error('Missing specification');
   const url=src.match(new RegExp('"'+id+'": "(https://(?:www[.])?curriculumonline[.]ie/[^"]+)"'))?.[1];
   if(!url)throw Error('No verified syllabus for '+id);
   const r=await fetch(url);if(!r.ok)throw Error('Syllabus unavailable');
   return Array.from(new Uint8Array(await r.arrayBuffer()));
  });
  await page.exposeFunction('examProviderCall',async body=>{
   if(++calls!==1||body.stage!=='generate'||!body.format.startsWith('one-shot-'))throw Error('Only one submission per paper');
   if(!dry){
    // The server allows 12 submissions an hour.
    if(submissions.length>=12){const ms=Math.max(0,submissions.shift()+3601000-Date.now());console.log('  Waiting',Math.ceil(ms/60000),'minutes for the hourly limit…');await wait(ms);}
    submissions.push(Date.now());
    if(!key){
     key=process.env.GEMINI_API_KEY||execFileSync('osascript',['-e','text returned of (display dialog "Paste your FREE Gemini API key to run local StudyLC paper tests. It is sent only to Google. Cancel to stop." default answer "" with hidden answer buttons {"Cancel", "Run tests"} default button "Run tests")'],{encoding:'utf8'}).trim();
     if(!key)throw Error('No key entered.');
    }
   }else key='sources-only';
   for(let i=0;i<60;i++){
    const response=await handler(new Request('https://local.invalid/',{method:'POST',body:JSON.stringify(body)}));
    const job=await response.json();
    if(job.status==='completed'){
     if(dry)throw Error('Sources verified');
     await writeFile(join(output,current+'.txt'),job.result,{mode:0o600});
     return job.result;
    }
    if(/quota|RESOURCE_EXHAUSTED|rate limit/i.test(job.error??''))stop||='the free Gemini quota is used up. Run the same command again after it resets';
    if(job.status!=='pending')throw Error(job.error||'Provider failure');
    body={stage:'poll',ticket:job.ticket??body.ticket};
    await wait(Math.max(20000,job.pollAfterMs||0));
   }
   throw Error('Provider deadline exceeded');
  });
  async function writePair(name,pair){
   for(const kind of ['paper','scheme']){
    const file=join(output,name+'-'+kind+'.pdf');
    await writeFile(file,Buffer.from(pair[kind],'base64'));
    if(pair[kind+'Pages']<2)throw Error('The '+kind+' PDF has fewer than two pages.');
   }
  }
  for(const format of selected){
   const name=format.key;order.push(name);current=name;calls=0;
   if(format.unavailable){results[name]={status:'NOT OFFERED',note:format.unavailable};await save();continue;}
   if(results[name]?.status==='PASS'&&!redo&&!replay&&!dry){console.log('Already passed',name);continue;}
   let reply=replay?await readFile(join(replay,name+'.txt'),'utf8').catch(()=>null):redo||dry?null:await saved(name);
   if(replay&&!reply){results[name]={status:'NOT RUN',note:'No saved reply.'};await save();continue;}
   if(stop&&!reply){results[name]={status:'NOT RUN',note:'Stopped: '+stop+'.'};await save();continue;}
   try{
    console.log('Testing',name,reply?'(saved reply, no AI request)':'');
    const pair=await call(reply?'convertSaved':'runLive',...(reply?[reply,format.subjectId,format.id]:[format.subjectId,'local:'+name,format.id]));
    await writePair(name,pair);
    results[name]={status:'PASS',note:pair.warnings.join(' | '),paperPages:pair.paperPages,schemePages:pair.schemePages,at:new Date().toISOString()};
   }catch(e){
    if(dry&&e.message.includes('Sources verified'))results[name]={status:'PASS',note:'References ready ('+(outcome[name]?.references??0)+' characters). No AI request.'};
    else{
     const message=redact(e.message).replace(/^page\.evaluate: (?:Error: )?/,'').split('\n')[0];
     results[name]={status:stop&&!await saved(name)?'NOT RUN':'FAIL',note:message+(reply&&!replay?' (saved reply; add --redo to request a new one)':''),at:new Date().toISOString()};
     if(/No key entered|User canceled/.test(message))stop='no key was entered';
    }
   }
   console.log(' ',results[name].status,results[name].note||'');
   await save();
  }
  const counts={};
  const lines=order.map(name=>{const r=results[name];counts[r.status]=(counts[r.status]??0)+1;return r.status.padEnd(12)+name.padEnd(28)+(r.paperPages?r.paperPages+'+'+r.schemePages+' pages ':'')+(r.note??'').slice(0,220);});
  const summary=Object.entries(counts).map(([k,v])=>v+' '+k).join(', ');
  console.log('\n'+lines.join('\n')+'\n\n'+summary+(stop?'\nStopped early: '+stop+'.':'')+'\nPDFs and replies: '+output);
  await writeFile(join(output,(replay?'replay-':dry?'source-':'')+'summary.md'),'# StudyLC exam builder test\n\n'+new Date().toISOString()+'\n\n'+summary+(stop?'\n\nStopped early: '+stop+'.':'')+'\n\nPASS means both PDFs were built and passed the structure checks. It does not check that the answers are right.\n\n```\n'+lines.join('\n')+'\n```\n');
  if(counts.FAIL||counts['NOT RUN'])process.exitCode=1;
 }
}finally{await browser.close();}
