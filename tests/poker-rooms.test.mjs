import {test} from 'node:test';
import assert from 'node:assert/strict';
import {transitionRoom,roomView} from '../supabase/functions/poker/room-model.ts';
import {legal,play,newHand} from '../supabase/functions/poker/engine.ts';
const make=(members=['a'],visibility='public')=>({id:'room',code:'ABCD12345678',revision:1,visibility,members:[...members],state:{host:members[0],players:members.map((id,i)=>({id,name:'Player '+(i+1),stack:1000})),hand:null},updated_at:'2026-12-15T13:00:00Z'});
const step=(r,uid,op,extra={},alive=r.members,now=1000)=>{
 const result=transitionRoom(r,uid,{op,revision:r.revision,...extra},alive,now);
 return {result,room:result.changed?{...r,state:result.state,members:result.members,revision:r.revision+1}:r};
};
function success(r,uid,op,extra={},alive=r.members,now=1000){const out=step(r,uid,op,extra,alive,now);assert.equal(out.result.error,undefined,op+' '+uid);return out.room;}
test('public and private waiting rooms accept code joins, enforce capacity and host-only deals',()=>{
 for(const visibility of ['public','private']){
  let r=make(['a'],visibility);
  r=success(r,'b','join');assert.deepEqual(r.members,['a','b']);
  assert.equal(step(r,'b','start').result.error,'Only the host can deal');
  for(const uid of ['c','d','e','f'])r=success(r,uid,'join');
  assert.equal(step(r,'g','join').result.error,'This table is full');
  assert.equal(success(r,'b','join').revision,r.revision);
  r=success(r,'a','start');assert.equal(r.state.hand.street,'preflop');
  assert.equal(step(r,'g','join').result.error,'This hand is in progress. Join between hands.');
  assert.throws(()=>roomView(r,'g'),/Not a room member/);
  for(const uid of r.members){const view=roomView(r,uid);assert.equal(view.visibility,visibility);assert.equal('deck' in view.hand,false);assert.equal(view.hand.seats.find(s=>s.id===uid).hole.length,2);assert.ok(view.hand.seats.filter(s=>s.id!==uid).every(s=>s.hole.length===0));}
 }
});
test('two-client actions alternate, reject stale revisions and preserve private cards',()=>{
 let r=success(make(['a','b']),'a','start');
 let a=roomView(r,'a'),b=roomView(r,'b');
 assert.equal(a.hand.legal.fold,true);assert.equal(b.hand.legal.fold,false);
 assert.equal(step(r,'b','act',{action:'call'}).result.error,'Not your turn');
 const initial=r.revision;
 r=success(r,'a','act',{action:'call'});
 assert.equal(step(r,'b','act',{action:'check',revision:initial}).result.error,'Table updated. Try again.');
 assert.equal(step(r,'b','act',{action:'raise',amount:-100}).result.error,'Illegal action');
 r=success(r,'b','act',{action:'check'});
 assert.equal(r.state.hand.street,'flop');assert.equal(r.state.hand.board.length,3);
 assert.deepEqual(roomView(r,'a').hand.board,roomView(r,'b').hand.board);
 for(let i=0;i<3;i++){r=success(r,'b','act',{action:'check'});r=success(r,'a','act',{action:'check'});}
 assert.equal(r.state.hand.street,'showdown');
 assert.equal(r.state.players.reduce((sum,p)=>sum+p.stack,0),2000);
 assert.ok(roomView(r,'a').hand.seats.every(s=>s.hole.length===2));
 r=success(r,'c','join');
 assert.equal(roomView(r,'c').players.length,3);
 assert.equal(roomView(r,'c').hand.seats.some(s=>s.id==='c'),false);
 r=success(r,'a','start');
 assert.equal(r.state.hand.seats.length,3);assert.equal(r.state.hand.seats[r.state.hand.dealer].id,'b');
 assert.equal(r.state.hand.seats.reduce((sum,s)=>sum+s.stack+s.total,0),3000);
});
test('explicit departure transfers host, skips departed turns and removes seats next deal',()=>{
 let r=success(make(['a','b','c']),'a','start');
 const {room,result}=step(r,'a','leave');
 assert.equal(result.left,true);assert.equal(room.state.host,'b');assert.deepEqual(room.members,['b','c']);
 assert.equal(room.state.hand.seats.find(s=>s.id==='a').folded,true);
 assert.throws(()=>roomView(room,'a'),/Not a room member/);
 r=room;
 while(r.state.hand.street!=='showdown'){
  const id=r.state.hand.seats[r.state.hand.turn].id,o=legal(r.state.hand,id);
  r=success(r,id,'act',{action:o.check?'check':'call'});
 }
 r=success(r,'b','start');
 assert.deepEqual(r.state.hand.seats.map(s=>s.id),['b','c']);
 r=success(r,'c','leave');
 assert.deepEqual(r.members,['b']);
 assert.equal(step(r,'b','leave').result.remove,true);
});
test('disconnected hosts transfer and stale waiting seats free up; turn expiry is server authoritative',()=>{
 let r=make(['a','b','c']);
 r=success(r,'b','get',{},['b','c'],1000);
 assert.equal(r.state.host,'b');assert.deepEqual(r.members,['b','c']);
 r=success(r,'b','start',{},['b','c'],1000);
 const old=r.revision;
 r=success(r,'c','get',{},['c'],31000);
 assert.equal(r.state.host,'c');assert.equal(r.state.hand.street,'showdown');assert.deepEqual(r.members,['c']);
 assert.ok(r.revision>old);
 r=success(r,'d','join',{},['c'],31001);
 r=success(r,'c','start',{},['c','d'],31002);
 assert.deepEqual(r.state.hand.seats.map(s=>s.id),['c','d']);
});
test('an all-in player who leaves remains eligible for the committed pot; no extra private card exposure',()=>{
 let r=success(make(['a','b','c']),'a','start');
 r=success(r,'a','act',{action:'all-in'});
 r=success(r,'a','leave');
 assert.equal(r.state.host,'b');
 assert.equal(r.state.hand.seats.find(s=>s.id==='a').folded,false);
 assert.equal(roomView(r,'b').hand.seats.find(s=>s.id==='a').hole.length,0);
 r=success(r,'b','act',{action:'call'});r=success(r,'c','act',{action:'call'});
 assert.equal(r.state.hand.street,'showdown');
 assert.equal(r.state.hand.seats.reduce((sum,p)=>sum+p.stack,0),3000);
 assert.deepEqual(r.members,['b','c']);
});
test('busted players may reset virtual chips only between hands; previous showdown remains unchanged',()=>{
 let r=make(['a','b']);
 const h=newHand(r.state.players,-1,0);
 let completed=play(h,'a','all-in',0,1);completed=play(completed,'b','call',0,2);
 // A split is possible; use a fixed completed state to test the room rule.
 const out=completed.seats.find(p=>p.stack===0)??completed.seats[0];
 out.stack=0;completed.seats.find(p=>p.id!==out.id).stack=2000;
 r.state.hand=completed;r.state.players=completed.seats.map(p=>({id:p.id,name:p.name,stack:p.stack}));
 const prior=structuredClone(r.state.hand);
 r=success(r,out.id,'rebuy');
 assert.equal(r.state.players.find(p=>p.id===out.id).stack,1000);assert.deepEqual(r.state.hand,prior);
 assert.match(step(r,out.id,'rebuy').result.error,/out of chips/);
 r=success(r,'a','start');
 assert.equal(r.state.hand.seats.reduce((sum,p)=>sum+p.stack+p.total,0),3000);
 assert.match(step(r,out.id,'rebuy').result.error,/Wait until the hand finishes/);
});
