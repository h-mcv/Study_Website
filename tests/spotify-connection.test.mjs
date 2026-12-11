import test from 'node:test';
import assert from 'node:assert/strict';
import {createSpotifyConnection} from '../preview/src/data/spotify-connection.ts';
import {readSpotifyReturn} from '../preview/src/data/spotify-auth.ts';
const now=Date.parse('2026-12-10T12:00:00Z'),origin='https://studylc.vercel.app',owner='synthetic-owner';
const config={mode:'production',projectUrl:'https://synthetic.example.test',publicKey:'fixture-public',storageKey:'fixture'};
function fixture({saved=null,approved=true}={}){
 let state={status:'account',accountId:owner},verified=owner,cachedOwner=owner,row=saved,rotated=false,clock=now,handle=null;
 const listeners=new Set(),map=new Map(),calls=[];
 const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}});
 const service=createSpotifyConnection({async getSession(){return {data:{session:{user:{id:cachedOwner},access_token:'study-fixture-jwt'}},error:null};},async getUser(token){assert.equal(token,'study-fixture-jwt');return {data:{user:{id:verified}},error:null};}},
  {getSnapshot:()=>state,subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn);}},config,{approved,origin,storage,now:()=>clock,transport:async(input,init)=>{
   const url=new URL(String(input)),headers=new Headers(init.headers);calls.push({url,method:init.method,headers,body:init.body});
   assert.equal(init.redirect,'error');assert.equal(init.credentials,'omit');assert.equal(init.referrerPolicy,'no-referrer');
   if(handle){const result=await handle(url,init);if(result)return result;}
   if(url.origin==='https://accounts.spotify.com'){
    assert.equal(url.pathname,'/api/token');assert.equal(headers.has('authorization'),false);assert.equal(headers.has('apikey'),false);
    const body=init.body;assert.ok(body instanceof URLSearchParams);
    if(body.get('grant_type')==='authorization_code')return json({access_token:'provider-access',refresh_token:'provider-refresh',expires_in:3600,token_type:'Bearer'});
    assert.equal(body.get('refresh_token'),row.refresh_token);
    return json({access_token:'provider-refreshed',...(rotated?{refresh_token:'provider-rotated'}:{}),expires_in:3600,token_type:'Bearer'});
   }
   assert.equal(url.origin,config.projectUrl);assert.equal(url.pathname,'/rest/v1/spotify_tokens');assert.equal(headers.get('authorization'),'Bearer study-fixture-jwt');
   if(init.method==='GET'){
    assert.equal(url.searchParams.get('user_id'),'eq.'+owner);return json(row?[row]:[]);
   }
   if(init.method==='DELETE'){
    if(row&&url.searchParams.get('updated_at')==='eq.'+row.updated_at)row=null;
    return new Response(null,{status:204});
   }
   const payload=JSON.parse(init.body);
   assert.equal(payload.user_id,owner);
   if(init.method==='POST'&&row)return json({},409);
   if(init.method==='PATCH'&&(!row||url.searchParams.get('updated_at')!=='eq.'+row.updated_at))return json([]);
   row=payload;return json([{user_id:row.user_id,updated_at:row.updated_at}],init.method==='POST'?201:200);
  }});
 return {service,calls,map,getRow:()=>row,setRow:value=>row=value,rotate:()=>rotated=true,advance:n=>clock+=n,handle:fn=>handle=fn,
  switchOwner:accountId=>{state={status:'account',accountId};for(const fn of listeners)fn();},setVerified:id=>verified=id,setCached:id=>cachedOwner=id};
}
async function authorize(env){
 const start=await env.service.begin();assert.equal(start.status,'ready');
 const state=new URL(start.url).searchParams.get('state');
 return readSpotifyReturn(origin+'/?code=fixture-code&state='+state);
}
const saved={user_id:owner,refresh_token:'old-provider-refresh',updated_at:'2026-12-10T11:00:00.123456Z'};
test('authorization saves only a verified refresh token and supports access and disconnect',async()=>{
 const env=fixture(),returned=await authorize(env);
 assert.deepEqual(await env.service.complete(returned),{status:'ready'});
 assert.equal(env.getRow().refresh_token,'provider-refresh');
 assert.equal(Object.hasOwn(env.getRow(),'access_token'),false);assert.equal(env.map.size,0);
 assert.deepEqual(await env.service.access(),{status:'ready',accessToken:'provider-access'});
 assert.deepEqual(await env.service.disconnect(),{status:'ready'});assert.equal(env.getRow(),null);
 assert.deepEqual(await env.service.access(),{status:'disconnected'});
 env.service.close();
});
test('existing cloud token is refreshed, rotation is compare-and-set, expired access renews',async()=>{
 const env=fixture({saved});env.rotate();
 assert.deepEqual(await env.service.loadSaved(),{status:'ready'});
 assert.equal(env.getRow().refresh_token,'provider-rotated');
 assert.ok(env.calls.some(c=>c.method==='PATCH'&&c.url.searchParams.get('updated_at')==='eq.'+saved.updated_at));
 env.advance(3600000);
 assert.deepEqual(await env.service.access(),{status:'ready',accessToken:'provider-refreshed'});
 env.service.close();
});
test('a concurrent replacement during redirect is never overwritten',async()=>{
 const env=fixture({saved}),returned=await authorize(env);
 env.setRow({...saved,updated_at:'2026-12-10T11:30:00Z',refresh_token:'peer-refresh'});
 assert.deepEqual(await env.service.complete(returned),{status:'conflict'});
 assert.equal(env.getRow().refresh_token,'peer-refresh');
 assert.equal(env.calls.filter(c=>c.url.origin==='https://accounts.spotify.com').length,0);
 env.service.close();
});
test('gate, wrong verified account, stale session and provider rate limit fail closed',async()=>{
 const disabled=fixture({approved:false});assert.deepEqual(await disabled.service.begin(),{status:'disabled'});assert.equal(disabled.calls.length,0);disabled.service.close();
 const foreign=fixture();foreign.setVerified('other');assert.deepEqual(await foreign.service.begin(),{status:'unavailable'});assert.equal(foreign.calls.length,0);foreign.service.close();
 const env=fixture({saved});
 env.handle((url)=>{if(url.origin==='https://accounts.spotify.com'){env.switchOwner('other');return new Response('{}',{status:200});}});
 assert.deepEqual(await env.service.loadSaved(),{status:'superseded'});assert.equal(env.calls.filter(c=>c.method==='PATCH').length,0);env.service.close();
 const limited=fixture({saved});limited.handle(url=>url.origin==='https://accounts.spotify.com'?new Response(null,{status:429}):null);
 assert.deepEqual(await limited.service.loadSaved(),{status:'rate-limited'});assert.deepEqual(limited.getRow(),saved);limited.service.close();
});
