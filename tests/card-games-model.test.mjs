import test from 'node:test';
import assert from 'node:assert/strict';
import {freshDeck} from '../preview/src/features/games/game-model.ts';
import {blackjackValue,startTwentyOne,hitTwentyOne,standTwentyOne,dealTwentyOne,startTwentyOneVisit,playTwentyOneVisit,startSolitaire,drawSolitaire,moveSolitaire,solitaireSelection} from '../preview/src/features/games/card-games-model.ts';
const card=(rank,suit='♠')=>freshDeck().find(c=>c.rank===rank&&c.suit===suit);
test('twenty-one treats aces flexibly and dealer stops at 17',()=>{
 assert.equal(blackjackValue([card('A'),card('A','♥'),card('9')]),21);
 const state={player:[card('10'),card('8')],dealer:[card('10','♥'),card('6')],deck:[card('2','♦'),card('3','♦'),card('4','♦'),card('A','♦')],status:'playing'};
 assert.equal(standTwentyOne(state).status,'won');
 assert.equal(state.deck.length,4);
 assert.equal(hitTwentyOne({...state,deck:[card('2'),card('3'),card('4'),card('K')]}).status,'lost');
 const deal=startTwentyOne(()=>.2);assert.equal(deal.player.length,2);
});
test('solitaire starts with 52 unique cards and reverses the waste to recycle',()=>{
 const s=startSolitaire(()=>.3);
 assert.deepEqual(s.tableau.map(p=>p.length),[1,2,3,4,5,6,7]);
 assert.equal(s.stock.length,24);
 assert.ok(s.tableau.every(p=>p.filter(c=>c.up).length===1));
 let next=s;for(let i=0;i<24;i++)next=drawSolitaire(next);
 assert.equal(next.stock.length,0);assert.equal(next.waste.length,24);
 const recycled=drawSolitaire(next);assert.deepEqual(recycled.stock,s.stock);
 assert.equal(recycled.waste.length,0);
});
test('solitaire moves legal sequences, flips exposed cards and guards foundations',()=>{
 const s={tableau:[[{...card('5'),up:false},{...card('Q','♥'),up:true},{...card('J'),up:true}],[{...card('K'),up:true}],[],[],[],[],[]],stock:[],waste:[card('A','♦')],foundations:{'♠':[],'♥':[],'♦':[],'♣':[]}};
 const src={kind:'tableau',column:0,index:1};
 assert.equal(solitaireSelection(s,src).length,2);
 assert.equal(moveSolitaire(s,src,{kind:'tableau',column:2}),s);
 const moved=moveSolitaire(s,src,{kind:'tableau',column:1});
 assert.equal(moved.tableau[1].length,3);assert.equal(moved.tableau[0][0].up,true);assert.equal(s.tableau[0][0].up,false);
 const founded=moveSolitaire(moved,{kind:'waste'},{kind:'foundation',suit:'♦'});
 assert.equal(founded.foundations['♦'].length,1);assert.equal(founded.waste.length,0);
});

test('twenty-one keeps the original shoe, refills when low and counts each completed hand once',()=>{
 const tail=[card('2'),card('3'),card('4'),card('5'),card('6'),card('7'),card('8'),card('9'),card('10'),card('J')];
 const deck=[...freshDeck().filter(c=>!tail.some(t=>t.rank===c.rank&&t.suit===c.suit)).slice(0,20),...tail];
 const game=dealTwentyOne(deck,()=>.2);
 assert.deepEqual(game.player,[card('J'),card('10')]);
 // Natural 20 stays active and the shoe is retained after dealing.
 assert.equal(game.status,'playing');assert.equal(game.deck.length,26);
 assert.equal(deck.length,30);
 const hit={deck:[card('2','♥'),card('3','♥'),card('4','♥'),card('A','♥')],player:[card('10'),card('10','♦')],dealer:[card('10','♥'),card('7')],status:'playing'};
 const twentyOne=hitTwentyOne(hit,()=>.2);
 assert.equal(blackjackValue(twentyOne.player),21);assert.equal(twentyOne.status,'playing');
 const visit={game:twentyOne,hand:0,wins:0,losses:0,pushes:0};
 assert.equal(playTwentyOneVisit(visit,'deal'),visit);
 const finished=playTwentyOneVisit(visit,'stand',()=>.2);
 assert.equal(finished.wins,1);assert.equal(playTwentyOneVisit(finished,'stand'),finished);
 const dealt=playTwentyOneVisit(finished,'deal',()=>.2);assert.equal(dealt.hand,1);assert.ok(dealt.game.deck.length>0);
 const start=startTwentyOneVisit(()=>.2);assert.equal(start.hand,0);
});

test('Blackjack resolves natural 21 immediately and never duplicates cards within a hand',()=>{
 const tail=[card('10','♥'),card('A','♥'),card('K'),card('A')];
 const deck=[...freshDeck().filter(c=>!tail.some(t=>t.rank===c.rank&&t.suit===c.suit)),...tail];
 assert.equal(dealTwentyOne(deck).status,'push');
 const dealerNatural=[card('K','♥'),card('A','♥'),card('9'),card('A')];
 assert.equal(dealTwentyOne([...freshDeck().filter(c=>!dealerNatural.some(t=>t.rank===c.rank&&t.suit===c.suit)),...dealerNatural]).status,'lost');
 let visit=startTwentyOneVisit();for(let i=0;i<100;i++){
  while(visit.game.status==='playing')visit=playTwentyOneVisit(visit,blackjackValue(visit.game.player)<17?'hit':'stand');
  const cards=[...visit.game.deck,...visit.game.player,...visit.game.dealer].map(c=>c.rank+c.suit);
  assert.equal(new Set(cards).size,cards.length);
  visit=playTwentyOneVisit(visit,'deal');
 }
});
