import {useReportWin} from './GameProgress';
import {useState} from 'react';
import {Button} from '../../ui/controls';
import {blackjackValue,startTwentyOneVisit,playTwentyOneVisit,startSolitaire,drawSolitaire,moveSolitaire,solitaireSelection,solitaireComplete,solitaireSuits,type SolitaireSource,type SolitaireTarget} from './card-games-model';
import type {Card} from './game-model';

const cardName=(c:Card)=>c.rank+' '+c.suit;
const cardColor=(c:Card)=>c.suit==='♥'||c.suit==='♦'?'#af283d':'#15212f';
function PlayingCard({card}:{card:Card}){return <div aria-label={cardName(card)} className="arcade-playing-card" style={{color:cardColor(card)}}><b>{card.rank}<small>{card.suit}</small></b><span aria-hidden="true">{card.suit}</span><b aria-hidden="true">{card.rank}<small>{card.suit}</small></b></div>;}
export function Blackjack(){
 const [visit,setVisit]=useState(()=>startTwentyOneVisit());
 const {game,hand,wins,losses,pushes}=visit;
 useReportWin(game.status==='won',hand);
 function play(action:'hit'|'stand'|'deal'){setVisit(playTwentyOneVisit(visit,action));}
 return <div className="sl-stack"><p className="sl-help">A no-stakes card game. No betting, currency or rewards.</p>
  <div className="arcade-score"><span><small>Wins</small><b>{wins}</b></span><span><small>Losses</small><b>{losses}</b></span><span><small>Draws</small><b>{pushes}</b></span></div>
  <h3>Dealer {game.status!=='playing'?'· '+blackjackValue(game.dealer):''}</h3>
  <div className="sl-row arcade-card-hand" role="group" aria-label="Dealer cards">{game.dealer.map((c,i)=>game.status==='playing'&&i===0?<div key={hand+':'+i} className="arcade-playing-card arcade-card-back" aria-label="Hidden card">◆</div>:<PlayingCard key={hand+':'+cardName(c)} card={c}/>)}</div>
  <h3>Your hand · {blackjackValue(game.player)}</h3><div className="sl-row arcade-card-hand" role="group" aria-label="Your cards">{game.player.map(c=><PlayingCard key={hand+':'+cardName(c)} card={c}/>)}</div>
  <p role="status">{game.status==='won'?'You win.':game.status==='lost'?'Dealer wins.':game.status==='push'?'Equal totals — draw.':'Draw a card or stand. Try to reach 21 without going over.'}</p>
  <div className="sl-row"><Button disabled={game.status!=='playing'} onClick={()=>play('hit')}>Hit</Button><Button disabled={game.status!=='playing'} onClick={()=>play('stand')}>Stand</Button><Button variant="outline" disabled={game.status==='playing'} onClick={()=>play('deal')}>New hand</Button></div>
 </div>;
}
export function Solitaire(){
 const [game,setGame]=useState(startSolitaire),[selected,setSelected]=useState<SolitaireSource|null>(null),[message,setMessage]=useState(''),[moves,setMoves]=useState(0);
 useReportWin(solitaireComplete(game));
 const count=solitaireSuits.reduce((n,s)=>n+game.foundations[s].length,0);
 function move(target:SolitaireTarget){
  if(!selected)return;
  const next=moveSolitaire(game,selected,target);
  if(next===game){setMessage('That move is not allowed.');return;}
  setGame(next);setMoves(v=>v+1);setSelected(null);setMessage('');
 }
 function choose(source:SolitaireSource){if(solitaireSelection(game,source).length){setSelected(source);setMessage('Choose a destination.');}}
 function restart(){setGame(startSolitaire());setMoves(0);setSelected(null);setMessage('');}
 const waste=game.waste.at(-1),selectedCards=selected?solitaireSelection(game,selected):[];
 function chooseOrMove(source:SolitaireSource){if(selected&&source.kind==='tableau'){const next=moveSolitaire(game,selected,{kind:'tableau',column:source.column});if(next!==game){setGame(next);setMoves(v=>v+1);setSelected(null);setMessage('');return;}}choose(source);}
 return <div className="sl-stack">
  <div className="arcade-score"><span><small>Foundations</small><b>{count}/52</b></span><span><small>Moves</small><b>{moves}</b></span></div><progress aria-label="Cards sorted" max={52} value={count} style={{width:'100%',accentColor:'var(--arcade-accent)'}}/><p role="status">{solitaireComplete(game)?'All cards sorted — you win!':message||'Build each foundation from ace to king.'}</p>
  <div className="sl-row"><Button variant="outline" onClick={()=>{setGame(drawSolitaire(game));setMoves(v=>v+1);setSelected(null);setMessage('');}} disabled={!game.stock.length&&!game.waste.length}>{game.stock.length?'Draw ('+game.stock.length+')':'Recycle stock'}</Button>
  <Button disabled={!waste} variant={selected?.kind==='waste'?'primary':'outline'} aria-label={waste?'Waste '+cardName(waste):'Empty waste'} onClick={()=>choose({kind:'waste'})}><span key={waste?cardName(waste):'empty'} className="arcade-solitaire-face">{waste?cardName(waste):'Waste empty'}</span></Button>
  <Button variant="outline" onClick={restart}>New deal</Button></div>
  <div role="group" aria-label="Foundations" style={{display:'grid',gridTemplateColumns:'repeat(4,minmax(0,1fr))',gap:6}}>{solitaireSuits.map(s=><Button key={s} variant="outline" style={{minWidth:0,padding:6}} aria-label={'Foundation '+s} disabled={!selected} onClick={()=>move({kind:'foundation',suit:s})}>{game.foundations[s].at(-1)?.rank??'A'} {s}<small> · {game.foundations[s].length}</small></Button>)}</div>
  <div role="group" aria-label="Solitaire tableau" className="arcade-solitaire-tableau" style={{display:'grid',gridTemplateColumns:'repeat(7,minmax(0,1fr))',gap:4,alignItems:'start'}}>{game.tableau.map((col,i)=><div key={i} className="sl-stack" style={{gap:3,minWidth:0}}>
   <Button variant="outline" size="sm" style={{padding:2,minWidth:0}} aria-label={'Move to column '+(i+1)} disabled={!selected} onClick={()=>move({kind:'tableau',column:i})}>↓ {i+1}</Button>
   {col.map((card,j)=>{const isSelected=selected?.kind==='tableau'&&selected.column===i&&j>=selected.index;return <Button key={cardName(card)} className="arcade-solitaire-piece" variant={isSelected?'primary':'outline'} size="sm" disabled={!card.up} style={{padding:2,minWidth:0,minHeight:36,background:card.up&&!isSelected?'#fff':card.up?undefined:'#315ba7',color:card.up&&!isSelected?cardColor(card):'#fff',fontSize:'clamp(10px,2.4vw,16px)'}} aria-label={'Column '+(i+1)+', '+(card.up?cardName(card):'face down')} aria-pressed={isSelected} onClick={()=>chooseOrMove({kind:'tableau',column:i,index:j})}><span key={String(card.up)} className="arcade-solitaire-face">{card.up?cardName(card):'◆'}</span></Button>;})}
   {!col.length&&<div className="sl-help" style={{textAlign:'center'}}>Empty</div>}
  </div>)}</div>
  {selectedCards.length>0&&<div className="sl-row"><span>Selected: {selectedCards.map(cardName).join(', ')}</span><Button variant="outline" onClick={()=>{setSelected(null);setMessage('');}}>Clear selection</Button></div>}
  <p className="sl-help">Select a face-up card or descending alternating-colour sequence. Use the arrow above a column or a suit foundation as the destination. Only kings start empty columns. Build foundations ace to king.</p>
 </div>;
}
