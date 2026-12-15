import {useCallback,useContext,useEffect,useId,useLayoutEffect,useRef,useState,type ChangeEvent,type FormEvent,type KeyboardEvent} from 'react';
import {variant} from '../../site';
import {ParityContext} from '../../parity/presentation';
import {TimetableDialog} from '../planner/TimetableDialog';
import '../planner/legacy-timetable.css';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import {Button,TextInput,TextArea,Segmented} from '../../ui/controls';
import './legacy-chat.css';
import {chatMentionQuery,chatMentionChoices,insertChatMention,chatMessageParts,type ChatMentionQuery,type StudyChat,type ChatRoom,type ChatMessage,type ChatInvite,type ChatPerson,type ChatRoomScore} from '../../data/study-chat';

function Attachment({service,owner,roomId,path}:{service:StudyChat;owner:string;roomId:string;path:string}){
 const [url,setUrl]=useState(''),[status,setStatus]=useState('');
 const request=useRef<AbortController|null>(null),objectUrl=useRef('');
 useEffect(()=>()=>{request.current?.abort();if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);},[]);
 async function load(){
  request.current?.abort();const controller=new AbortController();request.current=controller;setStatus('Loading attachment…');
  const result=await service.attachment(owner,roomId,path,controller.signal);
  if(controller.signal.aborted)return;
  if(result.status!=='ready'){setStatus('Attachment unavailable.');return;}
  if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);
  objectUrl.current=URL.createObjectURL(result.value);setUrl(objectUrl.current);setStatus('');
 }
 return url?<img src={url} alt="Shared chat attachment" style={{maxWidth:'100%',maxHeight:420,objectFit:'contain'}}/>:<><Button variant="outline" disabled={status==='Loading attachment…'} onClick={()=>void load()}>View attachment</Button>{status&&<p role="status">{status}</p>}</>;
}

function StudyChatWorkspace({service,owner,ownName='',unreadRooms=[],onPendingChange,onRoomChange}:{service:StudyChat;owner:string;ownName?:string;unreadRooms?:readonly string[];onPendingChange:(pending:boolean)=>void;onRoomChange?:((roomId:string|null)=>void)|undefined}){
 const parity=!!useContext(ParityContext);const [composer,setComposer]=useState<'room'|'direct'|null>(null);
 const dialogForm=useId();
 const [roomTab,setRoomTab]=useState('chat'),[leaderboard,setLeaderboard]=useState<ChatRoomScore[]|null>(null);
 const [rooms,setRooms]=useState<ChatRoom[]>([]),[invites,setInvites]=useState<ChatInvite[]>([]),[selected,setSelected]=useState<ChatRoom|null>(null);
 useEffect(()=>{onRoomChange?.(roomTab==='chat'?selected?.id??null:null);return()=>onRoomChange?.(null);},[selected?.id,roomTab,onRoomChange]);
 const [messages,setMessages]=useState<ChatMessage[]>([]),[next,setNext]=useState<string|null>(null),[members,setMembers]=useState<ChatPerson[]>([]);
 const [draft,setDraft]=useState(''),[name,setName]=useState(''),[query,setQuery]=useState(''),[people,setPeople]=useState<ChatPerson[]>([]),[queried,setQueried]=useState(false);
 const [mention,setMention]=useState<ChatMentionQuery|null>(null),messageInput=useRef<HTMLInputElement>(null),messageArea=useRef<HTMLTextAreaElement>(null);
 const thread=useRef<HTMLDivElement>(null),keepBottom=useRef(true);
 useLayoutEffect(()=>{const node=thread.current;if(node&&keepBottom.current)node.scrollTop=node.scrollHeight;},[messages,selected?.id,roomTab]);
 const mentionChoices=chatMentionChoices(mention,members,owner);
 function chooseMention(person:ChatPerson){if(!mention)return;const next=insertChatMention(draft,mention,person.name);if(!next)return;setDraft(next.body);setMention(null);window.requestAnimationFrame(()=>{const input=messageInput.current??messageArea.current;input?.focus();input?.setSelectionRange(next.cursor,next.cursor);});}
 const [file,setFile]=useState<File|null>(null),fileInput=useRef<HTMLInputElement|null>(null);
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[uncertain,setUncertain]=useState(false);
 const lifetime=useRef<AbortController|null>(null),lock=useRef(false);
 useEffect(()=>{onPendingChange(busy||Boolean(draft.trim()||name.trim()||file));return()=>onPendingChange(false);},[busy,draft,name,file,onPendingChange]);
 useEffect(()=>{
  const controller=new AbortController();lifetime.current=controller;
  void refreshLobby(controller.signal);
  return()=>controller.abort();
  // The account workspace is keyed by owner and service.
 },[owner,service]);
 useEffect(()=>{
  if(!selected||parity&&roomTab!=='chat')return;
  const controller=new AbortController();
  const refresh=async()=>{
   if(lock.current||document.hidden||controller.signal.aborted)return;
   lock.current=true;
   try{
    const result=await service.messages(owner,selected.id,null,controller.signal);
    if(controller.signal.aborted)return;
    if(result.status!=='ready'){setMessages([]);setMembers([]);setNext(null);return;}
    const latest=result.value.messages;
    setMessages(old=>{
     if(!latest.length)return [];
     const first=BigInt(latest[0]!.id);
     return [...old.filter(row=>BigInt(row.id)<first),...latest].slice(-1000);
    });
    if(!latest.length)setNext(null);
   }finally{lock.current=false;}
  };
  const timer=window.setInterval(()=>void refresh(),8000);
  return()=>{window.clearInterval(timer);controller.abort();};
 },[owner,service,selected,parity,roomTab]);
 async function refreshLobby(signal:AbortSignal){
  const [r,i]=await Promise.all([service.listRooms(owner,signal),service.listInvites(owner,signal)]);
  if(signal.aborted)return;
  if(r.status==='ready')setRooms(r.value);else{setRooms([]);setNotice('Chat rooms could not be verified.');}
  if(i.status==='ready')setInvites(i.value);else setInvites([]);
 }
 async function run(action:(signal:AbortSignal)=>Promise<void>){
  const signal=lifetime.current?.signal;if(!signal||signal.aborted||lock.current)return;
  lock.current=true;setBusy(true);setNotice('');
  try{await action(signal);}catch{if(!signal.aborted)setNotice('Chat could not be refreshed.');}
  finally{lock.current=false;if(!signal.aborted)setBusy(false);}
 }
 function clearFile(){setFile(null);if(fileInput.current)fileInput.current.value='';}
 function clearRoom(){
  keepBottom.current=true;clearFile();setComposer(null);setRoomTab('chat');setLeaderboard(null);
  setMention(null);setSelected(null);setMessages([]);setNext(null);setMembers([]);changeQuery('');setDraft('');setUncertain(false);
 }
 async function loadRoom(room:ChatRoom,signal:AbortSignal,before:string|null=null){
  const result=await service.messages(owner,room.id,before,signal);
  if(signal.aborted)return;
  if(result.status!=='ready'){setNotice('Messages could not be verified.');return;}
  const node=thread.current, earlierHeight=before&&node?node.scrollHeight:0, earlierTop=node?.scrollTop??0;
  if(before)keepBottom.current=false;
  setMessages(old=>before?[...result.value.messages,...old.filter(row=>!result.value.messages.some(item=>item.id===row.id))]:result.value.messages);
  setNext(result.value.next);
  if(before&&node)window.requestAnimationFrame(()=>{if(thread.current===node)node.scrollTop=earlierTop+node.scrollHeight-earlierHeight;});
 }
 function openRoom(room:ChatRoom){
  if((draft.trim()||file)&&!window.confirm('Discard the unsent message?'))return;
  clearRoom();setSelected(room);
  void run(async signal=>{await loadRoom(room,signal);if(room.kind==='group'||room.kind==='school'){const result=await service.members(owner,room.id,signal);if(!signal.aborted&&result.status==='ready')setMembers(result.value);}});
 }
 function failure(status:string,action:string){setNotice(status==='unconfirmed'?action+' was not confirmed. Refresh and check before retrying.':action+' is unavailable.');}
 function send(){
  if(!selected||(!draft.trim()&&!file)||uncertain)return;
  void run(async signal=>{
   const result=file?await service.sendAttachment(owner,selected.id,file,draft,signal):await service.send(owner,selected.id,draft,signal);if(signal.aborted)return;
   if(result.status==='ready'){keepBottom.current=true;setDraft('');setMention(null);clearFile();setMessages(old=>[...old.filter(row=>row.id!==result.value.id),result.value]);setNotice('Message sent.');}
   else{failure(result.status,'Sending');if(result.status==='unconfirmed')setUncertain(true);}
  });
 }
 function openRoomTab(value:string){
  if(!selected||busy||lock.current)return;
  setRoomTab(value);
  if(value==='leaderboard'&&(selected.kind==='group'||selected.kind==='school')){
   setLeaderboard(null);
   void run(async signal=>{const result=await service.leaderboard(owner,selected,signal);if(signal.aborted)return;if(result.status==='ready')setLeaderboard(result.value);else{setLeaderboard([]);setNotice('Room leaderboard could not be verified.');}});
  }
  if(value==='settings'&&(selected.kind==='group'||selected.kind==='school')){
   void run(async signal=>{const result=await service.members(owner,selected.id,signal);if(signal.aborted)return;if(result.status==='ready')setMembers(result.value);else setNotice('Room members could not be verified.');});
  }
 }
 function closeComposer(){if(busy)return;setComposer(null);setName('');setQuery('');setPeople([]);setQueried(false);}
 function createRoom(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  void run(async signal=>{
   const result=await service.createRoom(owner,name,signal);
   if(signal.aborted)return;
   if(result.status==='ready'){setName('');setComposer(null);await refreshLobby(signal);}
   else failure(result.status,'Room creation');
  });
 }
 function findPerson(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(query.trim().length<3)return;
  void run(async signal=>{
   const result=await service.search(owner,query,signal);
   if(signal.aborted)return;
   setQueried(true);setPeople(result.status==='ready'?result.value:[]);
   if(result.status!=='ready')setNotice('Private account search is unavailable.');
  });
 }
 function changeQuery(value:string){setQuery(value);setPeople([]);setQueried(false);}
 function startConversation(person:ChatPerson){
  void run(async signal=>{
   if(selected){
    const result=await service.invite(owner,selected,person,signal);
    if(signal.aborted)return;
    if(result.status==='ready'){changeQuery('');setComposer(null);setNotice('Invitation sent.');}
    else failure(result.status,'Invitation');
   }else{
    const result=await service.startDirect(owner,person,signal);
    if(signal.aborted)return;
    if(result.status==='ready'){clearRoom();setSelected(result.value);await loadRoom(result.value,signal);await refreshLobby(signal);}
    else failure(result.status,'Direct message');
   }
  });
 }
 const roomForm=<form className="sl-stack" onSubmit={createRoom}><TextInput label="New room name" value={name} onChange={event=>setName(event.target.value)} maxLength={60} disabled={busy}/>
  <div className="study-actions"><Button type="submit" disabled={busy||!name.trim()}>Create room</Button>{name&&<Button variant="outline" disabled={busy} onClick={()=>setName('')}>Clear name</Button>}</div>
 </form>;
 const personForm=<div className="sl-stack"><h3>{selected?'Invite someone':'Start a direct message'}</h3>
  <form className="sl-stack" onSubmit={findPerson}><TextInput label="Exact name or email" value={query} maxLength={254} onChange={event=>changeQuery(event.target.value)} disabled={busy}/>
   <Button type="submit" disabled={busy||query.trim().length<3}>Find account</Button>
  </form>
  {people.map(person=><div key={person.id} className="study-actions"><span>{person.name}</span><Button variant="outline" disabled={busy} onClick={()=>startConversation(person)}>{selected?'Invite':'Open conversation'}</Button></div>)}
 </div>;
 function pickImage(event:ChangeEvent<HTMLInputElement>){
  const chosen=event.currentTarget.files?.[0];
  if(chosen&&chosen.size<=8388608&&['image/png','image/jpeg','image/gif','image/webp'].includes(chosen.type)){setFile(chosen);setNotice('');}
  else{clearFile();if(chosen)setNotice('Choose a supported image no larger than 8 MB.');}
 }
 function composeKey(event:KeyboardEvent<HTMLInputElement|HTMLTextAreaElement>){
  if(event.key==='Escape')setMention(null);
  if(event.key==='Enter'&&mentionChoices.length&&!event.nativeEvent.isComposing){
   event.preventDefault();chooseMention(mentionChoices[0]!);
  }
 }
 const mentionDropdown=mentionChoices.length>0&&<div className="chat-mention-dropdown" role="group" aria-label="Mention a room member">{mentionChoices.map(person=>
  <NativeButton key={person.id} type="button" className="chat-mention-option" onMouseDown={event=>event.preventDefault()} onClick={()=>chooseMention(person)}>👤 {person.name}</NativeButton>)}</div>;
 const fileProps={type:'file',accept:'image/png,image/jpeg,image/gif,image/webp',disabled:busy||uncertain,onChange:pickImage};
 const submitBlocked=busy||(!draft.trim()&&!file)||uncertain;
 const directRooms=rooms.filter(room=>room.kind==='direct'),groupRooms=rooms.filter(room=>room.kind!=='direct');
 const roomRow=(room:ChatRoom)=><NativeButton type="button" className="topic-row" key={room.id} aria-label={'Open '+room.name} disabled={busy} onClick={()=>openRoom(room)}><span><span aria-hidden="true">{room.kind==='direct'?'👤':room.kind==='global'?'🌐':room.kind==='school'?'🎓':'💬'} </span><strong>{room.name}</strong>{room.kind==='global'&&<span className="pill neutral">Everyone</span>}{unreadRooms.includes(room.id)&&<span className="pill bad">New</span>}</span><span className="small">{room.kind==='direct'?'Direct message':room.kind==='global'?'Built in':room.kind==='school'?'School room':'Group room'}</span></NativeButton>;

 return <section data-chat-workspace="" className={parity?'parity-landing parity-chat sl-stack':'study-panel sl-stack'} aria-label="Chat rooms">
  {parity?<div className="page-header"><p className="muted">Message a friend directly, or chat with everyone in a room.</p>{!selected&&<NativeButton type="button" className="button primary" disabled={busy} onClick={()=>setComposer('room')}>+ New room</NativeButton>}</div>:<h2>Chat rooms</h2>}{!parity&&<p className="sl-help">Keep messages respectful. Do not share private contact details or account information.</p>}
  {notice&&<p role="status">{notice}</p>}
  {selected?<><div className="study-actions"><Button variant="outline" disabled={busy} onClick={()=>{if((!draft.trim()&&!file)||window.confirm('Discard the unsent message?'))clearRoom();}}>{parity?"← All chats":"All chats"}</Button>{(!parity||uncertain)&&<Button variant="outline" disabled={busy} onClick={()=>void run(signal=>loadRoom(selected,signal))}>Refresh messages</Button>}</div>
   <div className={parity?'card section parity-chat-detail sl-stack':'sl-stack'}>{parity?<h2>{selected.kind==='direct'?'👤 ':selected.kind==='global'?'🌐 ':selected.kind==='school'?'🎓 ':'💬 '}{selected.name}</h2>:<h3>{selected.name}</h3>}
   {parity&&selected.kind!=='direct'&&<Segmented label="Room section" options={[{id:"chat",label:"💬 Chat"},...(selected.kind==='global'?[]:[{id:"leaderboard",label:"🏆 Leaderboard"}]),{id:"settings",label:"⚙ Settings"}].map(option=>({...option,disabled:busy}))} value={roomTab} onChange={openRoomTab}/>}
   <div hidden={parity&&roomTab!=='chat'} className="sl-stack">
   <div ref={thread} className={parity?"chat-thread":"sl-stack"} aria-label="Messages" onScroll={event=>{
    const node=event.currentTarget;keepBottom.current=node.scrollHeight-node.scrollTop-node.clientHeight<30;
   }}>
    {next&&<NativeButton type="button" className="button ghost" disabled={busy} onClick={()=>void run(signal=>loadRoom(selected,signal,next))}>Load older messages</NativeButton>}
    {!messages.length?<p className="empty">{busy?'Loading messages…':'No messages yet — say hello.'}</p>:messages.map(row=>{
     const parts=chatMessageParts(row.body,ownName);
     return <article className={parity?'chat-message'+(row.mine?' mine':'')+(parts.some(part=>part.mention&&part.mine)?' mentions-me':''):'flashcard-face sl-stack'} key={row.id}>
      <div className="chat-message-meta">{row.author} · {new Date(row.sentAt).toLocaleString('en-IE',{hour:'numeric',minute:'2-digit',day:'numeric',month:'short'})}</div>
      {row.imagePath&&<Attachment service={service} owner={owner} roomId={selected.id} path={row.imagePath}/>}
      {row.body&&<div className="chat-message-body">{parts.map((part,index)=>part.mention?<span key={index} className={'chat-mention'+(part.mine?' chat-mention-me':'')}>{part.text}</span>:<span key={index}>{part.text}</span>)}</div>}
     </article>;
    })}
   </div>
   {parity?<form className="chat-composer-wrap" onSubmit={event=>{event.preventDefault();send();}}>
    {mentionDropdown}
    <NativeInput ref={fileInput} {...fileProps} hidden aria-label="Attach a picture (up to 8 MB)"/>
    {file&&<div className="chat-selected-file"><span>{file.name} · {(file.size/1024/1024).toFixed(2)} MB</span><NativeButton type="button" className="button ghost" disabled={busy} onClick={clearFile}>Remove attachment</NativeButton></div>}
    <div className="chat-composer">
     <NativeButton type="button" className="button icon" aria-label="Attach an image" disabled={busy||uncertain} onClick={()=>fileInput.current?.click()}>📎</NativeButton>
     <NativeInput ref={messageInput} aria-label="Message" placeholder="Message… (@ to mention someone)" maxLength={4000} value={draft} disabled={busy}
      onChange={event=>{setDraft(event.currentTarget.value);setMention(chatMentionQuery(event.currentTarget.value,event.currentTarget.selectionStart??0));}}
      onSelect={event=>setMention(chatMentionQuery(event.currentTarget.value,event.currentTarget.selectionStart??0))} onKeyDown={composeKey}/>
     <NativeButton type="submit" className="button primary" disabled={submitBlocked}>Send</NativeButton>
    </div>
   </form>:<form className="sl-stack" onSubmit={event=>{event.preventDefault();send();}}>
    <div className="parity-mention-composer"><TextArea inputRef={messageArea} label="Message" value={draft} maxLength={4000} showCount disabled={busy}
     onChange={event=>{setDraft(event.target.value);setMention(chatMentionQuery(event.target.value,event.target.selectionStart));}}
     onSelect={event=>setMention(chatMentionQuery(event.currentTarget.value,event.currentTarget.selectionStart))} onKeyDown={composeKey}/>{mentionDropdown}</div>
    <label className="sl-stack">Attach a picture (up to 8 MB)<NativeInput ref={fileInput} {...fileProps}/></label>
    {file&&<p>{file.name} · {(file.size/1024/1024).toFixed(2)} MB</p>}
    <div className="study-actions"><Button type="submit" disabled={submitBlocked}>Send message</Button><Button variant="outline" disabled={busy||(!draft.trim()&&!file)} onClick={()=>{setDraft('');setMention(null);clearFile();setUncertain(false);}}>Discard message</Button></div>
   </form>}
   {uncertain&&<p role="alert">Delivery was not confirmed. Refresh to check whether the message arrived. The draft is retained. An uploaded attachment may exist even if its message was not confirmed; nothing is retried automatically.</p>}
   </div>
   {parity&&roomTab==='leaderboard'&&<section aria-label="Room leaderboard"><h3>Leaderboard</h3><p className="small">Ranked by memory points, earned by studying flashcards. Visible to members of this room.</p>{leaderboard===null?<p role="status">Loading stats…</p>:leaderboard.length?<div className="list">{leaderboard.map((row,index)=><div className="parity-room-score" key={row.id}><strong>#{index+1} {row.name}</strong><span className="small">🔥 {row.streak}d streak · {row.points} pts · {row.reviewed} cards reviewed</span></div>)}</div>:<p>No verified member stats available.</p>}<Button variant="outline" disabled={busy} onClick={()=>openRoomTab('leaderboard')}>Refresh leaderboard</Button></section>}
   {parity&&roomTab==='settings'&&<section className="sl-stack" aria-label="Room settings"><h3>Members</h3>{selected.kind==='global'?<p className="small">Everyone at StudyLC or StudyJC can use this room.</p>:members.length?<div className="list">{members.map(member=><div className="parity-room-score" key={member.id}>{member.name}</div>)}</div>:<p>No verified member list available.</p>}{selected.kind==='group'&&<Button variant="outline" disabled={busy} onClick={()=>setComposer('direct')}>+ Invite someone</Button>}</section>}
   {!parity&&members.length>0&&<details><summary>Members</summary><ul>{members.map(member=><li key={member.id}>{member.name}</li>)}</ul></details>}
   {selected.canLeave&&(!parity||roomTab==='settings')&&<Button variant="outline" disabled={busy||Boolean(draft.trim()||file)} onClick={()=>{if(window.confirm('Leave this chat room?'))void run(async signal=>{const result=await service.leave(owner,selected,signal);if(signal.aborted)return;if(result.status==='ready'){clearRoom();await refreshLobby(signal);}else failure(result.status,'Leaving the room');});}}>Leave room</Button>}
  </div></>:<>
   {(!parity||notice)&&<Button variant="outline" disabled={busy} onClick={()=>void run(refreshLobby)}>{parity?"Retry":"Refresh chats"}</Button>}
   {invites.length>0&&<div className={parity?"card section sl-stack":"sl-stack"}><h3>{parity?"Invites waiting for you":"Invitations"}</h3>{invites.map(invite=><article key={invite.id}><p>{invite.from} invited you to {invite.room}.</p><div className="study-actions">{[true,false].map(accept=><Button key={String(accept)} disabled={busy} variant={accept?'primary':'outline'} onClick={()=>void run(async signal=>{const result=await service.respond(owner,invite,accept,signal);if(signal.aborted)return;if(result.status==='ready')await refreshLobby(signal);else failure(result.status,'Invitation response');})}>{accept?'Accept':'Decline'}</Button>)}</div></article>)}</div>}
   {parity?<div className="sl-stack parity-chat-lobby" key="chat-lobby">
    <section className="card section parity-chat-group" aria-label="Direct Messages"><div className="section-title"><h2>Direct Messages</h2><NativeButton id="chat-new-direct-message" type="button" className="button ghost" disabled={busy} onClick={()=>setComposer('direct')}>+ New message</NativeButton></div>{directRooms.length?<div className="list">{directRooms.map(roomRow)}</div>:<p className="empty">No direct messages yet.</p>}</section>
    <section className="card section parity-chat-group" aria-label="Rooms"><div className="section-title"><h2>Rooms</h2></div>{groupRooms.length?<div className="list">{groupRooms.map(roomRow)}</div>:<p className="empty">No rooms yet.</p>}</section>
   </div>:['global','school','group','direct'].map(kind=>{const list=rooms.filter(room=>room.kind===kind);return list.length>0?<div key={kind} className="sl-stack"><h3>{kind==='direct'?'Direct messages':kind==='group'?'Your rooms':kind==='school'?'School rooms':'Everyone'}</h3>{list.map(room=><Button key={room.id} variant="outline" disabled={busy} onClick={()=>openRoom(room)}>{room.name}</Button>)}</div>:null;})}
   {!parity&&roomForm}
  </>}
  {(!selected||selected.kind==='group')&&!parity&&personForm}
  {parity&&composer&&<TimetableDialog key={'chat-compose-'+composer} label={composer==='room'?'New chat room':selected?'Invite someone to “'+selected.name+'”':'New message'}
   close={closeComposer} actions={<>
    <NativeButton type="button" className="button ghost" disabled={busy} onClick={closeComposer}>{composer==='room'?'Cancel':'Close'}</NativeButton>
    {composer==='room'&&<NativeButton type="submit" form={dialogForm} className="button primary" disabled={busy||!name.trim()}>{busy?'Creating…':'Create'}</NativeButton>}
   </>}>
   {composer==='room'?<form id={dialogForm} onSubmit={createRoom}><label className="tt-field">Room name
    <NativeInput value={name} placeholder="e.g. Maths study group" maxLength={60} disabled={busy} onChange={event=>setName(event.currentTarget.value)}/></label>
   </form>:<>
    <form className="chat-search-form" onSubmit={findPerson}><label className="tt-field">Full name or email<NativeInput value={query} maxLength={254}
      placeholder="e.g. Bob Smith or bob@example.com" disabled={busy} onChange={event=>changeQuery(event.currentTarget.value)}/></label>
     <NativeButton type="submit" className="button primary" disabled={busy||query.trim().length<3}>Find account</NativeButton>
    </form>
    {busy?<p className="empty" role="status">Searching…</p>:people.length?<div className="chat-search-results">
     {people.map(person=><div className="topic-row" key={person.id}><strong>{person.name}</strong><NativeButton type="button" className="button primary" onClick={()=>startConversation(person)}>{selected?'Invite':'Message'}</NativeButton></div>)}
    </div>:queried?<p className="empty">No matches.</p>:<p className="small">Enter a full name or email to find an account.</p>}
   </>}
   {notice&&<p role="status">{notice}</p>}
  </TimetableDialog>}
 </section>;
}


const HELLO_CHAT_URL='https://hello-private-connections.lovable.app/app/chat/';
const HELLO_EMBED_URL='https://hello-private-connections.lovable.app/app/chat?embed=true';

/** Hello is a separate service: never forward StudyLC credentials or account data. */
function HelloChatSwitcher(props:Parameters<typeof StudyChatWorkspace>[0]){
 const [mode,setMode]=useState<'hello'|'study'>('hello');
 const [pending,setPending]=useState(false);
 const onPendingChange=useCallback((value:boolean)=>{setPending(value);props.onPendingChange(value);},[props.onPendingChange]);
 return <div className="sl-stack hello-chat-switcher">
  <div className="hello-chat-toolbar">
   <Segmented label="Chat service" options={[{id:'hello',label:'Hello',disabled:pending},{id:'study',label:'StudyLC Chat'}]} value={mode} onChange={id=>{if(id==='study')setMode('study');else if(id==='hello'&&!pending)setMode('hello');}}/>
   {mode==='hello'&&<a href={HELLO_CHAT_URL} target="_blank" rel="noopener noreferrer" className="hello-chat-external">Open Hello in new tab ↗</a>}
  </div>
  {mode==='hello'?<section className="hello-chat-panel" aria-label="Hello chat">
   <p className="hello-chat-note">Sign in with your Hello account. If login or chat does not load here, open Hello in a new tab.</p>
   <iframe className="hello-chat-frame" title="Hello chat" src={HELLO_EMBED_URL} referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-storage-access-by-user-activation allow-downloads"/>
  </section>:<StudyChatWorkspace {...props} onPendingChange={onPendingChange}/>}
  {mode==='study'&&pending&&<p className="small" role="status">Finish sending or clear your draft before switching to Hello.</p>}
 </div>;
}

export function ChatWorkspace(props:Parameters<typeof StudyChatWorkspace>[0]){
 return variant==='lc'?<HelloChatSwitcher {...props}/>:<StudyChatWorkspace {...props}/>;
}
