import {useGameProgress} from './GameProgress';
import {useState} from 'react';
import {Button,SelectField} from '../../ui/controls';
import './association-presentation.css';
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
 return <div className="sl-stack">{!game?<><SelectField label="Puzzle collection" value={category} options={[{id:'classic',label:'Classic'},...WORDASSOC_SUBJECTS.map(s=>({id:s.id,label:s.title}))]} onChange={setCategory}/><div className="app-tool-grid">{levels.map(l=><div key={l.id} className="sl-card sl-stack"><Button variant="outline" onClick={()=>start(l)}>{allCompleted.includes(l.id)?'✓ ':''}{l.title}</Button><span className="sl-help">{l.categories.map(c=>c.name).join(' · ')}</span></div>)}</div><p>{allCompleted.length} levels completed.</p></>:<>
 <div className="sl-row"><Button variant="ghost" onClick={()=>setGame(null)}>← Levels</Button><strong>{game.level.title}</strong></div>
 <p role="status">{associationComplete(game)?'Level complete!':game.moves+' moves · '+game.stock.length+' stock cards. '+message}</p>
 <div className="assoc-react-board"><div role="group" aria-label="Word categories" className="assoc-react-categories">{game.level.categories.map((cat,i)=>{const landed=game.done[i]!.at(-1),complete=game.done[i]!.length===cat.words.length;return <div key={i} className="assoc-react-category" data-complete={complete}><Button variant="outline" disabled={selected===null||associationComplete(game)} style={{whiteSpace:'normal',width:'100%'}} onClick={()=>sort(i)}>{cat.name} · {game.done[i]!.length}/{cat.words.length}</Button><div className="assoc-react-landed" aria-label={landed?'Last sorted word: '+landed.text:'No words sorted'}>{landed?<><span>{landed.emoji}</span><strong>{landed.text}</strong></>:<span>Place a word here</span>}{complete&&<span className="assoc-react-complete">✓ Complete</span>}</div></div>;})}</div>
 <div role="group" aria-label="Word piles" className="assoc-react-piles">{game.piles.map((p,i)=>{const card=p.at(-1);return <div key={i} className="assoc-react-pile" data-count={Math.min(3,p.length)}><Button variant={selected===i?'primary':'outline'} disabled={!card||associationComplete(game)} aria-pressed={selected===i} onClick={()=>setSelected(v=>v===i?null:i)} style={{minHeight:94,whiteSpace:'normal',width:'100%'}}>{card?<span className="assoc-react-word"><span>{card.emoji}</span><strong>{card.text}</strong><small>{p.length} {p.length===1?'card':'cards'}</small></span>:'Empty pile'}</Button></div>;})}</div></div>
 {associationComplete(game)&&<div className="sl-card sl-stack"><h3>Level complete!</h3><p>Solved in {game.moves} moves.</p><div className="sl-row"><Button onClick={()=>setGame(null)}>Back to levels</Button><Button variant="outline" onClick={()=>start(game.level)}>Play again</Button></div></div>}
 <div className="sl-row"><Button variant="outline" disabled={!game.history.length} onClick={()=>{setGame(undoAssociation(game));setSelected(null);setMessage('');}}>Undo</Button><Button variant="outline" onClick={()=>start(game.level)}>Restart level</Button></div>
 <p className="sl-help">Select the top word from a pile, then choose its matching category. Empty piles automatically refill from stock.</p>
 </>}</div>;
}
export function UltimateTicTacToe({onlineAvailable=false}:{onlineAvailable?:boolean}={}){
 const [game,setGame]=useState(startUltimate);
 const legal=ultimateLegalBoards(game),results=ultimateResults(game.cells),winner=ultimateWinner(game.cells);
 return <div className="sl-stack"><p className="sl-help">Local two-player mode on this device. {onlineAvailable?'Use Online Ultimate Tic-Tac-Toe to challenge another student.':'Sign in to challenge another student online.'}</p>
 <p role="status">{winner==='draw'?'Draw.':winner?winner+' wins!':game.turn+' to move · '+(legal.length===1?'Board '+(legal[0]!+1):'Choose any available board')}</p>
 <div role="group" aria-label="Ultimate Tic-Tac-Toe board" style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:5,maxWidth:560}}>{results.map((result,big)=><div key={big} role="group" aria-label={'Board '+(big+1)+(result?', '+result:legal.includes(big)?', available':', unavailable')} style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:1,border:legal.includes(big)?'2px solid #3478c8':'1px solid currentColor',padding:2,opacity:result?.length===1?.7:1,borderRadius:4}}>{game.cells.slice(big*9,big*9+9).map((mark,small)=><Button key={small} size="sm" variant="outline" disabled={!legal.includes(big)||!!mark} style={{padding:0,minWidth:0,aspectRatio:'1',minHeight:0,fontSize:'clamp(10px,2.4vw,16px)',color:mark==='X'?'#2475c2':mark==='O'?'#ad343c':undefined}} aria-label={'Board '+(big+1)+', cell '+(small+1)+', '+(mark??'empty')} onClick={()=>setGame(ultimateMove(game,big,small))}>{mark??'·'}</Button>)}</div>)}</div>
 <Button variant="outline" onClick={()=>setGame(startUltimate())}>New local match</Button>

 <p className="sl-help">Your move sends the other player to the corresponding small board. A won or drawn destination allows free choice. Win three small boards in a line to win the match.</p></div>;
}
