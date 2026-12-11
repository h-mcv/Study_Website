import test from 'node:test';
import assert from 'node:assert/strict';
import {beginSpotifyAuthorization,consumeSpotifyAuthorization,readSpotifyReturn,clearSpotifyReturn,decodeSpotifyTokens,spotifyRefreshBody,spotifyReleaseEnabled,spotifyScopes,spotifyRedirect} from '../preview/src/data/spotify-auth.ts';
const origin='https://studylc.vercel.app',owner='fixture-owner',now=Date.parse('2026-12-10T12:00:00Z'),revision='2026-12-10T11:00:00.123456Z';
const store=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k),map};};
async function begin(storage=store()){
 const url=new URL(await beginSpotifyAuthorization(storage,{owner,origin,revision,now,current:()=>true}));
 const state=url.searchParams.get('state');
 const returned=readSpotifyReturn(origin+'/?code=fixture-code&state='+state);
 return {storage,url,state,returned};
}
test('provider authorization is explicitly gated to canonical production with approved access',()=>{
 assert.equal(spotifyReleaseEnabled({approved:true,production:true,origin}),true);
 for(const input of [{approved:false,production:true,origin},{approved:true,production:false,origin},{approved:true,production:true,origin:'https://preview.example.test'}])assert.equal(spotifyReleaseEnabled(input),false);
 assert.equal(spotifyRedirect('https://studyjc.vercel.app'),'https://studyjc.vercel.app/');
});
test('PKCE is cryptographically challenged, owner-bound, one-use, and preserves baseline revision',async()=>{
 const {storage,url,returned}=await begin();
 assert.equal(url.origin,'https://accounts.spotify.com');
 assert.equal(url.searchParams.get('redirect_uri'),origin+'/');
 assert.equal(url.searchParams.get('code_challenge_method'),'S256');
 const transaction=consumeSpotifyAuthorization(storage,returned,{owner,origin,now:now+1000});
 assert.equal(transaction.revision,revision);
 const verifier=transaction.body.get('code_verifier');
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
 assert.equal(url.searchParams.get('code_challenge'),Buffer.from(digest).toString('base64url'));
 assert.equal(transaction.body.get('code'),'fixture-code');
 assert.equal(storage.map.size,0);
 assert.equal(consumeSpotifyAuthorization(storage,returned,{owner,origin,now}),null);
});
test('rejects mismatched study owners, expired or future transactions, bad origin, duplicates and callback replay',async()=>{
 for(const change of [{owner:'other'},{origin:'https://studyjc.vercel.app'},{now:now+600001},{now:now-1}]){
  const {storage,returned}=await begin();
  assert.equal(consumeSpotifyAuthorization(storage,returned,{owner,origin,now,...change}),null);
  assert.equal(storage.map.size,0);
 }
 const {storage,state,returned}=await begin();
 const wrong=readSpotifyReturn(origin+'/?code=fixture&state=study-spotify.'+'A'.repeat(43));
 assert.equal(consumeSpotifyAuthorization(storage,wrong,{owner,origin,now}),null);
 assert.equal(storage.map.size,1);
 assert.equal(readSpotifyReturn(origin+'/?code=supabase&auth=oauth'),null);
 assert.equal(readSpotifyReturn(origin+'/?code=fixture&state='+state+'&code=duplicate').status,'invalid');
 assert.equal(readSpotifyReturn('https://foreign.example.test/?code=fixture&state='+state).status,'invalid');
 assert.equal(clearSpotifyReturn(origin+'/?code=fixture&state='+state),'/' );
 assert.equal(consumeSpotifyAuthorization(storage,returned,{owner,origin,now})?.body.get('code'),'fixture-code');
});
test('denied callbacks clear their own transaction without exchanging and account changes during challenge prevent storage',async()=>{
 const {storage,state}=await begin();
 const denied=readSpotifyReturn(origin+'/?error=access_denied&state='+state);
 assert.equal(denied.status,'denied');
 assert.equal(consumeSpotifyAuthorization(storage,denied,{owner,origin,now}),null);
 assert.equal(storage.map.size,0);
 let count=0;await assert.rejects(beginSpotifyAuthorization(storage,{owner,origin,revision:null,now,current:()=>++count===1}),/account changed/);
 assert.equal(storage.map.size,0);
});
test('token decoder validates bearer, expiry, refresh rotation and playback scopes',()=>{
 const response={access_token:'access',refresh_token:'refresh',token_type:'Bearer',expires_in:3600,scope:spotifyScopes.join(' ')};
 assert.deepEqual(decodeSpotifyTokens(response,now),{accessToken:'access',refreshToken:'refresh',expiresAt:now+3600000});
 const {refresh_token,...rest}=response;
 assert.equal(decodeSpotifyTokens(rest,now,'old').refreshToken,'old');
 assert.equal(decodeSpotifyTokens(rest,now),null);
 for(const bad of [{expires_in:-1},{expires_in:86401},{token_type:'Basic'},{scope:'streaming'},{access_token:'a b'},{refresh_token:null}])assert.equal(decodeSpotifyTokens({...response,...bad},now),null);
 assert.equal(spotifyRefreshBody('old').get('refresh_token'),'old');
});
