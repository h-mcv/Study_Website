import test from 'node:test';
import assert from 'node:assert/strict';
import {freshDeck} from '../preview/src/features/games/game-model.ts';
import {blackjackValue,startTwentyOne,hitTwentyOne,standTwentyOne,startSolitaire,drawSolitaire,moveSolitaire,solitaireSelection} from '../preview/src/features/games/card-games-model.ts';
const card=(rank,suit='♠')=>freshDeck().find(c=>c.rank===rank&&c.suit===suit);
test('twenty-one treats aces flexibly and dealer stops at 17',()=>{
 assert.equal(blackjackValue([card('A'),card('A','♥'),card('9')]),21);
 const state={player:[card('10'),card('8')],dealer:[card('10','♥'),card('6')],deck:[card('A','♦')],status:'playing'};
 assert.equal(standTwentyOne(state).status,'won');
 assert.equal(state.deck.length,1);
 assert.equal(hitTwentyOne({...state,deck:[card('K')]}).status,'lost');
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
