import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newHand,play,legal,publicHand,scoreFive,bestHand,handLabel,expire,shuffledDeck} from '../supabase/functions/poker/engine.ts';
const players=(stacks)=>stacks.map((stack,i)=>({id:String.fromCharCode(97+i),name:'Player '+(i+1),stack}));
const c=(rank,suit)=>13*suit+rank-2;
function arranged(draws){assert.equal(new Set(draws).size,draws.length);return [...Array.from({length:52},(_,i)=>i).filter(i=>!draws.includes(i)),...draws.toReversed()];}
test('wheel straight, full house, kicker and best five of seven',()=>{
 const wheel=[c(14,0),c(2,1),c(3,0),c(4,2),c(5,3)];
 assert.equal(handLabel(scoreFive(wheel)),'Straight');
 assert.ok(scoreFive([c(2,0),c(3,1),c(4,0),c(5,2),c(6,3)])>scoreFive(wheel));
 assert.equal(handLabel(bestHand([c(2,0),c(2,1),c(2,2),c(4,0),c(4,1),c(4,2),c(14,3)])),'Full house');
 assert.ok(scoreFive([c(14,0),c(14,1),c(13,2),c(9,0),c(8,3)])>scoreFive([c(14,2),c(14,3),c(12,2),c(9,1),c(8,0)]));
});
test('side pots, unmatched chips and masked cards',()=>{
 // B,C,A each receive two cards, then burn/flop, burn/turn, burn/river.
 const deck=arranged([c(13,0),c(12,0),c(14,0),c(13,1),c(12,1),c(14,1),c(4,0),c(2,0),c(3,1),c(7,2),c(5,0),c(9,3),c(6,0),c(11,1)]);
 let h=newHand(players([100,200,300]),-1,0,deck);
 assert.equal(h.seats[h.turn].id,'a');
 const visible=publicHand(h,'a');
 assert.equal('deck' in visible,false);
 assert.equal(visible.seats[0].hole.length,2);
 assert.equal(visible.seats[1].hole.length,0);
 h=play(h,'a','all-in',0,1);h=play(h,'b','all-in',0,2);h=play(h,'c','call',0,3);
 assert.equal(h.street,'showdown');assert.deepEqual(h.seats.map(s=>s.stack),[300,200,100]);
 assert.deepEqual(h.payouts,{a:300,b:200});assert.equal(h.board.length,5);
});
test('short all-in does not reopen a previous full raise',()=>{
 let h=newHand(players([1000,80,1000,1000]),-1,0);
 h=play(h,'d','raise',60,1);h=play(h,'a','call',0,2);h=play(h,'b','all-in',0,3);h=play(h,'c','call',0,4);
 assert.equal(h.seats[h.turn].id,'d');assert.equal(legal(h,'d').minRaise,null);assert.equal(legal(h,'d').allIn,false);
 assert.throws(()=>play(h,'d','raise',120,5),/Illegal/);
});
test('heads-up positions, timeout and illegal actions',()=>{
 let h=newHand(players([1000,1000]),-1,100);
 assert.equal(h.dealer,0);assert.equal(h.seats[h.turn].id,'a');
 assert.throws(()=>play(h,'b','call'),/Not your turn/);
 assert.equal(expire(h,101),h);
 h=expire(h,h.deadline);assert.equal(h.street,'showdown');assert.equal(h.seats.reduce((s,p)=>s+p.stack,0),2000);
});
test('random legal hands terminate and preserve chips',()=>{
 for(let round=0;round<100;round++){
  let h=newHand(players([81,240,450,700,1000,1300]));let moves=0;
  while(h.street!=='showdown'){
   const id=h.seats[h.turn].id,o=legal(h,id);assert.ok(o.fold);
   const actions=['fold',...(o.check?['check']:[]),...(o.call?['call']:[]),...(o.allIn?['all-in']:[]),...(o.minRaise!==null?['raise']:[])];
   const a=actions[Math.floor(Math.random()*actions.length)];
   h=play(h,id,a,o.minRaise??0);
   assert.ok(++moves<1000);
  }
  assert.equal(h.seats.reduce((s,p)=>s+p.stack,0),3771);
  assert.ok(h.seats.every(p=>p.stack>=0));
 }
 assert.equal(new Set(shuffledDeck()).size,52);
});
