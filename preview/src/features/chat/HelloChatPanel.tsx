import {useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {Segmented} from '../../ui/controls';
import {NativeButton} from '../../ui/native-controls';
import {ParityContext} from '../../parity/presentation';
import {attachHello,HELLO_URL,SANDBOX,STUDYLC_ORIGIN,UNKNOWN,type HelloState} from './hello-sdk/bridge.ts';
import './legacy-chat.css';

export const HELLO_CHAT_URL='https://hello-private-connections.lovable.app/app/chat/';
export const HELLO_EMBED_URL=HELLO_URL;

function HelloFrame(){
 const frame=useRef<HTMLIFrameElement>(null);
 const bridge=useRef<ReturnType<typeof attachHello>|null>(null);
 const [state,setState]=useState<HelloState>(UNKNOWN);
 const [connected,setConnected]=useState(false);
 const reportUnread=useContext(ParityContext)?.reportHelloUnread;
 const supported=window.location.origin===STUDYLC_ORIGIN;
 useEffect(()=>{
  if(!supported||!frame.current)return;
  const connection=attachHello(frame.current,next=>{
   setState(next);
   reportUnread?.(next.authStatus==='signed_in'?next.unreadCount:null);
  },{onConnection:setConnected});
  bridge.current=connection;
  return()=>{connection.dispose();bridge.current=null;};
 },[supported,reportUnread]);
 return <section className="hello-chat-panel" aria-label="Hello chat" style={{colorScheme:state.theme??undefined}}>
  <div className="hello-chat-status">
   <p className="hello-chat-note" role="status">{connected&&state.authStatus==='signed_in'?'Signed in to Hello.':connected&&state.authStatus==='signed_out'?'Sign in with your Hello account.':supported?'If Hello does not load, open it in a new tab.':'Hello account status and unread updates are available only on the official StudyLC website.'}</p>
   {supported&&!connected&&<NativeButton unstyled type="button" className="button ghost hello-chat-retry" onClick={()=>bridge.current?.reconnect()}>Retry connection</NativeButton>}
  </div>
  <iframe ref={frame} className="hello-chat-frame" title="Hello chat" src={HELLO_EMBED_URL} referrerPolicy="no-referrer" sandbox={SANDBOX}/>
 </section>;
}

/** Separate service: never forward StudyLC credentials or account data. */
export function HelloChatPanel({pending=false,children}:{pending?:boolean;children:ReactNode}){
 const [mode,setMode]=useState<'hello'|'study'>('hello');
 return <div className="sl-stack hello-chat-switcher" data-chat-mode={mode}>
  <div className="hello-chat-toolbar">
   {mode==='hello'&&<h1 className="hello-chat-title">Chat</h1>}
   <Segmented label="Chat service" options={[{id:'hello',label:'Hello',disabled:pending},{id:'study',label:'StudyLC Chat'}]} value={mode} onChange={id=>{if(id==='study')setMode('study');else if(id==='hello'&&!pending)setMode('hello');}}/>
   {mode==='hello'&&<a href={HELLO_CHAT_URL} target="_blank" rel="noopener noreferrer" className="hello-chat-external">Open Hello in new tab ↗</a>}
  </div>
  {mode==='hello'?<HelloFrame/>:children}
  {mode==='study'&&pending&&<p className="small" role="status">Finish sending or clear your draft before switching to Hello.</p>}
 </div>;
}
