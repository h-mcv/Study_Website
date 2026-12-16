import {test} from 'node:test';
import assert from 'node:assert/strict';
import {transitionRoom,roomView} from '../supabase/functions/poker/room-model.ts';
import {pokerDisplayName} from '../supabase/functions/poker/identity.ts';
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

const permanentRoom=(members=['a','b'],visibility='public')=>{
 const r=make(members,visibility);r.permanent=true;r.created_by=members[0];r.state.balances=Object.fromEntries(members.map(id=>[id,1000]));return r;
};
test('permanent balance survives every player leaving and later returning, with no second allocation',()=>{
 let r=permanentRoom();
 r=success(r,'a','start');r=success(r,'a','act',{action:'fold'});
 assert.deepEqual(r.state.balances,{a:990,b:1010});
 r=success(r,'a','leave');
 const last=step(r,'b','leave');assert.equal(last.result.remove,false);assert.equal(last.result.left,true);
 r=last.room;assert.deepEqual(r.members,[]);assert.equal(r.state.hand,null);
 assert.deepEqual(r.state.balances,{a:990,b:1010});
 // An entirely different set of active seats does not overwrite past balances.
 r=success(r,'c','join',{},[],8640000000);r=success(r,'d','join');
 r=success(r,'c','start');r=success(r,'c','act',{action:'fold'});
 r=success(r,'c','leave');r=success(r,'d','leave');
 r=success(r,'b','join',{},[],8640000010);r=success(r,'a','join');
 assert.equal(r.state.host,'b');
 assert.deepEqual(r.state.players.map(p=>[p.id,p.stack]),[['b',1010],['a',990]]);
 assert.equal(Object.values(r.state.balances).reduce((a,b)=>a+b,0),4000);
 assert.equal('balances' in roomView(r,'b'),false);
 r=success(r,'b','start');assert.equal(r.state.hand.seats.reduce((n,p)=>n+p.stack+p.total,0),2000);
});
test('leaving during a permanent all-in does not erase pending winnings or create another stack',()=>{
 let r=success(permanentRoom(['a','b','c']),'a','start');
 r=success(r,'a','act',{action:'all-in'});r=success(r,'a','leave');
 assert.equal(step(r,'a','join').result.error,'This hand is in progress. Join between hands.');
 r=success(r,'b','act',{action:'call'});r=success(r,'c','act',{action:'call'});
 assert.equal(r.state.hand.street,'showdown');
 const final=r.state.hand.seats.find(p=>p.id==='a').stack;
 assert.equal(r.state.balances.a,final);
 assert.equal(Object.values(r.state.balances).reduce((n,x)=>n+x,0),3000);
 r=success(r,'a','join');assert.equal(r.state.players.find(p=>p.id==='a').stack,final);
 const before=structuredClone(r.state.balances);
 r=success(r,'b','get');assert.deepEqual(r.state.balances,before);
});
test('abandoned permanent table recovers after all clients disconnect during a hand',()=>{
 let r=success(permanentRoom(),'a','start',{},['a','b'],1000);
 r=success(r,'c','join',{},[],100000);
 assert.deepEqual(r.members,['c']);assert.equal(r.state.host,'c');
 assert.equal(r.state.hand.street,'showdown');
 assert.equal(r.state.balances.a+r.state.balances.b,2000);
 r=success(r,'a','join');assert.equal(r.state.players.find(p=>p.id==='a').stack,r.state.balances.a);
});
test('permanent zero balances stay zero on rejoin and cannot reset',()=>{
 let r=permanentRoom(['a','b'],'private');
 r.state.balances={a:0,b:2000};r.state.players[0].stack=0;r.state.players[1].stack=2000;
 assert.match(step(r,'a','rebuy').result.error,/do not reset/);
 r=success(r,'a','leave');r=success(r,'b','leave');
 r=success(r,'a','join');assert.equal(r.state.players[0].stack,0);
 assert.match(step(r,'a','rebuy').result.error,/do not reset/);
 r=success(r,'b','join');
 assert.match(step(r,'a','start').result.error,/two players with chips/);
 assert.equal(r.state.balances.a,0);assert.equal(r.state.balances.b,2000);
});

test('account display names are bounded, whitespace-cleaned and never fall back to email',()=>{
 assert.equal(pokerDisplayName('  Taylor ',' Quinn  '),'Taylor Quinn');
 assert.equal(pokerDisplayName(undefined,undefined,'Taylor Quinn'),'Taylor Quinn');
 assert.equal(pokerDisplayName('taylor@example.test',undefined),undefined);
 assert.equal(pokerDisplayName(undefined,undefined,'taylor@example.test'),undefined);
 assert.equal(pokerDisplayName('A\nB','C'),'A B C');
 assert.equal(Array.from(pokerDisplayName('x'.repeat(100),'')).length,80);
});
test('only server-resolved names update authenticated seats, including active hands',()=>{
 let r=make(['a']);
 const join=transitionRoom(r,'b',{op:'join',name:'Forged name'},['a'],1000,'Taylor Quinn');
 assert.equal(join.state.players[1].name,'Taylor Quinn');
 r={...r,state:join.state,members:join.members,revision:2};
 const named=transitionRoom(r,'a',{op:'get'},r.members,1001,'Taylor Quinn');
 r={...r,state:named.state,revision:3};
 assert.equal(r.state.players[0].name,r.state.players[1].name);
 r=success(r,'a','start');
 const renamed=transitionRoom(r,'a',{op:'get'},r.members,1002,'Taylor Reed');
 assert.equal(renamed.state.players[0].name,'Taylor Reed');
 assert.equal(renamed.state.hand.seats[0].name,'Taylor Reed');
 assert.deepEqual(renamed.state.hand.seats.map(s=>s.stack),r.state.hand.seats.map(s=>s.stack));
 assert.deepEqual(renamed.state.hand.seats.map(s=>s.hole),r.state.hand.seats.map(s=>s.hole));
 assert.equal(roomView({...r,state:renamed.state},'b').hand.seats[0].hole.length,0);
 const forged=transitionRoom(r,'b',{op:'get',name:'Other person'},r.members,1002);
 assert.equal(forged.state.players[1].name,'Taylor Quinn');
});
