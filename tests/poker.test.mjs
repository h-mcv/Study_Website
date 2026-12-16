import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newHand,play,legal,publicHand,scoreFive,bestHand,handLabel,expire,shuffledDeck,observeBot,estimateBot,chooseBotAction,botAction,botThinkDelay} from '../supabase/functions/poker/engine.ts';
import {pokerHandGuide} from '../preview/src/features/games/poker-hand-guide.ts';
import {bestFiveCards,showdownResults} from '../preview/src/features/games/poker-showdown.ts';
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

function seeded(seed){return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
function exhaustive(cards){let score=0;for(let a=0;a<cards.length-4;a++)for(let b=a+1;b<cards.length-3;b++)for(let c=b+1;c<cards.length-2;c++)for(let d=c+1;d<cards.length-1;d++)for(let e=d+1;e<cards.length;e++)score=Math.max(score,scoreFive([cards[a],cards[b],cards[c],cards[d],cards[e]]));return score;}
test('optimized evaluator exactly matches exhaustive five-card ranking across 3,000 hands',()=>{
 const random=seeded(71);
 for(let i=0;i<3000;i++){const cards=shuffledDeck(n=>Math.floor(random()*n)).slice(0,5+i%3);assert.equal(bestHand(cards),exhaustive(cards),JSON.stringify(cards));}
});
test('short heads-up blind does not create an imaginary call',()=>{
 const h=newHand(players([1000,5]),-1,0);
 assert.equal(h.street,'showdown');
 assert.equal(h.seats.reduce((sum,s)=>sum+s.stack,0),1005);
 assert.equal(h.returned.a,5);
});
test('AI sees only its own cards and is invariant to opponent cards and deck',()=>{
 const h=newHand(players([1000,1000,1000]),-1,0);
 const id=h.seats[h.turn].id,observation=observeBot(h,id);
 assert.equal('deck' in observation,false);
 assert.ok(observation.seats.every(p=>!('hole' in p)));
 const altered=structuredClone(h);
 const opponents=altered.seats.filter(p=>p.id!==id);
 [opponents[0].hole,opponents[1].hole]=[opponents[1].hole,opponents[0].hole];
 altered.deck.reverse();
 assert.deepEqual(observeBot(altered,id),observation);
 assert.deepEqual(botAction(h,id,seeded(19)),botAction(altered,id,seeded(19)));
});
test('AI estimates strong cards above weak cards and responds to large raises',()=>{
 const strong=newHand(players([1000,1000]),-1,0,arranged([c(9,0),c(14,0),c(5,1),c(14,1)]));
 let weak=newHand(players([1000,1000]),-1,0,arranged([c(14,0),c(7,0),c(13,1),c(2,1)]));
 const high=estimateBot(observeBot(strong,'a'),seeded(33),1200),low=estimateBot(observeBot(weak,'a'),seeded(33),1200);
 assert.ok(high.equity>0.72);assert.ok(low.equity<0.44);assert.ok(high.equity-low.equity>0.35);
 assert.equal(botAction(strong,'a',seeded(42)).action,'raise');
 weak=play(weak,'a','call',0,1);weak=play(weak,'b','all-in',0,2);
 assert.equal(botAction(weak,'a',seeded(42)).action,'fold');
});
test('AI excludes opponent side pots and never folds a guaranteed split river',()=>{
 const h=newHand(players([100,1000,1000]),-1,0);
 const o=observeBot(h,'a');
 o.seats[0].total=20;o.seats[0].stack=80;o.seats[1].total=1000;o.seats[2].total=1000;o.legal.call=80;
 const result=estimateBot(o,seeded(9),100);
 assert.equal(result.contestablePot,300);assert.ok(result.callReturn<=300);
 let tied=newHand(players([1000,1000]),-1,0,arranged([c(3,0),c(4,0),c(5,1),c(6,1),c(2,0),c(10,3),c(11,3),c(12,3),c(7,0),c(13,3),c(8,0),c(14,3)]));
 tied=play(tied,'a','call',0,1);tied=play(tied,'b','check',0,2);
 for(let i=0;i<2;i++){tied=play(tied,'b','check',0,3+i*2);tied=play(tied,'a','check',0,4+i*2);}
 assert.equal(tied.street,'river');tied=play(tied,'b','all-in',0,8);
 assert.equal(botAction(tied,'a',seeded(10)).action,'call');
 tied=play(tied,'a','call',0,9);assert.deepEqual(tied.seats.map(s=>s.stack),[1000,1000]);
});
test('AI-only games complete legally and conserve every chip',t=>{
 const rng=seeded(233),times=[];let moves=0;
 for(let round=0;round<12;round++){
  const initial=round%2===0?[1000,1000]:[85,200,450,700,1000,1500];
  let h=newHand(players(initial),-1,0,shuffledDeck(n=>Math.floor(rng()*n)));
  let actions=0;
  while(h.street!=='showdown'){
   const id=h.seats[h.turn].id,observation=observeBot(h,id),start=performance.now();
   const move=chooseBotAction(observation,rng);times.push(performance.now()-start);
   assert.doesNotThrow(()=>{h=play(h,id,move.action,move.amount,actions+1);});
   assert.ok(++actions<200,'AI hand did not terminate');
  }
  moves+=actions;assert.equal(h.seats.reduce((sum,s)=>sum+s.stack,0),initial.reduce((a,b)=>a+b,0));
 }
 times.sort((a,b)=>a-b);
 t.diagnostic('AI decisions: '+moves+'; median '+times[Math.floor(times.length/2)].toFixed(1)+'ms; p95 '+times[Math.floor(times.length*0.95)].toFixed(1)+'ms');
});

test('hand reference shows ten real example hands in descending strength',()=>{
 assert.equal(pokerHandGuide.length,10);
 const scores=pokerHandGuide.map(h=>scoreFive([...h.cards]));
 assert.equal(handLabel(scores[0]),'Straight flush');
 assert.equal(pokerHandGuide[0].name,'Royal flush');
 for(let i=1;i<scores.length;i++){
  assert.equal(handLabel(scores[i]),pokerHandGuide[i].name);
  assert.ok(scores[i-1]>scores[i]);
 }
});
test('AI pauses are variable, bounded, and do not depend on hidden cards',()=>{
 let h=newHand(players([1000,1000]),-1,0);
 assert.equal(botThinkDelay(h,'a',()=>0),1000);
 assert.equal(botThinkDelay(h,'a',()=>1),2450);
 const altered=structuredClone(h);altered.deck.reverse();altered.seats[0].hole.reverse();
 assert.equal(botThinkDelay(h,'a',()=>0.4),botThinkDelay(altered,'a',()=>0.4));
 h=play(h,'a','raise',100,1);
 assert.equal(botThinkDelay(h,'b',()=>0),1350);
 assert.equal(botThinkDelay(h,'b',()=>1),2800);
});
test('casual AI sees more affordable flops but still folds weak hands to large bets',t=>{
 // A weak offsuit 7-2 is playable heads-up for the small blind completion,
 // but not against a stack-sized raise. Use fixed samples for repeatability.
 const h=newHand(players([1000,1000]),-1,0,arranged([c(14,0),c(7,0),c(13,1),c(2,1)]));
 for(let i=0;i<8;i++)assert.equal(botAction(h,'a',seeded(i+100)).action,'call');
 const raised=play(play(h,'a','call',0,1),'b','all-in',0,2);
 for(let i=0;i<8;i++)assert.equal(botAction(raised,'a',seeded(i+100)).action,'fold');
 const rng=seeded(826),stats={fold:0,call:0,raise:0};
 for(let i=0;i<120;i++){
  const h=newHand(players([1000,1000,1000,1000,1000,1000]),-1,0,shuffledDeck(n=>Math.floor(rng()*n)));
  const move=botAction(h,h.seats[h.turn].id,rng);
  stats[move.action]=(stats[move.action]??0)+1;
  assert.doesNotThrow(()=>play(h,h.seats[h.turn].id,move.action,move.amount,1));
 }
 assert.ok(stats.fold<24,JSON.stringify(stats));
 t.diagnostic('Unraised six-player first decisions (120): '+JSON.stringify(stats));
});

test('all dealt cards are revealed only after settlement, even if a player folded',()=>{
 let h=newHand(players([1000,1000,1000]),-1,0);
 h=play(h,'a','fold',0,1);
 assert.equal(publicHand(h,'b').seats.find(s=>s.id==='a').hole.length,0);
 h=play(h,'b','fold',0,2);
 assert.equal(h.street,'showdown');
 assert.deepEqual(h.winners,['c']);
 const view=publicHand(h,'a');
 assert.ok(view.seats.every(s=>s.hole.length===2));
 assert.equal('deck' in view,false);
 const results=showdownResults(view,'a',false);
 assert.equal(results.length,1);assert.equal(results[0].id,'c');assert.deepEqual(results[0].cards,[]);
 assert.equal(results[0].label,undefined);
});
test('winning five-card selection matches evaluator and reports all side-pot winners',()=>{
 const deck=arranged([c(13,0),c(12,0),c(14,0),c(13,1),c(12,1),c(14,1),c(4,0),c(2,0),c(3,1),c(7,2),c(5,0),c(9,3),c(6,0),c(11,1)]);
 let h=newHand(players([100,200,300]),-1,0,deck);
 h=play(h,'a','all-in',0,1);h=play(h,'b','all-in',0,2);h=play(h,'c','call',0,3);
 const view=publicHand(h,'a'),results=showdownResults(view,'a',false);
 assert.deepEqual(results.map(r=>[r.id,r.amount]),[['a',300],['b',200]]);
 for(const result of results){
  const cards=[...h.seats.find(s=>s.id===result.id).hole,...h.board];
  assert.equal(result.cards.length,5);assert.equal(scoreFive(result.cards),bestHand(cards));
  assert.ok(result.cards.every(c=>cards.includes(c)));
 }
 const hidden=showdownResults(view,'a',true);
 assert.deepEqual(hidden[0].cards,[]);assert.equal(hidden[0].label,undefined);assert.equal(hidden[0].amount,300);
 assert.deepEqual(hidden[1],results[1]);
 assert.equal(bestFiveCards([1,2]).length,0);
});
test('shared royal flush reports both winners without inventing a single winner',()=>{
 let h=newHand(players([1000,1000]),-1,0,arranged([c(3,0),c(4,0),c(5,1),c(6,1),c(2,0),c(10,3),c(11,3),c(12,3),c(7,0),c(13,3),c(8,0),c(14,3)]));
 h=play(h,'a','all-in',0,1);h=play(h,'b','call',0,2);
 const results=showdownResults(publicHand(h,'a'),'a',false);
 assert.equal(results.length,2);
 assert.ok(results.every(r=>r.amount===1000&&r.label==='Royal flush'&&r.cards.every(card=>h.board.includes(card))));
});
