import {useEffect,useMemo,useRef,useState} from 'react';
import {Button,SelectField} from '../../ui/controls';
import {createSpotifyPlaybackApi,createSpotifySkipTracker,type SpotifyPlaylist,type SpotifyTrack,type SpotifyPlaybackState} from '../../data/spotify-playback';
import {createSpotifyBrowserPlayer,loadSpotifySdk,type SpotifyBrowserPlayer,type BrowserPlayerEvent} from '../../data/spotify-browser-player';
import type {SpotifyConnection} from '../../data/spotify-connection';
import type {VerifiedStudySession} from '../../data/verified-study-read';
import {site} from '../../site';

const logos=import.meta.glob('../../../../assets/spotify-brand/*.svg',{eager:true,query:'?url',import:'default'}) as Record<string,string>;
const officialLogo=logos['../../../../assets/spotify-brand/spotify-logo.svg'];
const artworkStyle={width:64,height:'auto',maxWidth:'100%',objectFit:'contain' as const};
const failure=(status:string)=>status==='forbidden'?'Spotify does not permit this operation or playlist for this account and app tier.':status==='rate-limited'?'Spotify is rate limiting this app. Try again later.':status==='reauthorize'||status==='conflict'||status==='disconnected'?'Check or reconnect your Spotify account before continuing.':'Spotify could not confirm the requested operation.';
export function SpotifyPlayerPanel({connection,session,owner,transport,disabled=false,logoSrc=officialLogo}:{
 connection:SpotifyConnection;session:VerifiedStudySession;owner:string;transport:typeof fetch;disabled?:boolean;logoSrc?:string
}){
 const player=useRef<SpotifyBrowserPlayer|null>(null),alive=useRef(false),generation=useRef(0),working=useRef(false);
 const excludedRef=useRef(new Set<string>()),tracker=useRef(createSpotifySkipTracker());
 const [logoReady,setLogoReady]=useState(false),[logoError,setLogoError]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[device,setDevice]=useState<string|null>(null);
 const [playlists,setPlaylists]=useState<SpotifyPlaylist[]|null>(null),[chosen,setChosen]=useState<SpotifyPlaylist|null>(null),[tracks,setTracks]=useState<SpotifyTrack[]|null>(null),[playback,setPlayback]=useState<SpotifyPlaybackState|null>(null),[volume,setVolume]=useState(50),[excluded,setExcluded]=useState<string[]>([]);
 const current=()=>{const account=session.getSnapshot();return alive.current&&account.status==='account'&&account.accountId===owner;};
 const api=useMemo(()=>createSpotifyPlaybackApi(connection,transport,()=>{const account=session.getSnapshot();return alive.current&&account.status==='account'&&account.accountId===owner;}),[connection,transport,session,owner]);
 useEffect(()=>{
  alive.current=true;
  return()=>{alive.current=false;generation.current++;player.current?.close();player.current=null;excludedRef.current.clear();};
 },[connection,owner]);
 function event(value:BrowserPlayerEvent){
  if(!current())return;
  if(value.kind==='ready'){setDevice(value.deviceId);setStatus('Browser player ready. Choose a playlist.');}
  else if(value.kind==='offline'){setDevice(null);setPlayback(null);setStatus('The browser player is no longer available.');}
  else if(value.kind==='error'){setStatus(value.message);setDevice(player.current?.device()??null);}
  else{
   setPlayback(value.state);
   if(value.state&&tracker.current.next(value.state.track?.uri??null,excludedRef.current,!value.state.paused))void player.current?.next().then(ok=>{if(!ok&&current())setStatus('An automatic local skip could not be completed.');});
  }
 }
 async function perform(action:()=>Promise<void>){
  if(!logoReady||disabled||working.current||!current())return;
  const version=generation.current;working.current=true;setBusy(true);setStatus('');
  try{await action();}catch{if(current()&&version===generation.current)setStatus('Spotify could not confirm the request.');}
  finally{working.current=false;if(current()&&version===generation.current)setBusy(false);}
 }
 async function start(){
  const version=generation.current;
  const sdk=await loadSpotifySdk();if(!current()||version!==generation.current)return;
  player.current?.close();
  const next=createSpotifyBrowserPlayer(sdk,connection,current,event,site.brand+' study music');player.current=next;
  setDevice(null);setPlayback(null);
  if(await next.start()&&current()&&player.current===next&&!next.device())setStatus('Waiting for Spotify to make this browser available…');
 }
 async function list(){
  const result=await api.playlists();if(!current())return;
  if(result.status==='ready')setPlaylists(result.value);else setStatus(failure(result.status));
 }
 async function play(playlist:SpotifyPlaylist,offset?:string){
  const target=player.current,activeDevice=target?.device();
  if(!target||!activeDevice)return;
  await target.activate();if(!current()||player.current!==target)return;
  const result=await api.play(playlist.id,activeDevice,offset);if(!current()||player.current!==target)return;
  if(result.status!=='ready'){setStatus(failure(result.status));return;}
  if(chosen?.id!==playlist.id){setChosen(playlist);setTracks(null);excludedRef.current=new Set();setExcluded([]);}
  tracker.current.reset();setStatus('Playback requested. Waiting for Spotify’s player state.');
 }
 async function loadTracks(){
  if(!chosen)return;
  const result=await api.tracks(chosen.id);if(!current())return;
  if(result.status==='ready')setTracks(result.value);else setStatus(failure(result.status));
 }
 function toggleExclude(uri:string){
  const next=new Set(excludedRef.current);
  if(next.has(uri))next.delete(uri);else next.add(uri);
  excludedRef.current=next;setExcluded([...next]);
 }
 async function command(action:()=>Promise<boolean>,message:string){if(await action()){if(current())setStatus(message);}else if(current())setStatus('The browser player could not confirm the command.');}
 const autoList=useRef(false);
 useEffect(()=>{
  if(!logoReady||disabled||busy||autoList.current)return;
  autoList.current=true;
  void perform(list);
 },[logoReady,disabled,busy]);
 const unavailable=disabled||busy||!logoReady;
 return <section className="sl-stack" aria-label="Spotify browser playback">
  {logoSrc&&!logoError?<div style={{background:'#fff',padding:12,width:'fit-content',borderRadius:8}}><img src={logoSrc} alt="Spotify" width={104} onLoad={()=>setLogoReady(true)} onError={()=>{setLogoReady(false);setLogoError(true);}}/></div>:<p className="sl-help">The official Spotify branding asset is not packaged. Browser playback remains disabled until it is supplied and reviewed.</p>}
  {logoReady&&<>
   <div className="sl-row"><Button disabled={unavailable||!!device} onClick={()=>void perform(start)}>Enable browser player</Button><Button variant="outline" disabled={unavailable} onClick={()=>void perform(list)}>{playlists?'Refresh playlists':'Load my playlists'}</Button></div>
   {playlists&&<section className="sl-stack" aria-label="Spotify playlists"><h4>Your playlists</h4>{playlists.length===0?<p>No available playlists.</p>:playlists.map(item=><div className="sl-row" key={item.id}>{item.image&&<a href={item.url} target="_blank" rel="noreferrer"><img src={item.image} alt="" style={artworkStyle}/></a>}<a href={item.url} target="_blank" rel="noreferrer">{item.name}</a><Button variant="outline" disabled={unavailable||!device} onClick={()=>void perform(()=>play(item))}>Play playlist</Button></div>)}<p className="sl-help">Up to 200 available playlists. Some playlists are restricted by Spotify.</p></section>}
   {chosen&&<section className="sl-stack" aria-label="Spotify now playing"><h4>Now playing</h4>
    {playback?.track?<div className="sl-row">{playback.track.image&&<a href={playback.track.url} target="_blank" rel="noreferrer"><img src={playback.track.image} alt="" style={artworkStyle}/></a>}<div><a href={playback.track.url} target="_blank" rel="noreferrer">{playback.track.name}{playback.track.explicit?' · Explicit':''}</a><p>{[playback.track.artist,playback.track.album].filter(Boolean).join(' · ')}</p></div></div>:<a href={chosen.url} target="_blank" rel="noreferrer">{chosen.name}</a>}
    <div className="sl-row"><Button variant="outline" disabled={unavailable||!device} onClick={()=>void perform(()=>command(()=>player.current?.previous()??Promise.resolve(false),'Previous track requested.'))}>Previous track</Button><Button disabled={unavailable||!device||!playback} onClick={()=>void perform(()=>command(()=>player.current?.toggle()??Promise.resolve(false),'Playback change requested.'))}>{playback?.paused?'Play':'Pause'}</Button><Button variant="outline" disabled={unavailable||!device} onClick={()=>void perform(()=>command(()=>player.current?.next()??Promise.resolve(false),'Next track requested.'))}>Next track</Button></div>
    <SelectField label="Spotify volume" value={String(volume)} options={[...new Set([...Array.from({length:15},(_,i)=>Math.round(i/14*100)),50])].sort((a,b)=>a-b).map(n=>({id:String(n),label:n+'%'}))} disabled={unavailable||!device} onChange={value=>void perform(async()=>{const next=Number(value);if(await player.current?.volume(next)){if(current())setVolume(next);}else if(current())setStatus('Volume change could not be confirmed.');})}/>
    <Button variant="outline" disabled={unavailable} onClick={()=>void perform(loadTracks)}>{tracks?'Refresh playlist tracks':'Show playlist tracks'}</Button>
    {tracks&&<div className="sl-stack" aria-label="Spotify playlist tracks"><p className="sl-help">Playlist order, not Spotify’s live queue. Local skip preferences do not edit the playlist. Up to 300 available tracks.</p>{tracks.map((track,index)=><div className="sl-row" key={track.uri+':'+index}>{track.image&&<a href={track.url} target="_blank" rel="noreferrer"><img src={track.image} alt="" style={artworkStyle}/></a>}<div><a href={track.url} target="_blank" rel="noreferrer">{track.name}{track.explicit?' · Explicit':''}</a><p>{track.artist}</p></div><Button variant="outline" disabled={unavailable||!device} onClick={()=>void perform(()=>play(chosen,track.uri))}>Play now</Button><Button variant="outline" disabled={unavailable} aria-pressed={excluded.includes(track.uri)} onClick={()=>toggleExclude(track.uri)}>{excluded.includes(track.uri)?'Undo local skip':'Skip locally'}</Button></div>)}</div>}
   </section>}
   <Button variant="outline" disabled={busy||!device} onClick={()=>{player.current?.close();player.current=null;setDevice(null);setPlayback(null);setChosen(null);setTracks(null);excludedRef.current.clear();setExcluded([]);setStatus('Browser player disconnected.');}}>Stop browser player</Button>
  </>}
  {status&&<p role="status">{status}</p>}{busy&&<p role="status">Contacting Spotify…</p>}
 </section>;
}
