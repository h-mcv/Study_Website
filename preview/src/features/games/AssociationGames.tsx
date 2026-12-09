import {useGameProgress} from './GameProgress';
import {useState} from 'react';
import {Button,SelectField} from '../../ui/controls';
import {site} from '../../site';
import {WORDASSOC_CLASSIC_LEVELS,WORDASSOC_SUBJECTS,type AssociationLevel} from './association-data';
import {associationComplete,startAssociation,sortAssociation,undoAssociation,startUltimate,ultimateLegalBoards,ultimateMove,ultimateResults,ultimateWinner,type AssociationGame} from './association-model';

export function WordSolitaire(){
 const progress=useGameProgress();
 const [category,setCategory]=useState('classic'),[game,setGame]=useState<AssociationGame|null>(null),[selected,setSelected]=useState<number|null>(null),[completed,setCompleted]=useState<string[]>([]),[message,setMessage]=useState('');
 const allCompleted=[...new Set([...completed,...(progress?.levels??[])])];
 const levels=category==='classic'?WORDASSOC_CLASSIC_LEVELS:WORDASSOC_SUBJECTS.find(s=>s.id===category)?.levels??[];
 function start(level:AssociationLevel){setGame(startAssociation(level));setSelected(null);setMessage('');}
 function sort(i:number){
  if(!game||selected===null)return;
  const next=sortAssociation(game,selected,i);
  if(next===game){setMessage('That word belongs in another category.');setSelected(null);return;}
  setGame(next);setSelected(null);setMessage('');
  if(associationComplete(next)){setCompleted(v=>v.includes(next.level.id)?v:[...v,next.level.id]);progress?.recordLevel(next.level.id);}
 }
 return <div className="sl-stack">{!game?<><SelectField label="Puzzle collection" value={category} options={[{id:'classic',label:'Classic'},...WORDASSOC_SUBJECTS.map(s=>({id:s.id,label:s.title}))]} onChange={setCategory}/><div className="app-tool-grid">{levels.map(l=><Button variant="outline" key={l.id} onClick={()=>start(l)}>{allCompleted.includes(l.id)?'✓ ':''}{l.title}</Button>)}</div><p>{allCompleted.length} levels completed.</p></>:<>
 <div className="sl-row"><Button variant="ghost" onClick={()=>setGame(null)}>← Levels</Button><strong>{game.level.title}</strong></div>
 <p role="status">{associationComplete(game)?'Level complete!':game.moves+' moves · '+game.stock.length+' stock cards. '+message}</p>
 <div role="group" aria-label="Word categories" className="app-tool-grid">{game.level.categories.map((cat,i)=><Button key={i} variant="outline" disabled={selected===null||associationComplete(game)} style={{whiteSpace:'normal'}} onClick={()=>sort(i)}>{cat.name} · {game.done[i]!.length}/{cat.words.length}</Button>)}</div>
 <div role="group" aria-label="Word piles" className="app-tool-grid">{game.piles.map((p,i)=>{const card=p.at(-1);return <Button key={i} variant={selected===i?'primary':'outline'} disabled={!card} aria-pressed={selected===i} onClick={()=>setSelected(v=>v===i?null:i)} style={{minHeight:80,whiteSpace:'normal'}}>{card?card.emoji+' '+card.text+' · '+p.length:'Empty pile'}</Button>;})}</div>
 <div className="sl-row"><Button variant="outline" disabled={!game.history.length} onClick={()=>{setGame(undoAssociation(game));setSelected(null);setMessage('');}}>Undo</Button><Button variant="outline" onClick={()=>start(game.level)}>Restart level</Button></div>
 <p className="sl-help">Select the top word from a pile, then choose its matching category. Empty piles automatically refill from stock.</p>
 </>}</div>;
}
export function UltimateTicTacToe(){
 const [game,setGame]=useState(startUltimate);
 const legal=ultimateLegalBoards(game),results=ultimateResults(game.cells),winner=ultimateWinner(game.cells);
 return <div className="sl-stack"><p className="sl-help">Local two-player mode. Online invitations and matches remain on the original website.</p>
 <p role="status">{winner==='draw'?'Draw.':winner?winner+' wins!':game.turn+' to move · '+(legal.length===1?'Board '+(legal[0]!+1):'Choose any available board')}</p>
 <div role="group" aria-label="Ultimate Tic-Tac-Toe board" style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:5,maxWidth:560}}>{results.map((result,big)=><div key={big} role="group" aria-label={'Board '+(big+1)+(result?', '+result:legal.includes(big)?', available':', unavailable')} style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:1,border:legal.includes(big)?'2px solid #3478c8':'1px solid currentColor',padding:2,opacity:result?.length===1?.7:1,borderRadius:4}}>{game.cells.slice(big*9,big*9+9).map((mark,small)=><Button key={small} size="sm" variant="outline" disabled={!legal.includes(big)||!!mark} style={{padding:0,minWidth:0,aspectRatio:'1',minHeight:0,fontSize:'clamp(10px,2.4vw,16px)',color:mark==='X'?'#2475c2':mark==='O'?'#ad343c':undefined}} aria-label={'Board '+(big+1)+', cell '+(small+1)+', '+(mark??'empty')} onClick={()=>setGame(ultimateMove(game,big,small))}>{mark??'·'}</Button>)}</div>)}</div>
 <Button variant="outline" onClick={()=>setGame(startUltimate())}>New local match</Button>
 <a href={site.origin+'/games'}>Open original online multiplayer ↗</a>
 <p className="sl-help">Your move sends the other player to the corresponding small board. A won or drawn destination allows free choice. Win three small boards in a line to win the match.</p></div>;
}
