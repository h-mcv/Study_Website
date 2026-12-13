import {useEffect,useRef,useState} from 'react';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import {searchArchiveTopic,type ArchiveTopicRequest} from './archive-topic-search';
import type {PaperDocument} from './paper-catalogue';

export function ArchiveTopicSearch({papers,request,onOpen}:{papers:readonly PaperDocument[];request:ArchiveTopicRequest|undefined;onOpen:(paper:PaperDocument,page:number)=>void}){
 const [query,setQuery]=useState(''),[progress,setProgress]=useState(''),[error,setError]=useState('');
 const [result,setResult]=useState<{query:string;value:Awaited<ReturnType<typeof searchArchiveTopic>>}|null>(null);
 const active=useRef<AbortController|null>(null);
 useEffect(()=>()=>{active.current?.abort();},[]);
 function clear(){
  active.current?.abort();active.current=null;
  setQuery('');setProgress('');setError('');setResult(null);
 }
 async function search(){
  if(!query.trim()||active.current)return;
  if(!request){setError('Sign in to use topic search.');return;}
  const current=new AbortController(),term=query.trim();
  active.current=current;setError('');setResult(null);
  try{
   const value=await searchArchiveTopic(term,papers,request,current.signal,setProgress);
   if(active.current===current)setResult({query:term,value});
  }catch(error){if(active.current===current)setError(error instanceof Error?error.message:'Could not complete the search.');}
  finally{if(active.current===current){active.current=null;setProgress('');}}
 }
 const count=result?.value.matches.reduce((total,row)=>total+row.hits.length,0)??0;
 return <details className="prep-secondary-search">
  <summary>AI topic search</summary>
  <form className="exam-topic-search" onSubmit={event=>{event.preventDefault();void search();}}>
   <NativeInput type="text" aria-label="Search a topic across the papers" maxLength={160} value={query} onChange={event=>setQuery(event.currentTarget.value)}
    placeholder="Search a topic across every paper below — e.g. 'enzymes', 'the Easter Rising', 'differentiation'…"/>
   <NativeButton unstyled type="submit" className="button primary" disabled={!!progress}>{progress?'Searching…':'🔎 Search'}</NativeButton>
   {(progress||result||error)&&<NativeButton unstyled type="button" className="button ghost" onClick={clear}>{progress?'Cancel':'Clear'}</NativeButton>}
  </form>
  {progress&&<p role="status" className="small">{progress}</p>}
  {error&&<p role="alert" className="empty">{error}</p>}
  {result&&<>
   {result.value.rateLimited&&<p role="status" className="small">Topic search reached its limit. Results include the papers scanned so far.</p>}
   {result.value.incomplete>0&&<p role="status" className="small">{result.value.incomplete} {result.value.incomplete===1?'paper could':'papers could'} only be searched in part or could not be opened.</p>}
   <p className={count?'small':'empty'}>{count?count+' '+(count===1?'question':'questions')+' found for “'+result.query+'” (as “'+result.value.topic+'”).':'No questions found for “'+result.query+'” in the papers searched.'}</p>
   <div className="exam-topic-results">{result.value.matches.map(({paper,hits})=><section className="exam-topic-result-group" key={paper.id}>
    <h4>{paper.label} ({paper.year})</h4>
    {hits.map(hit=><NativeButton unstyled type="button" className="exam-topic-result-row" onClick={()=>onOpen(paper,hit.page)} key={hit.page+':'+hit.label}>
     <strong>{hit.label||'Page '+hit.page}</strong>{hit.snippet&&<span>{hit.snippet}</span>}
    </NativeButton>)}
   </section>)}</div>
  </>}
 </details>;
}
