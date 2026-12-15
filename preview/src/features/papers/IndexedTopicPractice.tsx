import {useEffect,useMemo,useState} from 'react';
import {findIndexedQuestions,indexedPaperComponent} from '../learning/exam-question-index';
import {openRenderedPdf,type RenderedPdf} from './pdf-renderer';
import {PositionedPdfPage} from './PositionedPdfPage';
import type {PaperDocument} from './paper-catalogue';
import {NativeButton,NativeInput} from '../../ui/native-controls';

type Match=ReturnType<typeof findIndexedQuestions>[number];
const ignorePageState=()=>{};
function OriginalQuestion({match}:{match:Match}){
 const [pdf,setPdf]=useState<RenderedPdf|null>(null),[error,setError]=useState('');
 useEffect(()=>{
  const controller=new AbortController();
  let opened:RenderedPdf|null=null;
  setPdf(null);setError('');
  void openRenderedPdf(match.paper,controller.signal).then(result=>{
   if(controller.signal.aborted){void result.destroy().catch(()=>{});return;}
   opened=result;setPdf(result);
  }).catch(()=>{if(!controller.signal.aborted)setError('Could not load the original question pages.');});
  return()=>{controller.abort();if(opened)void opened.destroy().catch(()=>{});};
 },[match.paper]);
 const first=match.entry.paperPage,last=match.entry.paperEndPage??first;
 if(error)return <p role="alert">{error}</p>;
 if(!pdf)return <p role="status">Loading original question…</p>;
 if(first<1||last<first||last>pdf.numPages||last-first>15)return <p role="alert">Indexed page range needs review.</p>;
 return <div className="sl-stack">{Array.from({length:last-first+1},(_,i)=><div key={first+i} style={{width:'100%',maxWidth:760,aspectRatio:'1 / 1.414',border:'1px solid var(--border, #bdbdbd)',background:'white'}}><PositionedPdfPage pdf={pdf} number={first+i} onState={ignorePageState}/></div>)}</div>;
}

export function IndexedTopicPractice({papers,catalogue,onOpen}:{papers:readonly PaperDocument[];catalogue:readonly PaperDocument[];onOpen:(paper:PaperDocument,page:number)=>void}){
 const [query,setQuery]=useState(''),[submitted,setSubmitted]=useState(''),[selected,setSelected]=useState(0);
 const ids=useMemo(()=>new Set(papers.filter(p=>p.kind==='paper').map(p=>p.id)),[papers]);
 const all=useMemo(()=>findIndexedQuestions(catalogue,'','').filter(m=>ids.has(m.paper.id)),[catalogue,ids]);
 const matches=useMemo(()=>submitted.trim()?findIndexedQuestions(catalogue,'',submitted).filter(m=>ids.has(m.paper.id)):[],[catalogue,ids,submitted]);
 const active=matches[Math.min(selected,matches.length-1)];
 return <section className="sl-card sl-stack" aria-label="Indexed topic practice">
  <h3>Practise by topic</h3>
  <form className="exam-topic-search" onSubmit={event=>{event.preventDefault();setSubmitted(query.trim());setSelected(0);}}>
   <NativeInput type="search" aria-label="Find indexed questions by topic" value={query} maxLength={160} placeholder="e.g. simultaneous equations, differentiation" onChange={event=>setQuery(event.currentTarget.value)}/>
   <NativeButton unstyled type="submit" className="button primary" disabled={!query.trim()}>Find questions</NativeButton>
  </form>
  <p className="sl-help">{new Set(all.map(m=>m.paper.id)).size} of {ids.size} papers have reviewed question entries. Coverage is partial, including within indexed papers. No AI scan is run when you search.</p>
  {!submitted?null:!matches.length?<p role="status">No indexed questions found. This does not mean the topic is absent from the archive.</p>:<>
   <p role="status">{matches.length} indexed {matches.length===1?'question':'questions'}</p>
   <div className="row" style={{alignItems:'center',flexWrap:'wrap'}}>
    <NativeButton unstyled type="button" className="button ghost" disabled={selected<=0} onClick={()=>setSelected(n=>Math.max(0,n-1))}>Previous</NativeButton>
    <span>{Math.min(selected+1,matches.length)} of {matches.length}</span>
    <NativeButton unstyled type="button" className="button ghost" disabled={selected>=matches.length-1} onClick={()=>setSelected(n=>Math.min(matches.length-1,n+1))}>Next</NativeButton>
   </div>
   {active&&<article className="sl-stack" key={active.entry.id}>
    <h4>{active.entry.reference} · {active.entry.marks} marks</h4>
    <p>{active.paper.year} · {indexedPaperComponent(active.paper.id)||active.paper.label}</p>
    <p className="sl-help">Original page preview; neighbouring questions may be visible until exact crop regions are indexed.</p>
    <OriginalQuestion match={active}/>
    <NativeButton unstyled type="button" className="button primary" onClick={()=>onOpen(active.paper,active.entry.paperPage)}>Open question in answer editor</NativeButton>
   </article>}
  </>}
 </section>;
}
