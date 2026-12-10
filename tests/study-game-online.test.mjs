import assert from 'node:assert/strict';
import test from 'node:test';
import {createStudyUltimateOnline} from '../preview/src/data/study-game-online.ts';
import {readUltimateMatch,readUltimateLobby,prepareUltimateMove,confirmUltimateMove} from '../preview/src/features/games/game-online.ts';
const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',matchId='33333333-3333-4333-8333-333333333333';
const revision='2026-01-01T10:00:00.000000+00:00';
const config={projectUrl:'https://staging.example.test',publicKey:'public-test'};
function fixture(){
 let state={status:'account',accountId:owner},verified=owner,handle;
 const calls=[],listeners=new Set();
 const service=createStudyUltimateOnline({getSession:async()=>({data:{session:{user:{id:owner},access_token:'test-session'}},error:null}),getUser:async token=>{assert.equal(token,'test-session');return {data:{user:{id:verified}},error:null};}},
 {getSnapshot:()=>state,subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn);}},config,async(url,init)=>{
  assert.equal(url.origin,config.projectUrl);assert.equal(new Headers(init.headers).get('authorization'),'Bearer test-session');assert.equal(init.cache,'no-store');assert.equal(init.redirect,'error');
  calls.push({url,init});return handle(url,init);
 },owner);
 return {service,calls,handle:fn=>handle=fn,verified:v=>verified=v,state:v=>{state=v;for(const listener of listeners)listener();}};
}
const signal=()=>new AbortController().signal,json=v=>new Response(JSON.stringify(v),{status:200});
const match={id:matchId,game_type:'ultimate_ttt',player_x:owner,player_o:other,player_x_name:'A',player_o_name:'B',board:{},turn:'x',status:'active',updated_at:revision};
test('multiplayer reads only bounded legacy match fields, not private email columns',async()=>{
 const f=fixture();f.handle(url=>{assert.ok(!url.searchParams.get('select').includes('email'));return json(url.pathname.endsWith('game_matches')?[match]:[]);});
 const result=readUltimateLobby(await f.service.ultimateLobby(signal()),owner);
 assert.equal(result.matches.length,1);assert.equal(result.matches[0].opponent,'B');
 assert.equal(f.calls.length,2);f.verified(other);await assert.rejects(f.service.ultimateLobby(signal()));assert.equal(f.calls.length,2);
});
test('move dispatch sends only match revision and coordinates; exact receipt is validated by the model',async()=>{
 const f=fixture();const prior=readUltimateMatch({ownerId:owner,match},owner,matchId),move=prepareUltimateMove(prior,0,4);
 assert.ok(move);
 f.handle((url,init)=>{assert.equal(url.pathname,'/rest/v1/rpc/study_move_ultimate');assert.deepEqual(JSON.parse(init.body),{p_match_id:matchId,p_expected_revision:revision,p_big:0,p_small:4});
 return json({...match,board:{cells:move.expected.cells.map(v=>v?.toLowerCase()??null),nextBig:4},turn:'o',updated_at:'2026-01-01T10:00:01.000001+00:00'});});
 const result=confirmUltimateMove(await f.service.moveUltimate(move.request,signal()),owner,prior,move.expected);
 assert.equal(result.state.turn,'O');assert.equal(result.state.cells[4],'X');
 assert.equal(f.calls.length,1);await assert.rejects(f.service.moveUltimate({...move.request,big:99},signal()));assert.equal(f.calls.length,1);
});
test('failed or superseded move is never retried, and concurrent mutation is refused',async()=>{
 const f=fixture();let release;f.handle(()=>new Promise(resolve=>release=resolve));
 const pending=f.service.moveUltimate({matchId,expectedRevision:revision,big:0,small:0},signal());
 for(let i=0;i<20&&!release;i++)await Promise.resolve();
 assert.equal(typeof release,'function');
 await assert.rejects(f.service.moveUltimate({matchId,expectedRevision:revision,big:0,small:1},signal()),/already in progress/);
 f.state({status:'account',accountId:other});release(json(match));await assert.rejects(pending);
 assert.equal(f.calls.length,1);assert.ok(f.calls[0].init.signal.aborted);
 await assert.rejects(f.service.ultimateMatch(matchId,signal()));assert.equal(f.calls.length,1);
});
test('challenge decline must be confirmed by an exact owner-scoped invite row',async()=>{
 const f=fixture();f.handle((url,init)=>{if(init.method==='POST')return new Response(null,{status:204});
 assert.equal(url.searchParams.get('invitee_id'),'eq.'+owner);return json([{id:matchId,invitee_id:owner,status:'declined'}]);});
 assert.deepEqual(await f.service.respondChallenge({inviteId:matchId,accept:false},signal()),{ownerId:owner,ok:true});
 f.handle((url,init)=>init.method==='POST'?new Response(null,{status:204}):json([]));
 await assert.rejects(f.service.respondChallenge({inviteId:matchId,accept:false},signal()));
});

test('leaderboard publishing sends saved revision but never client score or display name',async()=>{
 const f=fixture();f.handle((url,init)=>{assert.equal(url.pathname,'/rest/v1/rpc/study_publish_game_score');assert.deepEqual(JSON.parse(init.body),{p_game_id:'snake',p_expected_revision:revision});return json({ownerId:owner,gameId:'snake',visible:true,revision,entries:[],ownRank:null,ownScore:null});});
 assert.equal((await f.service.publishSavedScore({gameId:'snake',expectedRevision:revision},signal())).gameId,'snake');
 await assert.rejects(f.service.publishSavedScore({gameId:'unknown',expectedRevision:revision},signal()));assert.equal(f.calls.length,1);
});
