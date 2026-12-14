import {browserLegacyPreviewLink} from '../../ui/legacy-preview-link';
import { useContext,useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Button, Checkbox, Segmented, SelectField, TextInput } from '../../ui/controls';
import { type VerifiedStudySession } from '../../data/verified-study-read';
import { type createStudyCommunity, type CommunityEntry, type CommunityReview, type CommunityPublishReview } from '../../data/study-community';
import {NativeButton,NativeInput,NativeSelect} from '../../ui/native-controls';
import {ParityContext} from '../../parity/presentation';
import {FlashcardDialog} from './DesktopFlashcards';
import { isRecord } from '../../data/legacy-snapshot';

type Service=ReturnType<typeof createStudyCommunity>;
export function CommunityGuest({originalUrl}:{originalUrl:string}){
 const fallback=browserLegacyPreviewLink(originalUrl+'/flashcards');
 return <section className="study-panel sl-stack" aria-label="Community flashcards"><h2>Community flashcards</h2><p>{fallback?'Sign in to a verified staging account to browse shared decks and make independent private copies. Production accounts are not connected in this preview.':'Sign in to your study account to browse shared decks and make independent private copies.'}</p>{fallback&&<a href={fallback}>Open original flashcards</a>}</section>;
}
export function Community({service,session,originalUrl,onPendingChange,initialPublishId,onOpenImported}:{service:Service;session:VerifiedStudySession;originalUrl:string;onPendingChange?:((pending:boolean)=>void)|undefined;initialPublishId?:string|undefined;onOpenImported?:((id:string,subjectId:string)=>void)|undefined}){
 const account=useSyncExternalStore(session.subscribe,session.getSnapshot);
 if(account.status!=='account')return <CommunityGuest originalUrl={originalUrl}/>;
 return <Directory key={account.accountId} service={service} account={account} originalUrl={originalUrl} onPendingChange={onPendingChange} initialPublishId={initialPublishId} onOpenImported={onOpenImported}/>;
}
function Directory({service,account,originalUrl,onPendingChange,initialPublishId,onOpenImported}:{service:Service;account:Extract<ReturnType<VerifiedStudySession['getSnapshot']>,{status:'account'}>;originalUrl:string;onPendingChange?:((pending:boolean)=>void)|undefined;initialPublishId?:string|undefined;onOpenImported?:((id:string,subjectId:string)=>void)|undefined}){
 const legacy=!!useContext(ParityContext)&&!initialPublishId;
 const [entries,setEntries]=useState<CommunityEntry[]|null>(null),[sort,setSort]=useState<'recent'|'popular'>('recent'),[query,setQuery]=useState(''),[mine,setMine]=useState(false),[selected,setSelected]=useState<CommunityReview|null>(null),[title,setTitle]=useState(''),[subject,setSubject]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [publishing,setPublishing]=useState(!!initialPublishId),[publishId,setPublishId]=useState(initialPublishId??''),[author,setAuthor]=useState('Student'),[publication,setPublication]=useState<CommunityPublishReview|null>(null),[consent,setConsent]=useState(false);
 const pending=useRef<AbortController|null>(null);
 const [loadingEntry,setLoadingEntry]=useState<CommunityEntry|null>(null),[listRequest,setListRequest]=useState(0);
 const [loadedQuery,setLoadedQuery]=useState(''),[loadedMine,setLoadedMine]=useState(false);
 useEffect(()=>{onPendingChange?.(busy);return()=>onPendingChange?.(false);},[busy,onPendingChange]);
 useEffect(()=>()=>pending.current?.abort(),[]);
 const snapshot=account.cloud.status==='ready'?account.cloud.snapshot:null;
 const subjects=Array.isArray(snapshot?.subjects)?snapshot.subjects.flatMap(s=>isRecord(s)&&typeof s.id==='string'&&typeof s.name==='string'&&s.active!==false?[{id:s.id,label:s.name}]:[]):[];
 useEffect(()=>{
  if(!legacy)return;
  const controller=new AbortController();
  const timer=window.setTimeout(async()=>{
   if(controller.signal.aborted)return;
   setMessage('');
   const result=await service.list(sort,controller.signal,query,false);
   if(controller.signal.aborted)return;
   if(result.status==='ready')setEntries(result.entries);
   else{setEntries([]);setMessage('Community unavailable. Reload to try again.');}
  },query?250:0);
  return()=>{window.clearTimeout(timer);controller.abort();};
 },[legacy,service,sort,query,listRequest,account.accountId]);
 function start(){pending.current?.abort();const next=new AbortController();pending.current=next;setBusy(true);setMessage('');return next;}
 async function list(order=sort){const request=start();setSelected(null);const result=await service.list(order,request.signal,query,mine);if(request.signal.aborted)return;setBusy(false);if(result.status==='ready'){setEntries(result.entries);setLoadedQuery(query);setLoadedMine(mine);}else setMessage('Community unavailable. Reload to try again.');}
 async function inspect(entry:CommunityEntry){
  const request=start();setLoadingEntry(entry);
  const result=await service.inspect(entry,request.signal);
  if(request.signal.aborted)return;
  setBusy(false);
  if(result.status!=='ready'){setLoadingEntry(null);setMessage('This deck changed or is unavailable. Reload the directory.');return;}
  const destination=subjects.find(s=>s.label.toLowerCase()===entry.subject.toLowerCase())?.id??(legacy?subjects[0]?.id??'':'');
  let candidate=legacy?entry.title:(entry.title+' (copy)').slice(0,120);
  if(legacy&&!entry.mine&&Array.isArray(snapshot?.flashcardDecks)){
   const existing=new Set(snapshot.flashcardDecks.flatMap(deck=>isRecord(deck)&&deck.subjectId===destination&&typeof deck.topic==='string'?[deck.topic.trim().toLowerCase()]:[]));
   if(existing.has(candidate.trim().toLowerCase())){
    const base=entry.title.slice(0,65)+' (from '+entry.author.slice(0,35)+')';
    candidate=base;
    for(let i=2;existing.has(candidate.toLowerCase());i++)candidate=base+' '+i;
   }
  }
  setSelected(result.review);setTitle(candidate);setSubject(destination);
 }
 async function copy(){if(!selected||busy||!selected.inspection.snapshot||!title.trim())return;const request=start();const result=await service.copy(selected,title,subject);if(request.signal.aborted)return;setBusy(false);if(result.status==='saved'){setSelected(null);setLoadingEntry(null);setEntries(null);setListRequest(value=>value+1);
  const added=Array.isArray(result.snapshot.flashcardDecks)?result.snapshot.flashcardDecks.at(-1):null;
  if(isRecord(added)&&typeof added.id==='string')onOpenImported?.(added.id,subject);
 }setMessage(result.status==='saved'?'Private copy saved to your study account.':result.status==='rejected'?result.message:'Copy not confirmed. Refresh account data before trying again.');}
 const candidates=service.publishable();
 async function preparePublication(){if(busy||!publishId||!author.trim())return;const request=start();setConsent(false);const result=await service.preparePublish(publishId,author,request.signal);if(request.signal.aborted)return;setBusy(false);if(result.status==='ready')setPublication(result.review);else setMessage('This deck cannot be prepared safely. Refresh account data and try again.');}
 async function publish(){if(!publication||!consent||busy)return;const request=start();const result=await service.publish(publication);if(request.signal.aborted)return;setBusy(false);setPublication(null);setPublishing(false);setEntries(null);setConsent(false);setMessage(result.status==='published'?'Public copy published.':result.message??'Publication not confirmed. Review the saved visibility and Community directory before trying again.');}
 async function restore(){if(!selected?.ownDiff?.canRestore||busy||!window.confirm('Add missing cards to the original deck? Existing cards and review history will be retained. This does not publish changes.'))return;const request=start();const result=await service.restore(selected);if(request.signal.aborted)return;setBusy(false);if(result.status==='saved'){setSelected(null);setLoadingEntry(null);setEntries(null);setListRequest(value=>value+1);}setMessage(result.status==='saved'?'Missing cards restored to your account.':result.status==='rejected'?result.message:'Restoration not confirmed. Reload Community and review your library.');}
 async function report(){if(!selected||selected.entry.mine||busy||!window.confirm('Report this shared deck for moderation review?'))return;const request=start();const result=await service.report(selected);if(request.signal.aborted)return;setBusy(false);setMessage(result.status==='submitted'?'Report submitted for moderation.':result.status==='already-submitted'?'A report has already been attempted in this session.':'Report not confirmed. The reporting service may be unavailable.');}
 async function unpublish(){if(!selected||!selected.entry.mine||busy||!window.confirm('Make this deck private and remove its public Community copy? Copies already made by other users remain independent.'))return;const request=start();const result=await service.unpublish(selected);if(request.signal.aborted)return;setBusy(false);setSelected(null);setLoadingEntry(null);setEntries(null);setListRequest(value=>value+1);setMessage(result.status==='unpublished'?'Deck made private and public copy removed.':result.message??'Removal not confirmed. Reload Community and review the deck.');}
 if(legacy){
  const visible=entries?.filter(entry=>mine||!entry.mine);
  const shown=selected?.entry??loadingEntry;
  const close=()=>{if(busy&&selected)return;if(busy){pending.current?.abort();setBusy(false);}setSelected(null);setLoadingEntry(null);};
  return <section aria-label="Community flashcards" className="fc-community-library">
   <label className="fc-check comm-show-mine"><NativeInput type="checkbox" checked={mine} onChange={event=>setMine(event.currentTarget.checked)}/> Show my own decks</label>
   <div className="row comm-search-controls"><NativeInput type="search" autoComplete="off" maxLength={100} aria-label="Search Community" placeholder="Search by topic, subject or name…" value={query} onChange={event=>setQuery(event.currentTarget.value)}/>
    <div className="row" role="group" aria-label="Community order">
     {(['recent','popular'] as const).map(order=><NativeButton unstyled type="button" key={order} className={'fc-chip'+(order===sort?' active':'')} aria-pressed={order===sort} onClick={()=>setSort(order)}>{order==='recent'?'Newest':'Most copied'}</NativeButton>)}
    </div>
   </div>
   {message&&!shown&&<div className="row"><p role="status">{message}</p><NativeButton type="button" className="button ghost" onClick={()=>setListRequest(value=>value+1)}>Reload Community</NativeButton></div>}
   {entries===null?<p className="empty" role="status">Loading…</p>:visible?.length?<div className="comm-grid">{visible.map(entry=>
    <article className="comm-card" key={entry.id}><strong>{entry.title}</strong>{entry.mine&&<span className="pill neutral">Your deck</span>}
     <span className="small">{entry.subject} · {entry.count} card{entry.count===1?'':'s'}</span><span className="small">by {entry.author}{entry.copies?' · added '+entry.copies+'×':''}</span>
     <div className="row"><NativeButton type="button" className="button ghost" disabled={busy} onClick={()=>void inspect(entry)}>👀 Preview</NativeButton>
      <NativeButton type="button" className="button primary" disabled={busy} onClick={()=>void inspect(entry)}>{entry.mine?'↩ Check for missing cards':'➕ Add to my decks'}</NativeButton></div>
    </article>)}</div>:!message&&<p className="empty">{query.trim()?'No decks match that search.':'No one else has shared a deck yet — be the first!'}</p>}
   {shown&&<FlashcardDialog title={shown.title} close={close} wide>
    <p className="small">{shown.subject} · {shown.count} cards · by <strong>{shown.author}</strong></p>
    {!selected?<p role="status" className="empty">Loading cards…</p>:<>
     <div className="list comm-card-preview">{selected.inspection.preview.map((card,index)=><div className="fc-listcard" key={index}><div className="fc-listtext">
      {card.type!=='term'&&<span className="pill neutral">{card.type}</span>} <strong>{card.front}</strong><div className="small">{card.back.slice(0,160)}</div>
     </div></div>)}
      {selected.inspection.total>30&&<p className="small">…and {selected.inspection.total-30} more.</p>}
     </div>
     {selected.inspection.reason?<p role="alert">{selected.inspection.reason}</p>:selected.entry.mine?<>
      {selected.ownDiff?.reason?<p className="small">{selected.ownDiff.reason}</p>:selected.ownDiff?.canRestore?<details><summary>Review missing cards ({selected.ownDiff.missing})</summary>
       {selected.ownDiff.missingPreview?.map((card,index)=><p key={index}>{card.front} · {card.back}</p>)}</details>:<p className="small">No missing cards to restore.</p>}
     </>:subjects.length?<><div className="fc-create-topic">
      <label className="field">Add to subject<NativeSelect value={subject} disabled={busy} onChange={event=>setSubject(event.currentTarget.value)}>{subjects.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</NativeSelect></label>
      <label className="field">Deck name<NativeInput value={title} maxLength={120} disabled={busy} onChange={event=>setTitle(event.currentTarget.value)}/></label>
     </div><p className="small">Your copy is private to you, and you can edit it freely.</p></>:<p className="empty">Add a subject first to copy decks.</p>}
    </>}
    {message&&<p role="status">{message}</p>}
    <div className="fc-modal-foot">
     {selected&&!selected.entry.mine&&<NativeButton type="button" className="button ghost danger" disabled={busy} onClick={()=>void report()}>🚩 Report</NativeButton>}
     {selected?.entry.mine&&snapshot&&<NativeButton type="button" className="button ghost danger" disabled={busy} onClick={()=>void unpublish()}>Make private and unpublish</NativeButton>}
     <NativeButton type="button" className="button ghost" disabled={busy&&!!selected} onClick={close}>Close</NativeButton>
     {selected&&(selected.entry.mine?selected.ownDiff?.canRestore&&<NativeButton type="button" className="button primary" disabled={busy} onClick={()=>void restore()}>↩ Add missing cards</NativeButton>
      :<NativeButton type="button" className="button primary" disabled={busy||!selected.inspection.snapshot||!subject||!title.trim()} onClick={()=>void copy()}>➕ Add to my decks</NativeButton>)}
    </div>
   </FlashcardDialog>}
  </section>;
 }
 const filtered=entries;
 return <section className="study-panel sl-stack" aria-label="Community flashcards">
  <h2>Community flashcards</h2><p>Browse shared sets and copy supported cards into your own private library. Copies have new identifiers and never replace an existing deck.</p>
  {message&&<p role="status">{message}</p>}{busy&&<p role="status">Working…</p>}
  {!selected&&snapshot&&<section className="sl-card sl-stack" aria-label="Publish a deck"><h3>Publish a deck</h3>{!publishing?<Button disabled={busy||!candidates.length} onClick={()=>{setPublishing(true);setPublishId(candidates[0]?.id??'');setPublication(null);setConsent(false);}}>Choose deck to publish</Button>:publication?<><p>Review {publication.draft.deck.topic} · {publication.draft.subject} · {publication.draft.deck.count} cards · Published as {publication.draft.author}</p>{publication.existing&&<p>This replaces your existing published copy if it has not changed elsewhere.</p>}<div className="sl-stack">{publication.draft.deck.snapshot.cards.slice(0,30).map((card,i)=><div className="flashcard-face" key={i}><strong>{String(card.front)}</strong><p>{String(card.back)}</p></div>)}</div>{publication.draft.deck.count>30&&<p>Preview of first 30 cards; all {publication.draft.deck.count} cards will be shared.</p>}<Checkbox label="I want to share this deck and display name with signed-in Community users" checked={consent} disabled={busy} onChange={setConsent}/><Button disabled={busy||!consent} onClick={()=>void publish()}>Confirm publication</Button><Button variant="outline" disabled={busy} onClick={()=>{setPublication(null);setConsent(false);}}>Back to deck selection</Button></>:<><SelectField label="Deck to publish" options={candidates.map(c=>({id:c.id,label:c.title+' · '+c.count+' cards'+(c.private?' · Private':' · Public')}))} value={publishId} disabled={busy} onChange={setPublishId}/><TextInput label="Public display name" value={author} maxLength={40} disabled={busy} onChange={e=>setAuthor(e.target.value)}/><Button disabled={busy||!publishId||!author.trim()} onClick={()=>void preparePublication()}>Review publication</Button><Button variant="outline" disabled={busy} onClick={()=>{setPublishing(false);setPublication(null);}}>Cancel publication</Button></>}<p className="sl-help">Only supported complete decks can be shared. Publishing changes the saved visibility; the private editor remains available after making a deck private again. Publication is never automatic in this preview.</p></section>}
  {selected?<div className="sl-card sl-stack"><h3>{selected.entry.title}</h3><p>{selected.entry.subject} · {selected.inspection.total} cards · {selected.entry.author}</p>
   <div className="sl-stack">{selected.inspection.preview.map((card,i)=><div className="flashcard-face" key={i}><strong>{card.front}</strong><p>{card.back}</p><small>{card.type}</small></div>)}</div>
   {selected.inspection.total>30&&<p>Showing up to 30 cards.</p>}
   {selected.inspection.reason?<p role="alert">{selected.inspection.reason}</p>:snapshot?<><TextInput label="Private copy title" value={title} maxLength={120} onChange={e=>setTitle(e.target.value)}/><SelectField label="Copy to subject" value={subject} options={[{id:'',label:'No subject'},...subjects]} onChange={setSubject}/><Button disabled={busy||!title.trim()} onClick={()=>void copy()}>Make private copy</Button></>:<p>Saved account data is required before importing.</p>}
   {selected.ownDiff&&<section className="sl-card sl-stack" aria-label="Compare your published deck"><h4>Compare with your saved library</h4>{selected.ownDiff.reason?<p>{selected.ownDiff.reason}</p>:<><p>{selected.ownDiff.missing} missing from your library · {selected.ownDiff.localOnly} local-only cards</p>{selected.ownDiff.canRestore&&<><details><summary>Review missing cards</summary>{selected.ownDiff.missingPreview?.map((card,index)=><div className="flashcard-face" key={index}><strong>{card.front}</strong><p>{card.back}</p><small>{card.type}</small></div>)}{selected.ownDiff.missing>20&&<p>First 20 missing cards shown.</p>}</details><Button disabled={busy} onClick={()=>void restore()}>Add missing cards from Community</Button></>}</>}</section>}
   {!selected.entry.mine&&<Button variant="outline" disabled={busy} onClick={()=>void report()}>Report deck</Button>}
   {selected.entry.mine&&snapshot&&<Button variant="danger" disabled={busy} onClick={()=>void unpublish()}>Make private and unpublish</Button>}
   <Button variant="outline" disabled={busy} onClick={()=>setSelected(null)}>Back to Community</Button></div>:<>
   <Segmented label="Community order" value={sort} options={[{id:'recent',label:'Newest'},{id:'popular',label:'Most copied'}]} onChange={v=>{const order=v==='popular'?'popular':'recent';setSort(order);void list(order);}}/>
   <TextInput label="Search Community" type="search" maxLength={100} disabled={busy} value={query} onChange={e=>setQuery(e.target.value)}/>
   <Checkbox label="Only my published decks" checked={mine} disabled={busy} onChange={setMine}/>
   <Button disabled={busy} onClick={()=>void list()}>{entries?'Search or reload Community':'Browse Community'}</Button>
   {filtered&&<><p>{filtered.length} matching decks {loadedQuery?'for “'+loadedQuery+'” ':''}{loadedMine?'(yours only) ':''}(up to 60).</p>{(query!==loadedQuery||mine!==loadedMine)&&<p role="status">Search filters changed. Select Search or reload Community to update results.</p>}<div className="app-tool-grid">{filtered.map(entry=><article className="sl-card sl-stack" key={entry.id}><h3>{entry.title}</h3><p>{entry.subject} · {entry.count} cards · {entry.author}{entry.mine?' · Yours':''}</p><p>{entry.copies} copies</p><Button variant="outline" disabled={busy} onClick={()=>void inspect(entry)}>Preview {entry.title}</Button></article>)}</div></>}
  </>}
  <p className="sl-help">Reporting uses the existing moderation table. Restoring missing cards does not replace existing cards or automatically synchronise the public copy. Publication and removal use separate guarded writes, so review any partial result before retrying.</p>{browserLegacyPreviewLink(originalUrl+'/flashcards')&&<a href={originalUrl+'/flashcards'}>Open original flashcards</a>}
 </section>;
}
