import {useState,type ReactNode} from 'react';
import {Segmented} from '../../ui/controls';
import './legacy-chat.css';

export const HELLO_CHAT_URL='https://hello-private-connections.lovable.app/app/chat/';
export const HELLO_EMBED_URL='https://hello-private-connections.lovable.app/chat?embed=true';

/** Separate service: never forward StudyLC credentials or account data. */
export function HelloChatPanel({pending=false,children}:{pending?:boolean;children:ReactNode}){
 const [mode,setMode]=useState<'hello'|'study'>('hello');
 return <div className="sl-stack hello-chat-switcher">
  <div className="hello-chat-toolbar">
   <Segmented label="Chat service" options={[{id:'hello',label:'Hello',disabled:pending},{id:'study',label:'StudyLC Chat'}]} value={mode} onChange={id=>{if(id==='study')setMode('study');else if(id==='hello'&&!pending)setMode('hello');}}/>
   {mode==='hello'&&<a href={HELLO_CHAT_URL} target="_blank" rel="noopener noreferrer" className="hello-chat-external">Open Hello in new tab ↗</a>}
  </div>
  {mode==='hello'?<section className="hello-chat-panel" aria-label="Hello chat">
   <p className="hello-chat-note">Sign in with your Hello account. If login or chat does not load here, open Hello in a new tab.</p>
   <iframe className="hello-chat-frame" title="Hello chat" src={HELLO_EMBED_URL} referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-storage-access-by-user-activation allow-downloads"/>
  </section>:children}
  {mode==='study'&&pending&&<p className="small" role="status">Finish sending or clear your draft before switching to Hello.</p>}
 </div>;
}
