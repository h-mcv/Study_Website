import {freshDeck,shuffle,type Card,type Random} from './game-model.ts';

export function blackjackValue(hand:readonly Card[]){
 let total=hand.reduce((sum,c)=>sum+(c.rank==='A'?11:Math.min(c.value,10)),0),aces=hand.filter(c=>c.rank==='A').length;
 while(total>21&&aces>0){total-=10;aces--;}
 return total;
}
export type TwentyOne={deck:Card[];player:Card[];dealer:Card[];status:'playing'|'won'|'lost'|'push'};
function drawTwentyOne(deck:Card[]){
 const card=deck.pop();if(!card)throw Error('Blackjack shoe unexpectedly exhausted.');return card;
}
export function dealTwentyOne(previous:readonly Card[],random:Random=Math.random):TwentyOne{
 // Reserve enough cards to finish a hand without reintroducing cards in play.
 const deck=previous.length<24?shuffle(freshDeck(),random):[...previous],player=[drawTwentyOne(deck),drawTwentyOne(deck)],dealer=[drawTwentyOne(deck),drawTwentyOne(deck)];
 const state:TwentyOne={deck,player,dealer,status:'playing'};
 const p=blackjackValue(player)===21,d=blackjackValue(dealer)===21;
 return p||d?{...state,status:p&&d?'push':p?'won':'lost'}:state;
}
export function startTwentyOne(random:Random=Math.random):TwentyOne{
 return dealTwentyOne(shuffle(freshDeck(),random),random);
}
export function hitTwentyOne(state:TwentyOne,_random:Random=Math.random):TwentyOne{
 if(state.status!=='playing')return state;
 const deck=[...state.deck],player=[...state.player,drawTwentyOne(deck)];
 // Hitting exactly 21 does not end a hand: the player still chooses Stand.
 return {...state,deck,player,status:blackjackValue(player)>21?'lost':'playing'};
}
export function standTwentyOne(state:TwentyOne,_random:Random=Math.random):TwentyOne{
 if(state.status!=='playing')return state;
 const deck=[...state.deck],dealer=[...state.dealer];
 while(blackjackValue(dealer)<17)dealer.push(drawTwentyOne(deck));
 const p=blackjackValue(state.player),d=blackjackValue(dealer);
 return {...state,deck,dealer,status:p>21?'lost':d>21||p>d?'won':p===d?'push':'lost'};
}

export type TwentyOneVisit={game:TwentyOne;hand:number;wins:number;losses:number;pushes:number};
function countTwentyOne(visit:TwentyOneVisit,game:TwentyOne,newHand=false):TwentyOneVisit{
 const settled=game.status!=='playing'&&(newHand||visit.game.status==='playing');
 return {game,hand:visit.hand+Number(newHand),wins:visit.wins+Number(settled&&game.status==='won'),losses:visit.losses+Number(settled&&game.status==='lost'),pushes:visit.pushes+Number(settled&&game.status==='push')};
}
export function startTwentyOneVisit(random:Random=Math.random):TwentyOneVisit{
 const game=startTwentyOne(random);
 return {game,hand:0,wins:Number(game.status==='won'),losses:Number(game.status==='lost'),pushes:Number(game.status==='push')};
}
export function playTwentyOneVisit(visit:TwentyOneVisit,action:'hit'|'stand'|'deal',random:Random=Math.random):TwentyOneVisit{
 if(action==='deal')return visit.game.status==='playing'?visit:countTwentyOne(visit,dealTwentyOne(visit.game.deck,random),true);
 if(visit.game.status!=='playing')return visit;
 return countTwentyOne(visit,action==='hit'?hitTwentyOne(visit.game,random):standTwentyOne(visit.game,random));
}
export type TableauCard=Card&{up:boolean};
export type Solitaire={tableau:TableauCard[][];stock:Card[];waste:Card[];foundations:Record<Card['suit'],Card[]>};
export type SolitaireSource={kind:'waste'}|{kind:'tableau';column:number;index:number};
export type SolitaireTarget={kind:'foundation';suit:Card['suit']}|{kind:'tableau';column:number};
const red=(c:Card)=>c.suit==='♥'||c.suit==='♦';
export const solitaireSuits=['♠','♥','♦','♣'] as const;
export function startSolitaire(random:Random=Math.random):Solitaire{
 const deck=shuffle(freshDeck(),random);
 const tableau=Array.from({length:7},(_,column)=>Array.from({length:column+1},(_,row)=>({...deck.pop()!,up:row===column})));
 return {tableau,stock:deck,waste:[],foundations:{'♠':[],'♥':[],'♦':[],'♣':[]}};
}
export function drawSolitaire(state:Solitaire):Solitaire{
 if(!state.stock.length)return {...state,stock:[...state.waste].reverse(),waste:[]};
 const stock=[...state.stock],waste=[...state.waste,stock.pop()!];return {...state,stock,waste};
}
export function solitaireSelection(state:Solitaire,source:SolitaireSource):Card[]{
 if(source.kind==='waste')return state.waste.length?[state.waste.at(-1)!]:[];
 const column=state.tableau[source.column];
 if(!column||!Number.isInteger(source.index)||source.index<0)return [];
 const cards=column.slice(source.index);
 if(!cards.length||cards.some(c=>!c.up))return [];
 if(cards.some((c,i)=>i>0&&(red(c)===red(cards[i-1]!)||c.value!==cards[i-1]!.value-1)))return [];
 return cards;
}
export function moveSolitaire(state:Solitaire,source:SolitaireSource,target:SolitaireTarget):Solitaire{
 const cards=solitaireSelection(state,source);if(!cards.length)return state;
 const first=cards[0]!;
 if(target.kind==='tableau'){
  if(source.kind==='tableau'&&source.column===target.column)return state;
  const dest=state.tableau[target.column];if(!dest)return state;
  const top=dest.at(-1);
  if(top?(!top.up||red(top)===red(first)||top.value!==first.value+1):first.rank!=='K')return state;
 }else{
  const pile=state.foundations[target.suit];if(!pile||cards.length!==1||first.suit!==target.suit||first.value!==pile.length+1)return state;
 }
 const tableau=state.tableau.map(col=>[...col]),waste=[...state.waste],foundations={...state.foundations};
 if(source.kind==='waste')waste.pop();else{
  const col=tableau[source.column]!;col.splice(source.index);
  if(col.length)col[col.length-1]={...col.at(-1)!,up:true};
 }
 if(target.kind==='tableau')tableau[target.column]!.push(...cards.map(c=>({...c,up:true})));
 else foundations[target.suit]=[...foundations[target.suit],first];
 return {...state,tableau,waste,foundations};
}
export function solitaireComplete(state:Solitaire){return solitaireSuits.every(s=>state.foundations[s].length===13);}
