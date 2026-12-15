import {useCallback,useEffect,useRef,useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import {Button} from '../../ui/controls';
import {NativeInput,NativeSelect} from '../../ui/native-controls';
import {newHand,play,publicHand,botAction,rank,suit,bestHand,handLabel,type Action,type Hand,type PublicHand} from '../../../../supabase/functions/poker/engine.ts';
import './poker.css';

type Room={id:string;code:string;revision:number;host:string;me:string;players:{id:string;name:string;stack:number}[];hand:PublicHand|null};
type Result={room?:Room;error?:string;left?:boolean};
const suits=['♣','♦','♥','♠'],ranks=['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const suitNames=['clubs','diamonds','hearts','spades'];
function PlayingCard({card}:{card?:number|undefined}){
 if(card===undefined)return <span className="poker-card poker-card-back" aria-label="Hidden card">♠</span>;
 const s=suit(card),r=ranks[rank(card)-2];
 return <span className="poker-card" data-red={s===1||s===2} aria-label={r+' of '+suitNames[s]}><b>{r}</b><span>{suits[s]}</span></span>;
}
const botNames=['Alex','Sam','Robin','Casey','Morgan'];
function localStart(count:number){return newHand([{id:'you',name:'You',stack:1000},...botNames.slice(0,count).map((name,i)=>({id:'bot-'+i,name,stack:1000}))]);}
const phaseNames={preflop:'Pre-flop',flop:'Flop',turn:'Turn',river:'River',showdown:'Hand complete'};
function PokerTable({hand,me,onAct,onNext,nextLabel,canNext,busy,live}:{hand:PublicHand;me:string;onAct:(action:Action,amount?:number)=>void;onNext:()=>void;nextLabel:string;canNext:boolean;busy:boolean;live:boolean}){
 const options=hand.legal,seat=hand.seats.find(p=>p.id===me),turn=hand.seats[hand.turn],done=hand.street==='showdown';
 const [amount,setAmount]=useState(options.minRaise??0),[now,setNow]=useState(Date.now);
 const currentAmount=Math.max(options.minRaise??0,Math.min(options.maxRaise,Math.trunc(amount)||options.minRaise||0));
 useEffect(()=>{if(!live||done)return;const t=window.setInterval(()=>setNow(Date.now()),250);return()=>window.clearInterval(t);},[live,done]);
 const playerName=(p:{id:string;name:string})=>p.id===me?'You':p.name;
 const seats=hand.seats;
 const total=seats.reduce((sum,p)=>sum+p.total,0);
 const myCards=seat?.hole??[];
 const label=myCards.length===2&&hand.board.length>=3?handLabel(bestHand([...myCards,...hand.board])):'';
 return <div className="poker-game">
  <div className="poker-top"><span>{phaseNames[hand.street]}</span><span>Blinds {hand.smallBlind}/{hand.bigBlind}</span>{live&&!done&&<span>{Math.max(0,Math.ceil((hand.deadline-now)/1000))}s</span>}</div>
  <div className="poker-felt">
   <div className="poker-seats" aria-label="Players">{seats.filter(p=>p.id!==me).map(p=><div key={p.id} className="poker-seat" data-active={turn?.id===p.id} data-folded={p.folded}>
     <div className="poker-seat-name">{playerName(p)} {seats[hand.dealer]?.id===p.id&&<small className="poker-dealer" title="Dealer">D</small>}</div>
     <strong>{p.stack.toLocaleString()} chips</strong>
     <div className="poker-mini-cards">{p.hole.length===2?p.hole.map(c=><PlayingCard key={c} card={c}/>):!p.folded&&<><PlayingCard/><PlayingCard/></>}</div>
     <small>{p.last||(!p.folded?'In hand':'Out')}{p.street>0&&!done?' · '+p.street:''}</small>
    </div>)}</div>
   <div className="poker-center"><div className="poker-pot">{done?'Final pot':'Pot'} <strong>{total.toLocaleString()}</strong></div><div className="poker-community" aria-label="Community cards">{Array.from({length:5},(_,i)=>hand.board[i]===undefined?<span key={i} className="poker-empty" aria-label="Undealt community card"/>:<PlayingCard key={i} card={hand.board[i]}/>)}</div><p role="status" className="poker-status">{done?hand.message:turn?.id===me?'Your turn':turn?playerName(turn)+'’s turn':'Dealing…'}</p></div>
   {seat&&<div className="poker-own" data-active={turn?.id===me}><div><strong>You {seats[hand.dealer]?.id===me&&<small className="poker-dealer" title="Dealer">D</small>}</strong><div>{seat.stack.toLocaleString()} chips {seat.street>0&&!done?' · '+seat.street+' in':' '}</div><small>{seat.folded?'Folded':label||seat.last||' '}</small></div><div className="poker-own-cards">{myCards.map(c=><PlayingCard key={c} card={c}/>)}</div></div>}
  </div>
  {done?<div className="poker-actions">{canNext?<Button onClick={onNext} disabled={busy}>{nextLabel}</Button>:<span>Waiting for the host to deal the next hand.</span>}</div>:<div className="poker-controls">
    <div className="poker-actions"><Button variant="outline" disabled={!options.fold||busy} onClick={()=>onAct('fold')}>Fold</Button>
    <Button disabled={busy||(!options.check&&!options.call)} onClick={()=>onAct(options.check?'check':'call')}>{options.check?'Check':options.call?'Call '+options.call:'Check / Call'}</Button>
    <Button variant="outline" disabled={!options.allIn||busy} onClick={()=>onAct('all-in')}>All-in</Button></div>
    {options.minRaise!==null&&<div className="poker-raise"><label>Raise to <NativeInput type="number" min={options.minRaise} max={options.maxRaise} step={1} value={currentAmount} onChange={e=>setAmount(Number(e.target.value))}/></label><NativeInput aria-label="Raise amount" type="range" min={options.minRaise} max={options.maxRaise} value={currentAmount} onChange={e=>setAmount(Number(e.target.value))}/><Button disabled={busy} onClick={()=>onAct('raise',currentAmount)}>{hand.bet===0?'Bet':'Raise'} {currentAmount}</Button></div>}
  </div>}
 </div>;
}
export function Poker({client}:{client?:SupabaseClient|undefined}={}){
 const [mode,setMode]=useState<'menu'|'ai'|'live'>('menu'),[bots,setBots]=useState(3),[hand,setHand]=useState<Hand|null>(null);
 const [room,setRoom]=useState<Room|null>(null),[code,setCode]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[connected,setConnected]=useState(false);
 const mounted=useRef(true),generation=useRef(0),latest=useRef<Room|null>(null),pending=useRef(false);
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
   if(!previous||previous.id!==next.id||previous.revision<=next.revision){latest.current=next;setRoom(next);}
  }
  if(showError)setMessage(result.error??'');
 },[]);
 const refresh=useCallback(async()=>{
  const current=latest.current,token=generation.current;if(!current)return;
  try{const result=await invoke({op:'get',code:current.code});apply(result,token,Boolean(result.error));}
  catch{if(mounted.current&&generation.current===token)setMessage('Connection interrupted. Reconnecting…');}
 },[invoke,apply]);
 const roomId=room?.id;
 useEffect(()=>{
  if(!client||!roomId)return;
  let active=true;
  const channel=client.channel('poker-'+roomId).on('postgres_changes',{event:'UPDATE',schema:'public',table:'poker_room_signals',filter:'id=eq.'+roomId},()=>{void refresh();}).subscribe(status=>{
   if(!active)return;setConnected(status==='SUBSCRIBED');if(status==='SUBSCRIBED')void refresh();
  });
  const timer=window.setInterval(()=>{void refresh();},8000);
  return()=>{active=false;window.clearInterval(timer);void client.removeChannel(channel);};
 },[client,roomId,refresh]);
 const deadline=room?.hand?.deadline;
 useEffect(()=>{if(!deadline)return;const timer=window.setTimeout(()=>{void refresh();},Math.max(0,deadline-Date.now()+120));return()=>window.clearTimeout(timer);},[deadline,refresh]);
 useEffect(()=>{
  if(mode!=='ai'||!hand||hand.street==='showdown'||hand.seats[hand.turn]?.id==='you')return;
  const timer=window.setTimeout(()=>{const id=hand.seats[hand.turn]!.id;const next=botAction(hand,id);setHand(play(hand,id,next.action,next.amount));},450);
  return()=>window.clearTimeout(timer);
 },[mode,hand]);
 async function command(op:string,extra:Record<string,unknown>={}){
  if(pending.current)return;
  pending.current=true;setBusy(true);setMessage('');
  const token=generation.current;
  try{
   const current=latest.current;
   const result=await invoke({op,code:current?.code??code,revision:current?.revision,...extra});
   apply(result,token,true);
  }catch{if(mounted.current&&generation.current===token)setMessage('Connection interrupted. Please retry.');}
  finally{pending.current=false;if(mounted.current)setBusy(false);}
 }
 function menu(){generation.current++;latest.current=null;setRoom(null);setMode('menu');setMessage('');setConnected(false);}
 function leave(){if(room&&!room.hand){void command('leave').finally(menu);}else menu();}
 if(mode==='menu')return <div className="poker-menu sl-stack">
  <div className="poker-menu-hero"><span aria-hidden="true">♠ ♥ ♦ ♣</span><h2>Texas Hold’em</h2><p>Play a casual table with virtual chips. No real money, prizes or purchases.</p></div>
  <div className="poker-mode-grid"><section className="sl-card sl-stack"><h3>Play against AI</h3><p>Choose your table size and play instantly.</p><label>AI opponents <NativeSelect value={bots} onChange={e=>setBots(Number(e.target.value))}>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n}</option>)}</NativeSelect></label><Button onClick={()=>{setHand(localStart(bots));setMode('ai');}}>Play AI</Button></section>
  <section className="sl-card sl-stack"><h3>Live multiplayer</h3><p>Invite friends to a private table of 2–6 players.</p><Button disabled={!client} onClick={()=>setMode('live')}>Live rooms</Button>{!client&&<small>Sign in to join or create a live table.</small>}</section></div>
  <details><summary>How to play</summary><p>Make the best five-card hand using your two private cards and the five shared cards. Each player starts with 1,000 virtual chips. Check, call, raise or fold in turn; ties split the pot. Hand ranks from strongest to weakest: straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, one pair, high card.</p></details>
 </div>;
 if(mode==='ai'&&hand){
  const remaining=hand.seats.filter(s=>s.stack>0).length,canContinue=remaining>=2&&hand.seats.some(s=>s.id==='you'&&s.stack>0);
  return <div className="sl-stack"><div className="sl-row"><Button variant="ghost" onClick={menu}>← Poker menu</Button><span>AI table</span></div><PokerTable hand={publicHand(hand,'you')} me="you" onAct={(action,amount)=>setHand(current=>current&&current.seats[current.turn]?.id==='you'?play(current,'you',action,amount):current)} onNext={()=>setHand(canContinue?newHand(hand.seats.map(s=>({id:s.id,name:s.name,stack:s.stack})),hand.dealer):localStart(bots))} nextLabel={canContinue?'Next hand':'New table'} canNext busy={false} live={false}/></div>;
 }
 const onlineHand=room?.hand;
 return <div className="sl-stack"><div className="sl-row"><Button variant="ghost" disabled={busy} onClick={leave}>← Poker menu</Button><span>{room?(connected?'Live connection':'Reconnecting / syncing'):'Live rooms'}</span></div>
  {message&&<p role="status">{message}</p>}
  {!room?<div className="poker-mode-grid"><section className="sl-card sl-stack"><h3>Create a table</h3><p>Share the private room code with friends.</p><Button disabled={busy||!client} onClick={()=>void command('create')}>Create room</Button></section><section className="sl-card sl-stack"><h3>Join a table</h3><form className="sl-stack" onSubmit={e=>{e.preventDefault();void command('join');}}><label>Room code <NativeInput autoComplete="off" autoCapitalize="characters" maxLength={14} value={code} onChange={e=>setCode(e.target.value.toUpperCase())} placeholder="12-character code"/></label><Button type="submit" disabled={busy||!client||code.replace(/[\s-]/g,'').length!==12}>Join room</Button></form></section></div>:<>
   <div className="poker-room-bar"><div>Room code <strong>{room.code}</strong></div><Button variant="outline" onClick={()=>{void Promise.resolve().then(()=>navigator.clipboard.writeText(room.code)).then(()=>setMessage('Room code copied')).catch(()=>setMessage('Select and copy the displayed room code.'));}}>Copy code</Button></div>
   {!onlineHand?<div className="sl-card sl-stack"><h3>Waiting room · {room.players.length}/6</h3><div className="poker-lobby">{room.players.map(p=><div key={p.id}>{p.id===room.me?'You':p.name}{p.id===room.host?' · Host':''}</div>)}</div>{room.host===room.me?<Button disabled={busy||room.players.length<2} onClick={()=>void command('start')}>Deal first hand</Button>:<p>Waiting for the host to start.</p>}</div>:
    <PokerTable hand={onlineHand} me={room.me} onAct={(action,amount)=>void command('act',{action,amount})} onNext={()=>void command('start')} nextLabel="Next hand" canNext={room.host===room.me&&onlineHand.seats.filter(s=>s.stack>0).length>=2} busy={busy} live/>}
   {onlineHand?.street==='showdown'&&onlineHand.seats.filter(s=>s.stack>0).length<2&&<p>Table complete. Return to the menu to start another game.</p>}
  </>}
 </div>;
}
