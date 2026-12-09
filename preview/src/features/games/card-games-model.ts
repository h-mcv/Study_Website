import {freshDeck,shuffle,type Card,type Random} from './game-model.ts';

export function blackjackValue(hand:readonly Card[]){
 let total=hand.reduce((sum,c)=>sum+(c.rank==='A'?11:Math.min(c.value,10)),0),aces=hand.filter(c=>c.rank==='A').length;
 while(total>21&&aces>0){total-=10;aces--;}
 return total;
}
export type TwentyOne={deck:Card[];player:Card[];dealer:Card[];status:'playing'|'won'|'lost'|'push'};
export function startTwentyOne(random:Random=Math.random):TwentyOne{
 const deck=shuffle(freshDeck(),random);
 const player=[deck.pop()!,deck.pop()!],dealer=[deck.pop()!,deck.pop()!];
 const state:TwentyOne={deck,player,dealer,status:'playing'};
 return blackjackValue(player)===21?standTwentyOne(state):state;
}
export function hitTwentyOne(state:TwentyOne):TwentyOne{
 if(state.status!=='playing'||!state.deck.length)return state;
 const deck=[...state.deck],player=[...state.player,deck.pop()!];
 const value=blackjackValue(player);
 const next:TwentyOne={...state,deck,player,status:value>21?'lost':'playing'};
 return value===21?standTwentyOne(next):next;
}
export function standTwentyOne(state:TwentyOne):TwentyOne{
 if(state.status!=='playing')return state;
 const deck=[...state.deck],dealer=[...state.dealer];
 while(blackjackValue(dealer)<17&&deck.length)dealer.push(deck.pop()!);
 const p=blackjackValue(state.player),d=blackjackValue(dealer);
 return {...state,deck,dealer,status:p>21?'lost':d>21||p>d?'won':p===d?'push':'lost'};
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
