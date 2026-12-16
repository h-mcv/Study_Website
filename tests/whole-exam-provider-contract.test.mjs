import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';

// Execute the actual Edge Function handler with deterministic test doubles.
// No production key, network connection or student's account is involved.
test('whole exam edge handler: authentication, request body, status, signed receipt, partial text and terminal errors',async t=>{
 const source=await readFile(new URL('../supabase/functions/whole-exam-background/index.ts',import.meta.url),'utf8');
 const original=globalThis.Deno;
 const fakeImport=source.replace(/^import \{createClient\} from 'npm:@supabase\/supabase-js@2';/,"const createClient=globalThis.__examContractClient;");
 assert.notEqual(fakeImport,source);
 let handler,owner='test-owner',quota=true,providerStatus='in_progress',providerOutput='',providerHttp=200;
 const calls=[];
 globalThis.Deno={env:{get:k=>({SUPABASE_URL:'https://example.test',SUPABASE_ANON_KEY:'test-public',SUPABASE_SERVICE_ROLE_KEY:'test-signing-key',GEMINI_API_KEY:'test-provider-key'})[k]},serve:f=>{handler=f;}};
 globalThis.__examContractClient=()=>({auth:{getUser:async()=>({data:{user:owner?{id:owner}:null}})},rpc:async()=>({data:quota,error:null})});
 t.mock.method(globalThis,'fetch',async (url,options)=>{
  calls.push({url,method:options.method,body:options.body?JSON.parse(options.body):null});
  if(providerHttp!==200)return new Response(JSON.stringify({error:{status:'RESOURCE_EXHAUSTED',code:429}}),{status:providerHttp});
  return new Response(JSON.stringify({status:providerStatus,id:'interaction-test',model:'gemini-3.6-flash',steps:providerOutput?[{type:'model_output',content:[{type:'text',text:providerOutput}]}]:[]}),{status:200});
 });
 const labels=['Primary question paper','Primary marking scheme','Official course specification'];
 const body={format:'one-shot-v1',stage:'generate',identity:'test exam',sources:labels.map(label=>({label,data:'JVBERi0xLjQK'}))};
 const send=async payload=>{const r=await handler(new Request('https://example.test/functions/v1/whole-exam-background',{method:'POST',headers:{Authorization:'Bearer fake','Content-Type':'application/json'},body:JSON.stringify(payload)}));return {http:r.status,data:await r.json()};};
 try{
  await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(fakeImport)).toString('base64'));
  assert.equal(typeof handler,'function');
  owner=null;assert.equal((await send(body)).http,401);assert.equal(calls.length,0);owner='test-owner';
  assert.equal((await send({...body,stage:'repair'})).http,400);
  assert.equal((await send({...body,retryModel:true})).http,400);
  assert.equal((await send({...body,sources:body.sources.slice(1)})).http,400);
  assert.equal((await send({...body,sources:[{label:labels[0],data:'notpdf'},...body.sources.slice(1)]})).http,400);
  quota=false;assert.equal((await send(body)).http,429);assert.equal(calls.length,0);quota=true;
  const job=await send(body);
  assert.equal(job.http,200);assert.equal(job.data.status,'pending');assert.equal(calls.length,1);
  const request=calls[0].body;
  assert.equal(request.model,'gemini-3.6-flash');
  assert.equal(request.background,true);assert.equal(request.store,true);
  assert.equal(request.response_format,undefined);
  assert.equal(request.generation_config.max_output_tokens,65536);
  assert.equal(request.generation_config.thinking_level,'low');
  assert.equal(request.input.filter(p=>p.type==='document').length,3);
  assert.deepEqual(request.input.filter(p=>p.type==='document').map(p=>p.data),body.sources.map(p=>p.data));
  const ticket=job.data.ticket;
  owner='different-owner';assert.equal((await send({stage:'poll',ticket})).http,403);assert.equal(calls.length,1);owner='test-owner';
  assert.equal((await send({stage:'poll',ticket:ticket+'x'})).http,403);
  const pending=await send({stage:'poll',ticket});assert.equal(pending.data.status,'pending');assert.equal(calls.at(-1).method,'GET');
  providerStatus='completed';providerOutput='=== QUESTION PAPER ===\nQuestion\n=== MARKING SCHEME ===\nAnswer\n=== END ===';
  assert.equal((await send({stage:'poll',ticket})).data.result,providerOutput);
  providerStatus='incomplete';providerOutput='Partial question paper.';
  assert.equal((await send({stage:'poll',ticket})).data.result,'=== PROVIDER INCOMPLETE ===\nPartial question paper.');
  providerOutput='';assert.match((await send({stage:'poll',ticket})).data.error,/generation limit/);
  providerStatus='requires_action';assert.equal((await send({stage:'poll',ticket})).data.retryable,false);
  providerStatus='failed';assert.equal((await send({stage:'poll',ticket})).data.status,'failed');
  providerStatus='cancelled';assert.equal((await send({stage:'cancel',ticket})).data.status,'cancelled');assert.equal(calls.at(-1).method,'POST');assert.match(calls.at(-1).url,/\/cancel$/);
  providerStatus='in_progress';providerOutput='';
  const richLabels=['Primary question paper','Primary marking scheme','Second question paper','Second marking scheme','Third question paper','Third marking scheme','Official course specification'];
  const rich={...body,format:'one-shot-html-v2',sources:richLabels.map(label=>({label,data:'JVBERi0xLjQK'}))};
  assert.equal((await send({...rich,sources:rich.sources.slice(0,3)})).http,400);
  assert.equal((await send({...rich,stage:'repair'})).http,400);
  const richJob=await send(rich);assert.equal(richJob.data.status,'pending');
  const richRequest=calls.at(-1).body;
  assert.equal(richRequest.input.filter(x=>x.type==='document').length,7);
  assert.equal(richRequest.response_format,undefined);
  assert.match(richRequest.input.at(-1).text,/controlling syllabus/);
  assert.match(richRequest.input.at(-1).text,/not a rewording/);
  assert.match(richRequest.input.at(-1).text,/Curriculum alignment/);
  assert.match(richRequest.input.at(-1).text,/<table class="marking-table">/);
  providerStatus='completed';providerOutput='=== QUESTION PAPER ===\n<article><p>New question</p></article>\n=== MARKING SCHEME ===\n<article><p>New answer</p></article>\n=== END ===';
  assert.equal((await send({stage:'poll',ticket:richJob.data.ticket})).data.result,providerOutput);
  providerStatus='in_progress';
  const twoYears=await send({...rich,sources:rich.sources.filter(s=>!s.label.startsWith('Third'))});
  assert.equal(twoYears.data.status,'pending');assert.equal(calls.at(-1).body.input.filter(x=>x.type==='document').length,5);
  providerHttp=429;const exhausted=await send(body);assert.equal(exhausted.data.retryable,false);assert.match(exhausted.data.error,/quota/);
 }finally{if(original===undefined)delete globalThis.Deno;else globalThis.Deno=original;delete globalThis.__examContractClient;}
});
