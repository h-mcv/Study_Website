import {useEffect,useRef,useState} from 'react';
import {NativeButton} from '../../ui/native-controls';
import {compareSocialActivity,readChatSeen,updateChatSeen,type AccountActivity,type SocialActivity} from '../../data/account-activity';
import type {VerifiedStudySession} from '../../data/verified-study-read';
import {site} from '../../site';

export type SocialBadgeState={roomIds:string[];chatInvites:number;games:number};
export const emptySocialBadges:SocialBadgeState={roomIds:[],chatInvites:0,games:0};
export function SocialNotifications({owner,session,service,activeRoom,view,blocked,showPermission,desktopEnabled=true,storageKey,onBadges,openChat,openGames}:{owner:string;session:VerifiedStudySession;service:AccountActivity;activeRoom:string|null;view:string;blocked:boolean;showPermission:boolean;desktopEnabled?:boolean;storageKey?:string;onBadges?:(value:SocialBadgeState)=>void;openChat:()=>void;openGames:()=>void}){
 const baseline=useRef<SocialActivity|null>(null),seen=useRef<Record<string,string>>({});
 const loaded=useRef(false);
 const [roomIds,setRoomIds]=useState<string[]>([]);
 const [counts,setCounts]=useState({rooms:0,chatInvites:0,gameInvites:0,turns:0});
 const [permission,setPermission]=useState(()=>typeof Notification==='undefined'?'unsupported':Notification.permission);
 const [status,setStatus]=useState('');
 const current=useRef({activeRoom,view,blocked,desktopEnabled,openChat,openGames});current.current={activeRoom,view,blocked,desktopEnabled,openChat,openGames};
 const notification=useRef<Notification|null>(null);
 function reconcile(next:SocialActivity,openRoom:string|null){
  const account=session.getSnapshot();if(account.status!=='account'||account.accountId!==owner)return;
  if(!loaded.current){
   loaded.current=true;
   // Standalone/non-persistent consumers retain the old first-poll baseline.
   if(!storageKey)seen.current=Object.fromEntries(next.messages.map(row=>[row.roomId,row.id]));
   else try{const raw=window.localStorage.getItem(storageKey);seen.current=raw?readChatSeen(JSON.parse(raw)):{};}catch{/* Storage is optional. */}
  }
  // Merge browser read cursors before writing so two tabs never move a cursor backwards.
  if(storageKey)try{const raw=window.localStorage.getItem(storageKey),stored=raw?readChatSeen(JSON.parse(raw)):{};for(const [id,value] of Object.entries(stored))if(!seen.current[id]||BigInt(value)>BigInt(seen.current[id]!))seen.current[id]=value;}catch{/* In-memory reads remain available. */}
  const value=updateChatSeen(seen.current,next.messages,openRoom);
  seen.current=value.seen;
  if(storageKey&&openRoom)try{window.localStorage.setItem(storageKey,JSON.stringify(value.seen));}catch{/* In-memory reads remain available. */}
  setRoomIds(previous=>previous.length===value.unread.length&&previous.every(id=>value.unread.includes(id))?previous:value.unread);
  setCounts(previous=>({...previous,rooms:value.unread.length}));
 }
 useEffect(()=>{if(baseline.current)reconcile(baseline.current,view==='chat'?activeRoom:null);},[activeRoom,view]);
 useEffect(()=>{onBadges?.({roomIds,chatInvites:counts.chatInvites,games:counts.gameInvites+counts.turns});},[roomIds,counts.chatInvites,counts.gameInvites,counts.turns,onBadges]);
 useEffect(()=>()=>onBadges?.(emptySocialBadges),[onBadges]);
 useEffect(()=>{
  const controller=new AbortController();let pending=false;
  async function poll(){
   if(pending||document.hidden||controller.signal.aborted||current.current.blocked)return;
   pending=true;
   try{
    const next=await service.social(owner,controller.signal);
    const account=session.getSnapshot();
    if(controller.signal.aborted||!next||account.status!=='account'||account.accountId!==owner||current.current.blocked)return;
    const change=compareSocialActivity(baseline.current,next,current.current.view==='chat'?current.current.activeRoom:null);
    baseline.current=next;
    reconcile(next,current.current.view==='chat'?current.current.activeRoom:null);
    setCounts(previous=>({...previous,chatInvites:change.chatInvites,gameInvites:change.gameInvites,turns:change.turns}));
    if(change.newSocial&&current.current.desktopEnabled&&typeof Notification!=='undefined'&&Notification.permission==='granted'&&!document.hidden){
     try{notification.current?.close();const n=new Notification(site.brand,{body:'New chat or multiplayer activity is available.',tag:'study-social'});notification.current=n;
      n.onclick=()=>{const latest=session.getSnapshot();if(latest.status==='account'&&latest.accountId===owner&&!current.current.blocked){window.focus();if(change.newRooms.length||change.chatInvites)current.current.openChat();else current.current.openGames();}n.close();};
     }catch{/* In-app badge remains available. */}
    }
   }finally{pending=false;}
  }
  const timer=window.setInterval(()=>void poll(),15000);
  const wake=()=>{if(!document.hidden){setPermission(typeof Notification==='undefined'?'unsupported':Notification.permission);void poll();}};
  document.addEventListener('visibilitychange',wake);window.addEventListener('focus',wake);
  void poll();
  return()=>{controller.abort();window.clearInterval(timer);document.removeEventListener('visibilitychange',wake);window.removeEventListener('focus',wake);notification.current?.close();};
 },[owner,session,service,storageKey]);
 async function allow(){
  if(blocked||!desktopEnabled||typeof Notification==='undefined')return;
  try{const p=await Notification.requestPermission();const a=session.getSnapshot();if(a.status==='account'&&a.accountId===owner)setPermission(p);}
  catch{setStatus('Browser notification permission could not be opened.');}
 }
 if(blocked)return null;
 const chat=counts.rooms+counts.chatInvites,games=counts.gameInvites+counts.turns;
 return <section className="sl-stack" aria-label="Chat and multiplayer notifications">
  {(chat>0||games>0)&&<div className="study-actions" role="status">{chat>0&&<NativeButton type="button" onClick={openChat}>Chat activity · {counts.rooms} unread rooms · {counts.chatInvites} invitations</NativeButton>}
   {games>0&&<NativeButton type="button" onClick={openGames}>Game activity · {counts.gameInvites} invitations · {counts.turns} your moves</NativeButton>}</div>}
  {showPermission&&<div className="sl-card sl-stack"><h4>Chat and multiplayer alerts</h4><p>Checks membership-filtered activity while the workspace is open. Message text, attachment paths and opponent names are not requested for alerts. Browser notifications are optional. In-app unread badges remain available even when desktop alerts are off.</p>
   <p role="status">{permission==='granted'?'Browser permission granted.':permission==='denied'?'Browser permission blocked.':permission==='unsupported'?'Desktop notifications unavailable.':'Browser permission not granted.'}</p>
   {desktopEnabled&&permission==='default'&&<NativeButton type="button" onClick={()=>void allow()}>Allow chat and game desktop alerts</NativeButton>}{status&&<p role="status">{status}</p>}</div>}
 </section>;
}
