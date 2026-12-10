import {browserLegacyPreviewLink} from '../../ui/legacy-preview-link';
import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {Button,TextInput,TextArea} from '../../ui/controls';
import {type VerifiedStudySession} from '../../data/verified-study-read';
import {type createFeatureRequests,type FeatureIdea,featureRequestText} from '../../data/feature-requests';
export function FeatureRequestsGuest({originalUrl}:{originalUrl:string}){
 const fallback=browserLegacyPreviewLink(originalUrl+'/feature-requests');
 return <section className="study-panel sl-stack"><h2>Help shape the website</h2><p>{fallback?'The feature-request board needs a connected staging account service in this preview. On the original website, you can browse approved ideas and sign in to suggest or vote on features.':'Connect to the study account service to browse approved ideas and sign in to suggest or vote on features.'}</p>{fallback&&<a href={fallback}>Open original feature requests</a>}</section>;
}
export function FeatureRequests({service,session}:{service:ReturnType<typeof createFeatureRequests>;session:VerifiedStudySession}){
 const snapshot=useSyncExternalStore(session.subscribe,session.getSnapshot);
 const [ideas,setIdeas]=useState<FeatureIdea[]>([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[title,setTitle]=useState(''),[detail,setDetail]=useState('');
 const generation=useRef(0);
 useEffect(()=>{
  let active=true;const request=++generation.current;
  setBusy(false);setLoading(true);setIdeas([]);setTitle('');setDetail('');
  void service.list().then(result=>{if(!active||request!==generation.current)return;setIdeas(result.status==='ready'?result.ideas:[]);setLoading(false);setMessage(result.status==='ready'?'':'The feature board is unavailable.');});
  return()=>{active=false;generation.current++;};
 },[service,snapshot]);
 async function refresh(){
  const request=++generation.current;setLoading(true);
  const result=await service.list();if(request!==generation.current)return;
  setIdeas(result.status==='ready'?result.ideas:[]);setLoading(false);
  if(result.status!=='ready')setMessage('The feature board is unavailable. Refresh to try again.');
 }
 async function submit(){
  if(busy||!featureRequestText(title,detail))return;
  const before=session.getSnapshot();setBusy(true);setMessage('');
  const result=await service.submit(title,detail);
  if(session.getSnapshot()!==before)return;
  if(result.status==='saved'){setTitle('');setDetail('');setMessage('Suggestion submitted for moderation. It will appear only after approval.');}
  else setMessage(result.message??'Submission was not confirmed. Do not retry until you have checked its status.');
  setBusy(false);
 }
 async function vote(idea:FeatureIdea){
  if(busy||loading)return;
  const before=session.getSnapshot();setBusy(true);setMessage('');
  const result=await service.vote(idea,!idea.voted);
  if(session.getSnapshot()!==before)return;
  setMessage(result.status==='saved'?'Vote saved.':result.message??'Vote was not confirmed.');await refresh();if(session.getSnapshot()===before)setBusy(false);
 }
 const signedIn=snapshot.status==='account';
 return <section className="study-panel sl-stack" aria-label="Feature request board">
  <h2>Help shape the website</h2><p>Browse approved ideas, vote for the improvements you want and suggest your own. New suggestions are moderated.</p>
  {signedIn?<form className="sl-stack" onSubmit={event=>{event.preventDefault();void submit();}}><TextInput label="Feature title" value={title} onChange={event=>setTitle(event.target.value)} minLength={5} maxLength={90} required disabled={busy}/><TextArea label="What should it do?" value={detail} onChange={event=>setDetail(event.target.value)} minLength={10} maxLength={500} required showCount disabled={busy}/><Button type="submit" disabled={busy||!featureRequestText(title,detail)}>Submit suggestion</Button><p className="sl-help">Up to three suggestions in 24 hours. Do not include personal information.</p></form>:<p>Sign in to suggest or vote on features.</p>}
  {message&&<p role="status">{message}</p>}
  <div className="study-actions"><h3>Approved suggestions</h3><Button variant="outline" disabled={loading||busy} onClick={()=>void refresh()}>Refresh feature requests</Button></div>
  {loading?<p role="status">Loading suggestions…</p>:ideas.length===0?<p>No approved suggestions to display.</p>:ideas.map(idea=><article key={idea.id} className="sl-stack"><h4>{idea.title}</h4><p>{idea.detail}</p><Button variant="outline" aria-pressed={idea.voted} disabled={!signedIn||busy} onClick={()=>void vote(idea)}>{idea.voted?'Remove vote':'Vote'} · {idea.votes}</Button></article>)}
 </section>;
}
