import {useCallback,useEffect,useId,useRef,useState} from 'react';
import type {CSSProperties} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import {Button,IconButton} from '../../ui/controls';
import {NativeInput,NativeSelect} from '../../ui/native-controls';
import {newHand,play,publicHand,botAction,botThinkDelay,rank,suit,bestHand,handLabel,type Action,type Hand,type PublicHand} from '../../../../supabase/functions/poker/engine.ts';
import {pokerHandGuide} from './poker-hand-guide';
import {showdownResults} from './poker-showdown';
import './poker.css';

type Visibility='public'|'private';
type Room={id:string;code:string;revision:number;serverNow:number;visibility:Visibility;permanent?:boolean;host:string;me:string;players:{id:string;name:string;stack:number}[];hand:PublicHand|null};
type LobbyRoom={code:string;players:number;status:'waiting'|'between hands'|'playing';visibility?:Visibility;permanent?:boolean;balance?:number|null;seated?:boolean};
type Result={room?:Room;error?:string;left?:boolean;publicRooms?:LobbyRoom[];myRooms?:LobbyRoom[]};
const suits=['♣','♦','♥','♠'],ranks=['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const suitNames=['clubs','diamonds','hearts','spades'];
function PlayingCard({card,winning=false}:{card?:number|undefined;winning?:boolean}){
 if(card===undefined)return <span className="poker-card poker-card-back" aria-label="Hidden card">♠</span>;
 const s=suit(card),r=ranks[rank(card)-2];
 return <span className="poker-card" data-winning={winning} data-red={s===1||s===2} aria-label={r+' of '+suitNames[s]}><b>{r}</b><span>{suits[s]}</span></span>;
}
function HandReference(){
 const [open,setOpen]=useState(false),id=useId(),root=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(!open)return;
  const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false);};
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){setOpen(false);root.current?.querySelector('button')?.focus();}};
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
 },[open]);
 return <div className="poker-hand-reference" ref={root}>
  <IconButton label="Hand rankings" variant="outline" size="sm" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(value=>!value)}>
   <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 5.5 2.8 7a2 2 0 0 0-.6 2.7l5.2 9a2 2 0 0 0 2.7.7l1.5-.9"/><rect x="8" y="2.5" width="12" height="17" rx="2"/><path d="m14 7 3 4-3 4-3-4 3-4Z"/>
   </svg>
  </IconButton>
  <div id={id} hidden={!open} className="sl-card poker-hand-guide" role="region" aria-label="Poker hand rankings">
   <div className="poker-guide-heading"><div><strong>Hand rankings</strong><small>Strongest to weakest · best five cards</small></div><IconButton label="Close hand rankings" size="sm" variant="ghost" onClick={()=>{setOpen(false);root.current?.querySelector('button')?.focus();}}>×</IconButton></div>
   <ol className="poker-guide-list">{pokerHandGuide.map((item,i)=><li key={item.name}><div className="poker-guide-info"><strong>{i+1}. {item.name}</strong><small>{item.description}</small></div><div className="poker-guide-cards" aria-label={item.name+' example'}>{item.cards.map(card=><PlayingCard key={card} card={card}/>)}</div></li>)}</ol>
  </div>
 </div>;
}
// The animation is decorative, finite and never affects table actions.
function WinnerConfetti(){
 return <span className="poker-winner-confetti" aria-hidden="true">{Array.from({length:14},(_,i)=><i key={i} style={{'--confetti-angle':(i*137.5)+'deg','--confetti-distance':(35+i%4*13)+'px','--confetti-delay':(i%5*35)+'ms','--confetti-color':['#f6cb68','#fff3bd','#74d8ae','#e8f4ff','#f2a4a4'][i%5]} as CSSProperties}/>)}</span>;
}
const botNames=['Alex','Sam','Robin','Casey','Morgan'];
function localStart(count:number,accountName?:string){return newHand([{id:'you',name:accountName??'You',stack:1000},...botNames.slice(0,count).map((name,i)=>({id:'bot-'+i,name,stack:1000}))]);}
const phaseNames={preflop:'Pre-flop',flop:'Flop',turn:'Turn',river:'River',showdown:'Hand complete'};
function PokerTable({hand,me,onAct,onNext,nextLabel,canNext,busy,live,cardsHidden,onToggleCards,clockOffset=0,nextMessage='Waiting for the host to deal the next hand.'}:{hand:PublicHand;me:string;onAct:(action:Action,amount?:number)=>void;onNext:()=>void;nextLabel:string;canNext:boolean;busy:boolean;live:boolean;cardsHidden:boolean;onToggleCards:()=>void;clockOffset?:number;nextMessage?:string}){
 const options=hand.legal,seat=hand.seats.find(p=>p.id===me),turn=hand.seats[hand.turn],done=hand.street==='showdown';
 const [amount,setAmount]=useState(options.minRaise??0),[now,setNow]=useState(Date.now);
 const currentAmount=Math.max(options.minRaise??0,Math.min(options.maxRaise,Math.trunc(amount)||options.minRaise||0));
 useEffect(()=>{setAmount(options.minRaise??0);},[hand.turn,hand.street,options.minRaise]);
 useEffect(()=>{if(!live||done)return;const t=window.setInterval(()=>setNow(Date.now()),250);return()=>window.clearInterval(t);},[live,done]);
 const playerName=(p:{id:string;name:string})=>p.id===me?(p.name==='You'?'You':p.name+' (you)'):p.name;
 const seats=hand.seats;
 const total=seats.reduce((sum,p)=>sum+p.total,0)-(done?Object.values(hand.returned??{}).reduce((sum,n)=>sum+n,0):0);
 const myCards=seat?.hole??[];
 const label=!cardsHidden&&myCards.length===2&&hand.board.length>=3?handLabel(bestHand([...myCards,...hand.board])):'';
 const results=showdownResults(hand,me,cardsHidden);
 const winningCards=new Set(results.flatMap(result=>result.cards));
 const winnerOf=(id:string)=>results.find(result=>result.id===id);
 const handResult=results.length===1?(results[0]!.id===me?'You win!':results[0]!.name+' wins!'):results.length>1?'Multiple winners':'Hand complete';
 const visibleHandLabel=(p:PublicHand['seats'][number])=>done&&p.hole.length===2&&hand.board.length===5&&!(p.id===me&&cardsHidden)?handLabel(bestHand([...p.hole,...hand.board])):undefined;
 return <div className="poker-game">
  <div className="poker-top"><span>{phaseNames[hand.street]}</span><span>Blinds {hand.smallBlind}/{hand.bigBlind}</span>{live&&!done&&<span>{Math.max(0,Math.ceil((hand.deadline-now-clockOffset)/1000))}s</span>}<div className="poker-top-actions">{myCards.length===2&&<Button variant="outline" size="sm" aria-pressed={cardsHidden} onClick={onToggleCards}>{cardsHidden?'Show cards':'Hide cards'}</Button>}<HandReference/></div></div>
  <div className="poker-felt" data-showdown={done}>
   <div className="poker-seats" aria-label="Players">{seats.filter(p=>p.id!==me).map(p=><div key={p.id} className="poker-seat" data-active={turn?.id===p.id} data-folded={p.folded} data-winner={!!winnerOf(p.id)}>
     {winnerOf(p.id)&&<WinnerConfetti/>}
     <div className="poker-seat-name">{playerName(p)} {seats[hand.dealer]?.id===p.id&&<small className="poker-dealer" title="Dealer">D</small>}</div>
     <strong>{p.stack.toLocaleString()} chips</strong>
     <div className="poker-mini-cards">{p.hole.length===2?p.hole.map(c=><PlayingCard key={c} card={c} winning={!!winnerOf(p.id)?.cards.includes(c)}/>):(!p.folded||done&&p.last!=='Out')&&<><PlayingCard/><PlayingCard/></>}</div>
     <small>{done?(p.last==='Out'?'Out':p.folded?'Folded':visibleHandLabel(p)||'Hand revealed'):p.last||(!p.folded?'In hand':'Out')}{p.street>0&&!done?' · '+p.street:''}</small>{winnerOf(p.id)&&<div className="poker-win-tag">+{winnerOf(p.id)!.amount.toLocaleString()} chips</div>}
    </div>)}</div>
   <div className="poker-center"><div className="poker-pot">{done?'Final pot':'Pot'} <strong>{total.toLocaleString()}</strong></div><div className="poker-community" aria-label="Community cards">{Array.from({length:5},(_,i)=>hand.board[i]===undefined?<span key={i} className="poker-empty" aria-label="Undealt community card"/>:<PlayingCard key={i} card={hand.board[i]} winning={winningCards.has(hand.board[i]!)}/>)}</div>{done?<section className="poker-result" aria-label="Hand result" role="status"><h3>{handResult}</h3>{results.map(result=><div className="poker-result-winner" key={result.id}><div><strong>{results.length>1?result.name+(result.id===me?' (you)':'')+' · ':''}+{result.amount.toLocaleString()} chips</strong><small>{result.label??(hand.revealed.length===0?'Won without showdown':result.id===me&&cardsHidden?'Cards hidden':'Pot awarded')}</small></div>{result.cards.length>0&&<div className="poker-result-cards" aria-label={result.label+' winning five cards'}>{result.cards.map(card=><PlayingCard key={card} card={card} winning/>)}</div>}</div>)}</section>:<p role="status" className="poker-status">{turn?.id===me?'Your turn':turn?playerName(turn)+(live?'’s turn':' is thinking…'):'Dealing…'}</p>}</div>
   {seat&&<div className="poker-own" data-active={turn?.id===me} data-winner={!!winnerOf(me)}>{winnerOf(me)&&<WinnerConfetti/>}<div className="poker-own-info"><strong>{playerName(seat)} {seats[hand.dealer]?.id===me&&<small className="poker-dealer" title="Dealer">D</small>}</strong><div>{seat.stack.toLocaleString()} chips {seat.street>0&&!done?' · '+seat.street+' in':' '}</div><small>{seat.folded?'Folded':cardsHidden?'Cards hidden':label||seat.last||' '}</small>{winnerOf(me)&&<div className="poker-win-tag">+{winnerOf(me)!.amount.toLocaleString()} chips</div>}</div><div className="poker-own-cards" aria-label={cardsHidden?'Your cards are hidden':'Your cards'}>{cardsHidden?myCards.map((_,i)=><PlayingCard key={i}/>):myCards.map(c=><PlayingCard key={c} card={c} winning={!!winnerOf(me)?.cards.includes(c)}/>)}</div></div>}
  </div>
  {done?<div className="poker-actions">{canNext?<Button onClick={onNext} disabled={busy}>{nextLabel}</Button>:<span>{nextMessage}</span>}</div>:<div className="poker-controls">
    <div className="poker-actions"><Button variant="outline" disabled={!options.fold||busy} onClick={()=>onAct('fold')}>Fold</Button>
    <Button disabled={busy||(!options.check&&!options.call)} onClick={()=>onAct(options.check?'check':'call')}>{options.check?'Check':options.call?'Call '+options.call:'Check / Call'}</Button>
    <Button variant="outline" disabled={!options.allIn||busy} onClick={()=>onAct('all-in')}>All-in</Button></div>
    {options.minRaise!==null&&<div className="poker-raise"><label>Raise to <NativeInput type="number" min={options.minRaise} max={options.maxRaise} step={1} value={currentAmount} onChange={e=>setAmount(Number(e.target.value))}/></label><NativeInput aria-label="Raise amount" type="range" min={options.minRaise} max={options.maxRaise} value={currentAmount} onChange={e=>setAmount(Number(e.target.value))}/><Button disabled={busy} onClick={()=>onAct('raise',currentAmount)}>{hand.bet===0?'Bet':'Raise'} {currentAmount}</Button></div>}
  </div>}
 </div>;
}
export function Poker({client,accountName}:{client?:SupabaseClient|undefined;accountName?:string|undefined}={}){
 const [cardsHidden,setCardsHidden]=useState(()=>{try{return sessionStorage.getItem('studylc:poker:hide-cards')==='1';}catch{return false;}});
 function toggleCards(){const next=!cardsHidden;setCardsHidden(next);try{sessionStorage.setItem('studylc:poker:hide-cards',next?'1':'0');}catch{/* optional local preference */}}
 const [mode,setMode]=useState<'menu'|'ai'|'live'>('menu'),[bots,setBots]=useState(3),[hand,setHand]=useState<Hand|null>(null);
 const [room,setRoom]=useState<Room|null>(null),[code,setCode]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[connected,setConnected]=useState(false);
 const [visibility,setVisibility]=useState<Visibility>('public'),[permanent,setPermanent]=useState(false),[lobby,setLobby]=useState<{publicRooms:LobbyRoom[];myRooms:LobbyRoom[]}|null>(null),[lobbyError,setLobbyError]=useState(''),[syncError,setSyncError]=useState(''),[clockOffset,setClockOffset]=useState(0);
 const mounted=useRef(true),generation=useRef(0),latest=useRef<Room|null>(null),pending=useRef(false),refreshing=useRef(false),refreshAgain=useRef(false),connectedRef=useRef(false),lastSync=useRef(0),listing=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;generation.current++;};},[]);
 const invoke=useCallback(async(body:Record<string,unknown>):Promise<Result>=>{
  if(!client)return {error:'Sign in to join a live table.'};
  const {data,error}=await client.functions.invoke<Result>('poker',{body});
  if(error)return {error:'Unable to reach the live table. Please retry.'};
  return data??{error:'Empty table response'};
 },[client]);
 const apply=useCallback((result:Result,token:number,showError:boolean)=>{
  if(!mounted.current||generation.current!==token)return;
  if(result.room){
   const next=result.room,previous=latest.current;
   if(!previous||previous.id!==next.id||previous.revision<=next.revision){
    latest.current=next;setRoom(next);setClockOffset(Number.isFinite(next.serverNow)?next.serverNow-Date.now():0);lastSync.current=Date.now();setSyncError('');
   }
  }
  if(showError)setMessage(result.error??'');
 },[]);
 const refresh=useCallback(async()=>{
  if(refreshing.current){refreshAgain.current=true;return;}
  refreshing.current=true;
  const token=generation.current;
  try{
   do{
    refreshAgain.current=false;const current=latest.current;if(!current||generation.current!==token)return;
    const result=await invoke({op:'get',code:current.code});
    if(!mounted.current||generation.current!==token)return;
    if(result.error&&!result.room){
     if(/not found or expired|Join this room first/.test(result.error)){
      generation.current++;latest.current=null;setRoom(null);setConnected(false);connectedRef.current=false;setMessage('Your room has closed or your seat expired. You can join another table.');setSyncError('');return;
     }
     setSyncError(result.error);
    }else apply(result,token,false);
   }while(refreshAgain.current);
  }catch{if(mounted.current&&generation.current===token)setSyncError('Connection interrupted. Reconnecting…');}
  finally{refreshing.current=false;}
 },[invoke,apply]);
 const roomId=room?.id;
 useEffect(()=>{
  if(!client||!roomId)return;
  let active=true;connectedRef.current=false;setConnected(false);
  const channel=client.channel('poker-'+roomId).on('postgres_changes',{event:'UPDATE',schema:'public',table:'poker_room_signals',filter:'id=eq.'+roomId},()=>{void refresh();}).subscribe(status=>{
   if(!active)return;connectedRef.current=status==='SUBSCRIBED';setConnected(connectedRef.current);if(connectedRef.current)void refresh();
  });
  const timer=window.setInterval(()=>{if(Date.now()-lastSync.current>=(connectedRef.current?8000:1800))void refresh();},2000);
  const visible=()=>{if(document.visibilityState==='visible')void refresh();};
  document.addEventListener('visibilitychange',visible);window.addEventListener('online',visible);
  return()=>{active=false;connectedRef.current=false;window.clearInterval(timer);document.removeEventListener('visibilitychange',visible);window.removeEventListener('online',visible);void client.removeChannel(channel);};
 },[client,roomId,refresh]);
 const deadline=room?.hand?.deadline;
 useEffect(()=>{if(!deadline)return;const timer=window.setTimeout(()=>{void refresh();},Math.max(500,deadline-Date.now()-clockOffset+180));return()=>window.clearTimeout(timer);},[deadline,clockOffset,refresh]);
 const refreshLobby=useCallback(async()=>{
  if(listing.current)return;listing.current=true;const token=generation.current;
  try{
   const result=await invoke({op:'list'});
   if(mounted.current&&generation.current===token&&!latest.current){
    if(result.error)setLobbyError(result.error);else{setLobby({publicRooms:result.publicRooms??[],myRooms:result.myRooms??[]});setLobbyError('');}
   }
  }catch{if(mounted.current&&generation.current===token)setLobbyError('Unable to load public rooms.');}
  finally{listing.current=false;}
 },[invoke]);
 useEffect(()=>{
  if(mode!=='live'||roomId||!client)return;
  void refreshLobby();const timer=window.setInterval(()=>{void refreshLobby();},4000);
  return()=>window.clearInterval(timer);
 },[mode,roomId,client,refreshLobby]);
 useEffect(()=>{
  if(mode!=='ai'||!hand||hand.street==='showdown'||hand.seats[hand.turn]?.id==='you')return;
  const id=hand.seats[hand.turn]!.id;
  const timer=window.setTimeout(()=>{const next=botAction(hand,id);setHand(current=>current===hand?play(hand,id,next.action,next.amount):current);},botThinkDelay(hand,id));
  return()=>window.clearTimeout(timer);
 },[mode,hand]);
 async function command(op:string,extra:Record<string,unknown>={}):Promise<Result|undefined>{
  if(pending.current)return;
  pending.current=true;setBusy(true);setMessage('');
  const token=generation.current;
  try{
   const current=latest.current;
   const result=await invoke({op,code:current?.code??code,revision:current?.revision,...extra});
   apply(result,token,true);return result;
  }catch{if(mounted.current&&generation.current===token)setMessage('Connection interrupted. Please retry.');}
  finally{pending.current=false;if(mounted.current)setBusy(false);}
  return undefined;
 }
 function menu(){generation.current++;latest.current=null;setRoom(null);setMode('menu');setMessage('');setSyncError('');setConnected(false);connectedRef.current=false;}
 async function leave(){if(!room){menu();return;}const result=await command('leave');if(result?.left){generation.current++;latest.current=null;setRoom(null);setConnected(false);connectedRef.current=false;setMessage('');setSyncError('');setLobby(null);if(room.permanent)setMessage('Your virtual chip balance is saved. Any unfinished hand will settle when it ends.');}}
 if(mode==='menu')return <div className="poker-menu sl-stack">
  <div className="poker-menu-hero"><span aria-hidden="true">♠ ♥ ♦ ♣</span><h2>Texas Hold’em</h2><p>Play a casual table with virtual chips. No real money, prizes or purchases. All dealt hands are revealed when the hand ends, including folded cards.</p></div>
  <div className="poker-mode-grid"><section className="sl-card sl-stack"><h3>Play against AI</h3><p>Choose your table size and play instantly.</p><label>AI opponents <NativeSelect value={bots} onChange={e=>setBots(Number(e.target.value))}>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n}</option>)}</NativeSelect></label><Button onClick={()=>{setHand(localStart(bots,accountName));setMode('ai');}}>Play AI</Button></section>
  <section className="sl-card sl-stack"><h3>Live multiplayer</h3><p>Join a casual or permanent public table, or invite friends to a private room.</p><Button disabled={!client} onClick={()=>setMode('live')}>Live rooms</Button>{!client&&<small>Sign in to join or create a live table.</small>}</section></div>
  <details><summary>How to play</summary><p>Make the best five-card hand using your two private cards and the five shared cards. Each player starts with 1,000 virtual chips. Check, call, raise or fold in turn; ties split the pot. Hand ranks from strongest to weakest: straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, one pair, high card.</p></details>
 </div>;
 if(mode==='ai'&&hand){
  const remaining=hand.seats.filter(s=>s.stack>0).length,canContinue=remaining>=2&&hand.seats.some(s=>s.id==='you'&&s.stack>0);
  return <div className="sl-stack"><div className="sl-row"><Button variant="ghost" onClick={menu}>← Poker menu</Button><span>AI table</span></div><PokerTable cardsHidden={cardsHidden} onToggleCards={toggleCards} hand={publicHand(hand,'you')} me="you" onAct={(action,amount)=>setHand(current=>current&&current.seats[current.turn]?.id==='you'?play(current,'you',action,amount):current)} onNext={()=>setHand(canContinue?newHand(hand.seats.map(s=>({id:s.id,name:s.name,stack:s.stack})),hand.dealer):localStart(bots,accountName))} nextLabel={canContinue?'Next hand':'New table'} canNext busy={false} live={false}/></div>;
 }
 const onlineHand=room?.hand,player=room?.players.find(p=>p.id===room.me),enough=(room?.players.filter(p=>p.stack>0).length??0)>=2;
 return <div className="sl-stack"><div className="sl-row"><Button variant="ghost" disabled={busy} onClick={()=>void leave()}>{room?'← Leave table':'← Poker menu'}</Button><span>{room?(connected&&!syncError?'Live connection':'Reconnecting / syncing'):'Live rooms'}</span></div>
  {message&&<p role="status">{message}</p>}{syncError&&<p role="status">{syncError}</p>}
  {!room?<><div className="poker-mode-grid"><section className="sl-card sl-stack"><h3>Create a table</h3><label>Room visibility <NativeSelect value={visibility} onChange={e=>setVisibility(e.target.value==='private'?'private':'public')}><option value="public">Public — anyone signed in can join</option><option value="private">Private — invitation code only</option></NativeSelect></label><label>Table type <NativeSelect value={permanent?'permanent':'casual'} onChange={e=>setPermanent(e.target.value==='permanent')}><option value="casual">Casual — resettable chips</option><option value="permanent">Permanent — saved chips</option></NativeSelect></label>{permanent&&<small>Receive 1,000 virtual chips on your first visit to this table. The balance persists even if everyone leaves; there are no resets or purchases.</small>}<Button disabled={busy||!client} onClick={()=>void command('create',{visibility,permanent})}>Create {permanent?'permanent ':''}{visibility} room</Button></section><section className="sl-card sl-stack"><h3>Join by code</h3><form className="sl-stack" onSubmit={e=>{e.preventDefault();void command('join');}}><label>Room code <NativeInput autoComplete="off" autoCapitalize="characters" maxLength={14} value={code} onChange={e=>setCode(e.target.value.toUpperCase())} placeholder="12-character code"/></label><Button type="submit" disabled={busy||!client||code.replace(/[\s-]/g,'').length!==12}>Join room</Button></form></section></div>
   {lobby?.myRooms.length? <section className="sl-card sl-stack"><h3>Your rooms</h3><div className="poker-room-list">{lobby.myRooms.map(r=><div key={r.code} className="poker-room-list-item"><div><strong>{r.permanent?'Permanent ':''}{r.visibility==='public'?'public':'private'} table {r.code.slice(-4)}</strong><small>{r.players}/6 players · {r.status}{r.permanent&&typeof r.balance==='number'?' · '+r.balance.toLocaleString()+' saved chips'+(r.status==='playing'?' (last settled)':''):''}</small></div><Button disabled={busy} variant="outline" onClick={()=>void command('join',{code:r.code})}>Resume</Button></div>)}</div></section>:null}
   <section className="sl-card sl-stack"><div className="poker-room-bar"><h3>Public tables</h3><Button size="sm" variant="outline" onClick={()=>void refreshLobby()}>Refresh</Button></div>
    {lobbyError?<p role="status">{lobbyError}</p>:!lobby?<p role="status">Loading tables…</p>:!lobby.publicRooms.length?<p>No open public tables. Create one to play with others.</p>:<div className="poker-room-list">{lobby.publicRooms.map(r=><div key={r.code} className="poker-room-list-item"><div><strong>{r.permanent?'Permanent table':'Table'} {r.code.slice(-4)}</strong><small>{r.players}/6 players · {r.status}</small></div><Button disabled={busy} onClick={()=>void command('join',{code:r.code})}>Join</Button></div>)}</div>}
   </section>
  </>:<>
   <div className="poker-room-bar"><div>{room.permanent?'Permanent · ':''}{room.visibility==='public'?'Public table':'Private table'} · Code <strong>{room.code}</strong></div><Button variant="outline" onClick={()=>{void Promise.resolve().then(()=>navigator.clipboard.writeText(room.code)).then(()=>setMessage('Room code copied')).catch(()=>setMessage('Select and copy the displayed room code.'));}}>Copy code</Button></div>
   {room.permanent&&player&&<div className="poker-saved-balance"><strong>{player.stack.toLocaleString()} virtual chips</strong><small>{onlineHand&&onlineHand.street!=='showdown'?'Current stack · the hand settles when it ends':'Saved balance · no resets or purchases'}</small>{player.stack===0&&(!onlineHand||onlineHand.street==='showdown')&&<p>No chips remain at this permanent table. You can still play casual tables.</p>}</div>}
   {!onlineHand?<div className="sl-card sl-stack"><h3>Waiting room · {room.players.length}/6</h3><small>All dealt cards are revealed to table players after the hand ends.</small><div className="poker-lobby">{room.players.map(p=><div key={p.id}>{p.name}{p.id===room.me?' (you)':''}{p.id===room.host?' · Host':''}{room.permanent&&<small style={{display:'block'}}>{p.stack.toLocaleString()} chips</small>}</div>)}</div>{room.host===room.me?<Button disabled={busy||!enough} onClick={()=>void command('start')}>Deal first hand</Button>:<p>Waiting for the host to start.</p>}</div>:
    <>
     {onlineHand.street==='showdown'&&!onlineHand.seats.some(s=>s.id===room.me)&&<p role="status">You’re seated for the next hand.</p>}
     <PokerTable cardsHidden={cardsHidden} onToggleCards={toggleCards} hand={onlineHand} me={room.me} onAct={(action,amount)=>void command('act',{action,amount})} onNext={()=>void command('start')} nextLabel="Next hand" canNext={room.host===room.me&&enough} nextMessage={!enough?'Waiting for at least two players with chips.':'Waiting for the host to deal the next hand.'} busy={busy} live clockOffset={clockOffset}/>
     {onlineHand.street==='showdown'&&!room.permanent&&player?.stack===0&&<div className="sl-row"><Button disabled={busy} variant="outline" onClick={()=>void command('rebuy')}>Reset virtual chips</Button><small>Start the next hand with 1,000 virtual chips.</small></div>}
     {onlineHand.street==='showdown'&&room.players.length<6&&<p className="sl-help">{room.visibility==='public'?'New players can join this table before the next deal.':'Friends can join with the room code before the next deal.'}</p>}
    </>}
  </>}
 </div>;
}
