import {useReportWin} from './GameProgress';
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Button, TextInput } from '../../ui/controls';
import { NativeInput } from '../../ui/native-controls';
import {shuffle} from './game-model';
import { wordleBotAnalysis,cellKey,connectionGroups,crossCells,generateCrossword,startConnections,startWordGame,submitConnections,submitWord,type CrossWord,type LetterResult } from './word-puzzle-model';

const letterColors:Record<LetterResult,string>={correct:'#237d53',present:'#987119',absent:'#616975'};
export function Wordle(){
 const [game,setGame]=useState(startWordGame),[guess,setGuess]=useState(''),[error,setError]=useState(''),[bot,setBot]=useState(false);
 useReportWin(game.status==='won');
 const analysis=useMemo(()=>bot?wordleBotAnalysis(game.guesses):null,[bot,game.guesses]);
 const suggestions=game.status==='playing'?analysis?.suggestions??[]:[];
 const keyboard=new Map<string,LetterResult>();
 const weight={absent:0,present:1,correct:2};
 game.guesses.forEach(g=>g.result.forEach((v,i)=>{const l=g.word[i]!,old=keyboard.get(l);if(!old||weight[v]>weight[old])keyboard.set(l,v);}));
 function submit(){try{setGame(submitWord(game,guess));setGuess('');setError('');}catch(e){setError(e instanceof Error?e.message:'Invalid guess.');}}
 function restart(){let next=startWordGame();for(let i=0;i<5&&next.answer===game.answer;i++)next=startWordGame();setGame(next);setGuess('');setError('');setBot(false);}
 return <div className="sl-stack">
  <p role="status">{game.status==='won'?'Correct! '+game.guesses.length+' guesses.':game.status==='lost'?'The word was '+game.answer+'.':'Guess the five-letter word in six attempts.'}</p>
  <div className="react-game-grid arcade-wordle-board" style={{gridTemplateColumns:'repeat(5,minmax(0,1fr))',maxWidth:340}} role="group" aria-label="Wordle board">{Array.from({length:30},(_,i)=>{const row=Math.floor(i/5),col=i%5,g=game.guesses[row],result=g?.result[col],letter=g?.word[col]??(row===game.guesses.length?guess[col]:'')??'';return <div className="react-game-tile" key={i} style={{aspectRatio:'1'}} aria-label={'Guess '+(row+1)+', letter '+(col+1)+': '+(letter||'empty')+(result?', '+result:'')}><span key={(result?'result':'typing')+':'+letter} className="arcade-letter" data-result={result} data-typed={!!letter&&!result} style={{background:result?letterColors[result]:undefined,color:result?'white':undefined,'--letter-index':col} as CSSProperties}>{letter||'·'}</span></div>;})}</div>
  <p className="sl-help">Green: correct place · Gold: wrong place · Grey: absent.</p>
  <form className="sl-stack" onSubmit={e=>{e.preventDefault();submit();}}><TextInput label="Five-letter guess" value={guess} maxLength={5} autoComplete="off" disabled={game.status!=='playing'} onChange={e=>{setGuess(e.target.value.toUpperCase().replace(/[^A-Z]/g,'').slice(0,5));setError('');}} error={error||undefined}/><Button type="submit" disabled={game.status!=='playing'||guess.length!==5}>Submit guess</Button></form>
  <div className="sl-stack arcade-keyboard" role="group" aria-label="Wordle keyboard">{['QWERTYUIOP','ASDFGHJKL','ZXCVBNM'].map(row=><div key={row} style={{display:'grid',gridTemplateColumns:'repeat('+row.length+',minmax(0,1fr))',gap:4}}>{Array.from(row,l=><Button key={l} variant="outline" size="sm" disabled={game.status!=='playing'||guess.length>=5} style={{minWidth:0,padding:'6px 0',background:keyboard.has(l)?letterColors[keyboard.get(l)!]:undefined,color:keyboard.has(l)?'white':undefined}} aria-label={l+(keyboard.has(l)?', '+keyboard.get(l):'')} onClick={()=>{setGuess(v=>(v+l).slice(0,5));setError('');}}>{l}</Button>)}</div>)}</div>
  <div className="sl-row"><Button variant="outline" disabled={!guess||game.status!=='playing'} onClick={()=>setGuess(v=>v.slice(0,-1))}>Backspace</Button><Button variant="outline" onClick={()=>setBot(v=>!v)}>{bot?'Hide':'Show'} Wordle Bot</Button><Button variant="outline" onClick={restart}>New word</Button></div>
  {bot&&analysis&&<section className="sl-stack" aria-label="Wordle Bot"><h3>Information-based suggestions</h3><p>{analysis.candidates.length} possible answers remain.</p>{suggestions.length>0&&<ol>{suggestions.map(v=><li key={v.word}><Button size="sm" variant="outline" disabled={game.status!=='playing'} onClick={()=>{setGuess(v.word);setError('');}}>{v.word}</Button> · {v.bits.toFixed(2)} bits</li>)}</ol>}{analysis.reviews.length>0&&<><h4>Guess review</h4><div className="sl-table-scroll"><table className="sl-data-table"><thead><tr><th scope="col">Guess</th><th scope="col">Rating</th><th scope="col">Information</th><th scope="col">Candidates</th></tr></thead><tbody>{[...analysis.reviews].reverse().map((review,i)=><tr key={i}><th scope="row">{review.word}</th><td>{review.rating}</td><td>{review.bits.toFixed(2)} / {review.bestBits.toFixed(2)} bits</td><td>{review.before} → {review.after}</td></tr>)}</tbody></table></div></>}<p className="sl-help">Ranks guesses by expected information from remaining possible answers. Each previous guess is rated using only the candidates that were known before that attempt.</p></section>}
 </div>;
}
const groupColors=['#c39b30','#509357','#467eaf','#8963a6'];
export function Connections(){
 const [game,setGame]=useState(startConnections),[selected,setSelected]=useState<string[]>([]),[message,setMessage]=useState(''),[attempts,setAttempts]=useState<string[]>([]);
 useReportWin(game.status==='won');
 const groups=connectionGroups(game);
 const gridRef=useRef<HTMLDivElement>(null),positions=useRef(new Map<string,DOMRect>());
 function rememberPositions(){positions.current=new Map(Array.from(gridRef.current?.querySelectorAll<HTMLElement>('[data-word]')??[]).map(el=>[el.dataset.word!,el.getBoundingClientRect()]));}
 useLayoutEffect(()=>{const old=positions.current;positions.current=new Map();if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;gridRef.current?.querySelectorAll<HTMLElement>('[data-word]').forEach(el=>{const before=old.get(el.dataset.word!);if(!before)return;const now=el.getBoundingClientRect(),dx=before.x-now.x,dy=before.y-now.y;if(dx||dy)el.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'translate(0,0)'}],{duration:190,easing:'cubic-bezier(.2,.8,.25,1)'});});},[game.tiles]);
 function submit(){const key=[...selected].sort().join('|');if(attempts.includes(key)){setMessage('Already tried that group.');return;}rememberPositions();const next=submitConnections(game,selected);if(next.mistakes>game.mistakes)setAttempts(v=>[...v,key]);setGame(next);setSelected([]);setMessage(next.solved.length>game.solved.length?'Correct group!':next.mistakes>game.mistakes?(groups.some((g,i)=>!game.solved.includes(i)&&selected.filter(w=>g.words.includes(w)).length===3)?'One away!':'Not a group. Try again.'):'Select four words.');}
 return <div className="sl-stack"><p role="status">{game.status==='won'?'All four groups solved!':game.status==='lost'?'No mistakes remaining. Solutions below.':(4-game.mistakes)+' mistakes remaining · '+game.solved.length+' of 4 groups solved. '+message}</p>
  {groups.map((g,i)=>(game.solved.includes(i)||game.status==='lost')&&<div key={i} className="arcade-solved-group" style={{background:groupColors[i],color:'#101418',padding:12,borderRadius:8}}><strong>{g.name}</strong><p style={{margin:0}}>{g.words.join(' · ')}</p></div>)}
  {game.status==='playing'&&<div ref={gridRef} className="react-game-grid arcade-connections-board" style={{gridTemplateColumns:'repeat(4,minmax(0,1fr))'}} role="group" aria-label="Connections words">{game.tiles.map(word=><Button key={word} data-word={word} variant={selected.includes(word)?'primary':'outline'} aria-pressed={selected.includes(word)} size="sm" style={{minWidth:0,padding:5,whiteSpace:'normal',overflowWrap:'anywhere',minHeight:58}} onClick={()=>setSelected(v=>v.includes(word)?v.filter(w=>w!==word):v.length<4?[...v,word]:v)}>{word}</Button>)}</div>}
  <div className="sl-row"><Button disabled={selected.length!==4||game.status!=='playing'} onClick={submit}>Submit group</Button><Button variant="outline" disabled={!selected.length} onClick={()=>setSelected([])}>Deselect all</Button><Button variant="outline" disabled={game.status!=='playing'} onClick={()=>{rememberPositions();setGame(v=>({...v,tiles:shuffle(v.tiles)}));}}>Shuffle</Button><Button variant="outline" onClick={()=>{let next=startConnections();for(let i=0;i<5&&next.puzzle===game.puzzle;i++)next=startConnections();setGame(next);setSelected([]);setMessage('');setAttempts([]);}}>New puzzle</Button></div>
 </div>;
}
export function Crossword(){
 const [puzzle,setPuzzle]=useState(generateCrossword),[values,setValues]=useState<Record<string,string>>({}),[active,setActive]=useState<CrossWord|null>(null),[checked,setChecked]=useState(false),[revealed,setRevealed]=useState(false);
 const refs=useRef(new Map<string,HTMLInputElement>());
 useReportWin(!!puzzle&&!revealed&&[...puzzle.solution].every(([key,value])=>values[key]===value),puzzle);
 function restart(){setPuzzle(generateCrossword());setValues({});setActive(null);setChecked(false);setRevealed(false);}
 if(!puzzle)return <div className="sl-stack"><p>Could not generate a connected puzzle. Try again.</p><Button onClick={restart}>Generate crossword</Button></div>;
 const filled=[...puzzle.solution.keys()].filter(k=>values[k]).length,correct=[...puzzle.solution].filter(([k,v])=>values[k]===v).length;
 const activeCells=active?crossCells(active):[];
 function focusClue(word:CrossWord){setActive(word);refs.current.get(crossCells(word)[0]!)?.focus();}
 function advance(key:string,direction:number){const word=active&&crossCells(active).includes(key)?active:puzzle!.words.find(w=>crossCells(w).includes(key));if(word){const cells=crossCells(word),next=cells[cells.indexOf(key)+direction];if(next)refs.current.get(next)?.focus();}}
 return <div className="sl-stack"><p role="status">{revealed?'Solution revealed.':correct===puzzle.solution.size?'Crossword complete!':checked?correct+' of '+puzzle.solution.size+' letters correct.':filled+' of '+puzzle.solution.size+' cells filled.'}</p>
  <div role="group" aria-label="Crossword board" className="arcade-crossword-board" style={{display:'grid',gridTemplateColumns:'repeat('+puzzle.width+',minmax(0,1fr))',gap:1,width:'100%',maxWidth:660,background:'#25303b',padding:2}}>{Array.from({length:puzzle.width*puzzle.height},(_,i)=>{const row=Math.floor(i/puzzle.width),col=i%puzzle.width,key=cellKey(row,col),number=puzzle.words.find(w=>w.row===row&&w.col===col)?.number;
   if(!puzzle.solution.has(key))return <div key={key} style={{background:'#25303b',aspectRatio:'1'}}/>;
   const wrong=checked&&values[key]&&values[key]!==puzzle.solution.get(key);
   return <div key={key} style={{position:'relative',aspectRatio:'1',minWidth:0,background:wrong?'#ffd9d9':activeCells.includes(key)?'#cde3fb':'#fff',color:'#101418'}}>{number&&<span style={{position:'absolute',top:0,left:1,fontSize:'clamp(7px,1vw,10px)',pointerEvents:'none'}}>{number}</span>}
    <NativeInput ref={node=>{if(node)refs.current.set(key,node);else refs.current.delete(key);}} aria-label={'Row '+(row+1)+', column '+(col+1)} value={values[key]??''} maxLength={1} readOnly={revealed} autoComplete="off" inputMode="text" autoCapitalize="characters" style={{width:'100%',height:'100%',minWidth:0,padding:'5px 0 0',border:0,borderRadius:0,background:'transparent',color:'inherit',textAlign:'center',fontWeight:600,fontSize:'clamp(10px,2.4vw,20px)'}} onFocus={e=>{e.target.select();if(!active||!activeCells.includes(key))setActive(puzzle.words.find(w=>crossCells(w).includes(key))??null);}} onChange={e=>{const value=e.target.value.toUpperCase().replace(/[^A-Z]/g,'').slice(-1);setValues(v=>({...v,[key]:value}));setChecked(false);if(value)advance(key,1);}} onKeyDown={e=>{if(e.key==='Backspace'&&!values[key]){e.preventDefault();advance(key,-1);}if(e.key==='Enter'){e.preventDefault();const other=puzzle.words.find(w=>w!==active&&crossCells(w).includes(key));if(other)setActive(other);}const offset:Record<string,[number,number]>={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]};const d=offset[e.key];if(d){e.preventDefault();refs.current.get(cellKey(row+d[0],col+d[1]))?.focus();}}}/>
   </div>;
  })}</div>
  <div className="sl-row"><Button onClick={()=>setChecked(true)}>Check crossword</Button><Button variant="outline" onClick={()=>{setValues(Object.fromEntries(puzzle.solution));setRevealed(true);}}>Reveal solution</Button><Button variant="outline" onClick={restart}>New crossword</Button></div>
  {(['across','down'] as const).map(dir=><section className="sl-stack" key={dir}><h3>{dir==='across'?'Across':'Down'}</h3>{puzzle.words.filter(w=>w.dir===dir).map(w=><Button key={w.number} variant={active===w?'primary':'ghost'} style={{justifyContent:'start',whiteSpace:'normal',textAlign:'left'}} onClick={()=>focusClue(w)}>{w.number}. {w.clue} ({w.word.length})</Button>)}</section>)}
 </div>;
}
