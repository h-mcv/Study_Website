import {bestHand,scoreFive,handLabel,type Card,type PublicHand} from '../../../../supabase/functions/poker/engine.ts';

// Only use the cards already visible to this client. Hidden live hands stay hidden.
export function bestFiveCards(cards:Card[]):Card[]{
 if(cards.length<5||cards.length>7)return [];
 const target=bestHand(cards);
 for(let a=0;a<cards.length-4;a++)for(let b=a+1;b<cards.length-3;b++)for(let c=b+1;c<cards.length-2;c++)for(let d=c+1;d<cards.length-1;d++)for(let e=d+1;e<cards.length;e++){
  const five=[cards[a]!,cards[b]!,cards[c]!,cards[d]!,cards[e]!];
  if(scoreFive(five)===target)return five;
 }
 return [];
}
export function showdownResults(hand:PublicHand,me:string,cardsHidden:boolean){
 if(hand.street!=='showdown')return [];
 return hand.winners.flatMap(id=>{
  const seat=hand.seats.find(s=>s.id===id);
  if(!seat)return [];
  const visible=!(id===me&&cardsHidden)&&seat.hole.length===2&&hand.board.length===5&&hand.revealed.includes(id);
  const five=visible?bestFiveCards([...seat.hole,...hand.board]):[];
  const label=five.length===5?handLabel(scoreFive(five)):undefined;
  const royal=label==='Straight flush'&&five.every(c=>c%13+2>=10);
  return [{id,name:seat.name,amount:hand.payouts[id]??0,cards:five,label:royal?'Royal flush':label}];
 });
}
