import {shuffle,ticWinner,type Random,type TicCell,type Mark} from './game-model.ts';
import type {AssociationLevel} from './association-data.ts';
type WordCard={id:string;text:string;emoji:string;category:number};
type AssocSnapshot={piles:WordCard[][];stock:WordCard[];done:WordCard[][];moves:number};
export type AssociationGame=AssocSnapshot&{level:AssociationLevel;history:AssocSnapshot[]};
export function startAssociation(level:AssociationLevel,random:Random=Math.random):AssociationGame{
 const cards=shuffle(level.categories.flatMap((cat,category)=>cat.words.map((word,i)=>({id:category+':'+i,text:typeof word==='string'?word:word[0],emoji:typeof word==='string'?'':word[1],category}))),random);
 const count=level.categories.length,piles=Array.from({length:count},()=>[] as WordCard[]),stock=[...cards];
 const n=Math.max(1,Math.min(3,Math.floor(cards.length/count)));
 for(let r=0;r<n;r++)for(let p=0;p<count;p++){const c=stock.shift();if(c)piles[p]!.push(c);}
 return {level,piles,stock,done:level.categories.map(()=>[]),moves:0,history:[]};
}
export function sortAssociation(state:AssociationGame,pile:number,category:number):AssociationGame{
 const card=state.piles[pile]?.at(-1);if(!card||card.category!==category||!state.done[category])return state;
 const piles=state.piles.map(p=>[...p]),stock=[...state.stock],done=state.done.map(p=>[...p]);
 piles[pile]!.pop();done[category]!.push(card);
 if(!piles[pile]!.length&&stock.length)piles[pile]!.push(stock.shift()!);
 return {...state,piles,stock,done,moves:state.moves+1,history:[...state.history,{piles:state.piles,stock:state.stock,done:state.done,moves:state.moves}]};
}
export function undoAssociation(state:AssociationGame):AssociationGame{
 const old=state.history.at(-1);return old?{...state,...old,history:state.history.slice(0,-1)}:state;
}
export function associationComplete(state:AssociationGame){return state.done.every((p,i)=>p.length===state.level.categories[i]!.words.length);}
export type UltimateState={cells:TicCell[];nextBig:number|null;turn:Mark};
export const startUltimate=():UltimateState=>({cells:Array<TicCell>(81).fill(null),nextBig:null,turn:'X'});
export function ultimateResults(cells:readonly TicCell[]){return Array.from({length:9},(_,i)=>ticWinner(cells.slice(i*9,i*9+9)));}
export function ultimateWinner(cells:readonly TicCell[]){
 const results=ultimateResults(cells),winner=ticWinner(results.map(v=>v==='draw'?null:v));
 return winner==='X'||winner==='O'?winner:results.every(Boolean)?'draw':null;
}
export function ultimateLegalBoards(state:UltimateState){
 if(ultimateWinner(state.cells))return [];
 const results=ultimateResults(state.cells);
 if(state.nextBig!==null&&results[state.nextBig]===null)return [state.nextBig];
 return results.flatMap((v,i)=>v===null?[i]:[]);
}
export function ultimateMove(state:UltimateState,big:number,small:number):UltimateState{
 if(!Number.isInteger(big)||!Number.isInteger(small)||small<0||small>=9||!ultimateLegalBoards(state).includes(big)||state.cells[big*9+small]!==null)return state;
 const cells=[...state.cells];cells[big*9+small]=state.turn;
 return {cells,turn:state.turn==='X'?'O':'X',nextBig:ultimateResults(cells)[small]===null?small:null};
}
