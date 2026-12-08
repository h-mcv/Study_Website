import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Button, Checkbox, Segmented, SelectField, TextInput } from '../../ui/controls';
import { type VerifiedStudySession } from '../../data/verified-study-read';
import { type createStudyCommunity, type CommunityEntry, type CommunityReview } from '../../data/study-community';
import { isRecord } from '../../data/legacy-snapshot';

type Service=ReturnType<typeof createStudyCommunity>;
export function CommunityGuest({originalUrl}:{originalUrl:string}){
 return <section className="study-panel sl-stack" aria-label="Community flashcards"><h2>Community flashcards</h2><p>Sign in to a verified staging account to browse shared decks and make independent private copies. Production accounts are not connected in this preview.</p><a href={originalUrl+'/flashcards'}>Open original flashcards</a></section>;
}
export function Community({service,session,originalUrl}:{service:Service;session:VerifiedStudySession;originalUrl:string}){
 const account=useSyncExternalStore(session.subscribe,session.getSnapshot);
 if(account.status!=='account')return <CommunityGuest originalUrl={originalUrl}/>;
 return <Directory key={account.accountId} service={service} account={account} originalUrl={originalUrl}/>;
}
function Directory({service,account,originalUrl}:{service:Service;account:Extract<ReturnType<VerifiedStudySession['getSnapshot']>,{status:'account'}>;originalUrl:string}){
 const [entries,setEntries]=useState<CommunityEntry[]|null>(null),[sort,setSort]=useState<'recent'|'popular'>('recent'),[query,setQuery]=useState(''),[mine,setMine]=useState(false),[selected,setSelected]=useState<CommunityReview|null>(null),[title,setTitle]=useState(''),[subject,setSubject]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>pending.current?.abort(),[]);
 const snapshot=account.cloud.status==='ready'?account.cloud.snapshot:null;
 const subjects=Array.isArray(snapshot?.subjects)?snapshot.subjects.flatMap(s=>isRecord(s)&&typeof s.id==='string'&&typeof s.name==='string'&&s.active!==false?[{id:s.id,label:s.name}]:[]):[];
 function start(){pending.current?.abort();const next=new AbortController();pending.current=next;setBusy(true);setMessage('');return next;}
 async function list(order=sort){const request=start();setSelected(null);const result=await service.list(order,request.signal);if(request.signal.aborted)return;setBusy(false);if(result.status==='ready')setEntries(result.entries);else setMessage('Community unavailable. Reload to try again.');}
 async function inspect(entry:CommunityEntry){const request=start();const result=await service.inspect(entry,request.signal);if(request.signal.aborted)return;setBusy(false);if(result.status==='ready'){setSelected(result.review);setTitle((entry.title+' (copy)').slice(0,120));setSubject(subjects.find(s=>s.label.toLowerCase()===entry.subject.toLowerCase())?.id??'');}else setMessage('This deck changed or is unavailable. Reload the directory.');}
 async function copy(){if(!selected||busy||!selected.inspection.snapshot||!title.trim())return;const request=start();const result=await service.copy(selected,title,subject);if(request.signal.aborted)return;setBusy(false);if(result.status==='saved'){setSelected(null);setEntries(null);}setMessage(result.status==='saved'?'Private copy saved to your staging account.':result.status==='rejected'?result.message:'Copy not confirmed. Refresh account data before trying again.');}
 const q=query.trim().toLowerCase();
 const filtered=entries?.filter(e=>(!mine||e.mine)&&(!q||[e.title,e.subject,e.author].some(v=>v.toLowerCase().includes(q))));
 return <section className="study-panel sl-stack" aria-label="Community flashcards">
  <h2>Community flashcards</h2><p>Browse shared sets and copy supported cards into your own private library. Copies have new identifiers and never replace an existing deck.</p>
  {message&&<p role="status">{message}</p>}{busy&&<p role="status">Working…</p>}
  {selected?<div className="sl-card sl-stack"><h3>{selected.entry.title}</h3><p>{selected.entry.subject} · {selected.inspection.total} cards · {selected.entry.author}</p>
   <div className="sl-stack">{selected.inspection.preview.map((card,i)=><div className="flashcard-face" key={i}><strong>{card.front}</strong><p>{card.back}</p><small>{card.type}</small></div>)}</div>
   {selected.inspection.total>30&&<p>Showing up to 30 cards.</p>}
   {selected.inspection.reason?<p role="alert">{selected.inspection.reason}</p>:snapshot?<><TextInput label="Private copy title" value={title} maxLength={120} onChange={e=>setTitle(e.target.value)}/><SelectField label="Copy to subject" value={subject} options={[{id:'',label:'No subject'},...subjects]} onChange={setSubject}/><Button disabled={busy||!title.trim()} onClick={()=>void copy()}>Make private copy</Button></>:<p>Saved account data is required before importing.</p>}
   <Button variant="outline" disabled={busy} onClick={()=>setSelected(null)}>Back to Community</Button></div>:<>
   <Segmented label="Community order" value={sort} options={[{id:'recent',label:'Newest'},{id:'popular',label:'Most copied'}]} onChange={v=>{const order=v==='popular'?'popular':'recent';setSort(order);void list(order);}}/>
   <TextInput label="Search loaded decks" type="search" value={query} onChange={e=>setQuery(e.target.value)}/>
   <Checkbox label="Only my published decks" checked={mine} onChange={setMine}/>
   <Button disabled={busy} onClick={()=>void list()}>{entries?'Reload Community':'Browse Community'}</Button>
   {filtered&&<><p>{filtered.length} matching decks in the loaded directory (up to 60).</p><div className="app-tool-grid">{filtered.map(entry=><article className="sl-card sl-stack" key={entry.id}><h3>{entry.title}</h3><p>{entry.subject} · {entry.count} cards · {entry.author}{entry.mine?' · Yours':''}</p><p>{entry.copies} copies</p><Button variant="outline" disabled={busy} onClick={()=>void inspect(entry)}>Preview {entry.title}</Button></article>)}</div></>}
  </>}
  <p className="sl-help">Publishing, reporting and automatic synchronisation remain in the original site.</p><a href={originalUrl+'/flashcards'}>Open original flashcards</a>
 </section>;
}
