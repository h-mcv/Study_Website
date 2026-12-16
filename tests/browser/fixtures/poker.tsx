import {createRoot} from 'react-dom/client';
import type {SupabaseClient} from '@supabase/supabase-js';
import {Poker} from '../../../preview/src/features/games/Poker';

type Status='SUBSCRIBED'|'CHANNEL_ERROR'|'CLOSED';
type FixtureChannel={on:(_event:string,filter:{filter:string},callback:()=>void)=>FixtureChannel;subscribe:(callback:(status:Status)=>void)=>FixtureChannel;close:()=>void};
const uid=new URLSearchParams(location.search).get('uid')??'a';
const channel=():FixtureChannel=>{
 let roomId='',changed=()=>{},status:((status:Status)=>void)|undefined,online=true;
 const onRevision=(event:Event)=>{if(online&&(event as CustomEvent<string>).detail===roomId)changed();};
 const onConnection=(event:Event)=>{online=(event as CustomEvent<boolean>).detail;status?.(online?'SUBSCRIBED':'CHANNEL_ERROR');};
 const result:FixtureChannel={
  on:(_event,filter,callback)=>{roomId=filter.filter.replace('id=eq.','');changed=callback;return result;},
  subscribe:callback=>{status=callback;window.addEventListener('poker-revision',onRevision);window.addEventListener('poker-connection',onConnection);queueMicrotask(()=>callback('SUBSCRIBED'));return result;},
  close:()=>{window.removeEventListener('poker-revision',onRevision);window.removeEventListener('poker-connection',onConnection);status?.('CLOSED');}
 };
 return result;
};
const fake={
 functions:{invoke:async(_name:string,{body}:{body:Record<string,unknown>})=>{
  const response=await fetch('/api?uid='+encodeURIComponent(uid),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  return {data:await response.json(),error:null};
 }},
 channel,
 removeChannel:(c:FixtureChannel)=>{c.close();return Promise.resolve('ok');}
};
createRoot(document.getElementById('app')!).render(<main className="sl-ui" style={{maxWidth:1000,margin:'0 auto',padding:8}}><Poker client={fake as unknown as SupabaseClient} accountName={uid==='a'?'Taylor Quinn':'Jamie Reed'}/></main>);
