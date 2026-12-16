import {useCallback,useContext,useEffect,useRef,useState} from 'react';
import {ParityContext} from '../../parity/presentation';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import {Button,Checkbox,TextInput} from '../../ui/controls';
import {ultimateLegalBoards,ultimateResults} from './association-model';
import {scoreGames,type ProgressGameId} from './game-progress';
import {readLeaderboard,readUltimateLobby,readUltimateMatch,readGamePlayers,readOnlineReceipt,prepareUltimateMove,confirmUltimateMove,type LeaderboardOnlinePort,type UltimateOnlinePort,type GameLeaderboardData,type OnlineLobby,type OnlineMatch,type OnlinePlayer} from './game-online';

function useOnlineOperation(port:LeaderboardOnlinePort|UltimateOnlinePort){
 const active=useRef<AbortController|null>(null);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const cancel=useCallback(()=>{active.current?.abort();active.current=null;},[]);
 useEffect(()=>cancel,[port,cancel]);
 const run=useCallback(async<T,>(action:(signal:AbortSignal)=>Promise<T>,apply:(value:T)=>void,quiet=false)=>{
  if(active.current)return;
  const controller=new AbortController();active.current=controller;
  if(!quiet){setBusy(true);setMessage('');}
  try{const value=await action(controller.signal);if(!controller.signal.aborted&&active.current===controller)apply(value);}
  catch(error){if(!controller.signal.aborted&&active.current===controller)setMessage(error instanceof Error?error.message:'Online game request failed. Refresh before trying again.');}
  finally{if(active.current===controller){active.current=null;setBusy(false);}}
 },[]);
 return {busy,message,run,cancel};
}
export function GameLeaderboard({port,gameId}:{port:LeaderboardOnlinePort;gameId:ProgressGameId}){
 const parity=!!useContext(ParityContext);
 const [data,setData]=useState<GameLeaderboardData|null>(null);
 const {busy,message,run}=useOnlineOperation(port);
 const refresh=useCallback(()=>run(signal=>port.leaderboard(gameId,signal),value=>setData(readLeaderboard(value,port.ownerId,gameId))),[port,gameId,run]);
 useEffect(()=>{setData(null);void refresh();},[refresh]);
 async function visibility(show:boolean){
  if(!data)return;
  await run(signal=>port.setLeaderboardVisibility({gameId,show,expectedRevision:data.revision},signal),value=>setData(readLeaderboard(value,port.ownerId,gameId)));
 }
 async function publish(){
  if(!data?.visible)return;
  await run(signal=>port.publishSavedScore({gameId,expectedRevision:data.revision},signal),value=>setData(readLeaderboard(value,port.ownerId,gameId)));
 }
 const metric=(scoreGames as readonly string[]).includes(gameId)?'Best score':gameId==='wordassoc'?'Levels cleared':gameId==='blackjack'?'Hands won':'Wins';
 if(parity)return <section className="lb-card" aria-label="Online game leaderboard">
  <div className="lb-head"><strong>🏆 Leaderboard</strong><span className="small">{metric}</span></div>
  {data?<>{data.entries.length?<ol className="lb-list">{data.entries.map((entry,index)=><li className={entry.mine?'me':''} key={entry.id}>
   <span className="lb-rank">{['🥇','🥈','🥉'][index]??(index+1)+'.'}</span><span className="lb-name">{entry.name}{entry.mine?' (you)':''}</span>
   <span className="lb-score">{entry.score.toLocaleString('en-IE')}</span>
  </li>)}</ol>:<p className="small">No scores yet — be the first!</p>}
   {data.visible&&data.ownRank!==null&&!data.entries.some(entry=>entry.mine)&&<div className="lb-you">You: <strong>#{data.ownRank}</strong> · {data.ownScore?.toLocaleString('en-IE')??0}</div>}
   <label className="fc-check lb-opt"><NativeInput type="checkbox" checked={data.visible} disabled={busy} onChange={event=>void visibility(event.currentTarget.checked)}/> Show me on leaderboards</label>
   {data.visible&&<NativeButton type="button" className="button ghost" disabled={busy} onClick={()=>void publish()}>Publish saved {metric.toLowerCase()}</NativeButton>}
  </>:<><p className="small">{busy?'Loading…':'Couldn’t load the leaderboard.'}</p>{!busy&&<NativeButton type="button" className="button ghost" onClick={()=>void refresh()}>Retry</NativeButton>}</>}
  {message&&<p className="small" role="status">{message}</p>}
 </section>;
 return <section className="sl-card sl-stack" aria-label="Online game leaderboard">
  <h3>Leaderboard · {metric}</h3>
  {data?<><Checkbox label="Show me on leaderboards" checked={data.visible} disabled={busy} onChange={value=>void visibility(value)}/>
   {data.entries.length?<ol>{data.entries.map(entry=><li key={entry.id}>{entry.name}{entry.mine?' (you)':''} · {entry.score.toLocaleString()}</li>)}</ol>:<p>No scores published yet.</p>}
   {data.visible&&data.ownRank!==null&&!data.entries.some(entry=>entry.mine)&&<p>Your rank: {data.ownRank} · {data.ownScore??0}</p>}
   {data.visible&&<Button variant="outline" disabled={busy} onClick={()=>void publish()}>Publish saved {metric.toLowerCase()}</Button>}
   <p className="sl-help">Publish your saved account records. Local game scores are self-reported, not verified competitive results. Hiding your profile removes your published scores.</p>
  </>:<p>{busy?'Loading leaderboard…':'Leaderboard unavailable.'}</p>}
  <Button size="sm" variant="outline" disabled={busy} onClick={()=>void refresh()}>Refresh leaderboard</Button>
  {message&&<p role="status">{message}</p>}
 </section>;
}
export function OnlineUltimate({port}:{port:UltimateOnlinePort}){
 const [lobby,setLobby]=useState<OnlineLobby|null>(null),[match,setMatch]=useState<OnlineMatch|null>(null),[query,setQuery]=useState(''),[players,setPlayers]=useState<OnlinePlayer[]|null>(null),[notice,setNotice]=useState('');
 const {busy,message,run,cancel}=useOnlineOperation(port);
 const refresh=useCallback(()=>run(signal=>port.ultimateLobby(signal),value=>setLobby(readUltimateLobby(value,port.ownerId))),[port,run]);
 useEffect(()=>{setLobby(null);setMatch(null);setPlayers(null);void refresh();},[refresh]);
 const matchId=match?.id;
 const readMatch=useCallback((id:string,quiet=false)=>run(signal=>port.ultimateMatch(id,signal),value=>setMatch(readUltimateMatch(value,port.ownerId,id)),quiet),[port,run]);
 useEffect(()=>{
  if(!matchId)return;
  const timer=window.setInterval(()=>{if(!document.hidden)void readMatch(matchId,true);},4000);
  return()=>window.clearInterval(timer);
 },[matchId,readMatch]);
 async function search(){
  if(query.trim().length<3||query.trim().length>120)return;
  await run(signal=>port.searchPlayers(query.trim(),signal),value=>setPlayers(readGamePlayers(value,port.ownerId)));
 }
 async function challenge(id:string){
  await run(async signal=>{const receipt=await port.sendChallenge({playerId:id},signal);readOnlineReceipt(receipt,port.ownerId);return port.ultimateLobby(signal);},value=>{setLobby(readUltimateLobby(value,port.ownerId));setPlayers(null);setQuery('');setNotice('Challenge sent.');});
 }
 async function respond(id:string,accept:boolean){
  await run(async signal=>{const receipt=await port.respondChallenge({inviteId:id,accept},signal);readOnlineReceipt(receipt,port.ownerId);return port.ultimateLobby(signal);},value=>{setLobby(readUltimateLobby(value,port.ownerId));setNotice(accept?'Challenge accepted.':'Challenge declined.');});
 }
 async function move(big:number,small:number){
  if(!match)return;
  const prepared=prepareUltimateMove(match,big,small);if(!prepared)return;
  await run(signal=>port.moveUltimate(prepared.request,signal),value=>setMatch(confirmUltimateMove(value,port.ownerId,match,prepared.expected)));
 }
 function closeMatch(){cancel();setMatch(null);void refresh();}
 const legal=match?ultimateLegalBoards(match.state):[],results=match?ultimateResults(match.state.cells):[],myTurn=match?.status==='active'&&match.state.turn===match.myMark;
 return <section className="sl-card sl-stack" aria-label="Online Ultimate Tic-Tac-Toe">
  <h3>Online Ultimate Tic-Tac-Toe</h3>
  {match?<><div className="sl-row"><Button size="sm" variant="ghost" onClick={closeMatch}>← Back to matches</Button><Button size="sm" variant="outline" disabled={busy} onClick={()=>void readMatch(match.id)}>Refresh match</Button></div>
   <p>You're {match.myMark} · vs {match.opponent}</p><p role="status">{match.status==='draw'?'Draw.':match.status!=='active'?(match.status===match.myMark.toLowerCase()+'_won'?'You won!':match.opponent+' won.'):myTurn?'Your move':'Waiting for '+match.opponent+'…'}</p>
   <div className="arcade-refresh arcade-online-ultimate" data-game="ultimatettt" role="group" aria-label="Online Ultimate board" style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:5,maxWidth:560}}>{results.map((result,big)=><div key={big} className="arcade-ultimate-small" role="group" aria-label={'Online board '+(big+1)+(result?', '+result:legal.includes(big)?', available':', unavailable')} style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:1,border:legal.includes(big)&&myTurn?'2px solid #3478c8':'1px solid currentColor',padding:2,borderRadius:4}}>{match.state.cells.slice(big*9,big*9+9).map((mark,small)=><Button key={small} size="sm" variant="outline" disabled={busy||!myTurn||!legal.includes(big)||!!mark} style={{padding:0,minWidth:0,aspectRatio:'1',minHeight:0,fontSize:'clamp(10px,2.4vw,16px)'}} aria-label={'Online board '+(big+1)+', cell '+(small+1)+', '+(mark??'empty')} onClick={()=>void move(big,small)}>{mark?<span key={mark} className="arcade-mark" data-mark={mark}>{mark}</span>:'·'}</Button>)}</div>)}</div>
  </>:<>
   <Button size="sm" variant="outline" disabled={busy} onClick={()=>void refresh()}>Refresh matches</Button>
   {lobby&&<><h4>Challenges</h4>{lobby.invites.length===0&&<p>No pending challenges.</p>}{lobby.invites.map(invite=><div key={invite.id} className="sl-row"><span>{invite.direction==='incoming'?invite.name+' challenged you':'Challenge sent · awaiting response'}</span>{invite.direction==='incoming'&&<><Button size="sm" disabled={busy} onClick={()=>void respond(invite.id,true)}>Accept</Button><Button size="sm" variant="outline" disabled={busy} onClick={()=>void respond(invite.id,false)}>Decline</Button></>}</div>)}
    <h4>Your matches</h4>{!lobby.matches.length&&<p>No matches yet.</p>}{lobby.matches.map(item=><Button variant="outline" key={item.id} disabled={busy} onClick={()=>void readMatch(item.id)}>vs {item.opponent} · {item.status==='active'?(item.state.turn===item.myMark?'Your move':'Their move'):item.status==='draw'?'Draw':'Finished'}</Button>)}
   </>}
   <form className="sl-stack" onSubmit={event=>{event.preventDefault();void search();}}><TextInput label="Find a player by exact name or email" value={query} maxLength={120} disabled={busy} onChange={event=>{setQuery(event.target.value);setPlayers(null);}}/><Button type="submit" disabled={busy||query.trim().length<3}>Find players</Button></form>
   {players?.length===0&&<p>No matching players.</p>}
   {players?.map(player=><div className="sl-row" key={player.id}><span>{player.name}</span><Button size="sm" disabled={busy} onClick={()=>void challenge(player.id)}>Challenge {player.name}</Button></div>)}
  </>}
  {busy&&<p role="status">Loading online game…</p>}{message&&<p role="status">{message}</p>}{notice&&<p role="status">{notice}</p>}
  <p className="sl-help">Online moves are confirmed against the match revision. If another device has changed the match, refresh before playing again. Local two-player games are separate.</p>
 </section>;
}
