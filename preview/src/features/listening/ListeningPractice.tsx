import {useEffect,useState} from 'react';
import {Button,SelectField} from '../../ui/controls';
import {site,variant} from '../../site';
import {manifestUrl,readPaperCatalogue,type PaperDocument} from '../papers/paper-catalogue';
import {usePracticeHistory} from '../practice/practice';
import {describeListeningKey,listeningPapers,paperLink} from './listening-papers';
import '../../ui/tokens.css';
import './listening.css';

const title=(id:string)=>id.replaceAll('-',' ').replace(/^./,c=>c.toUpperCase());
const cycle=variant==='jc'?'jc':'lc';

/** A finder for the real listening papers. Practice itself happens on the paper. */
export function ListeningPractice(){
 const [subject,setSubject]=useState(()=>new URLSearchParams(window.location.search).get('subject')??'french');
 const [state,setState]=useState<{status:'loading'|'error'}|{status:'ready';papers:PaperDocument[]}>({status:'loading'}),[attempt,setAttempt]=useState(0);
 const {records}=usePracticeHistory('listening');
 useEffect(()=>{
  const abort=new AbortController();setState({status:'loading'});
  void fetch(manifestUrl,{signal:abort.signal,credentials:'omit',referrerPolicy:'no-referrer'}).then(async response=>{
   if(!response.ok)throw Error('Unavailable');
   const text=await response.text();
   if(text.length>8_000_000)throw Error('Oversized catalogue');
   setState({status:'ready',papers:listeningPapers(readPaperCatalogue(JSON.parse(text),cycle).documents)});
  }).catch(()=>{if(!abort.signal.aborted)setState({status:'error'});});
  return()=>abort.abort();
 },[attempt]);
 const papers=state.status==='ready'?state.papers:[];
 const subjects=[...new Map(papers.map(doc=>[doc.subjectId,doc.subjectName]))];
 if(state.status==='ready'&&!subjects.some(([id])=>id===subject)&&/^[a-z-]{2,40}$/.test(subject))subjects.push([subject,title(subject)]);
 const chosen=subjects.some(([id])=>id===subject)?subject:subjects[0]?.[0]??'';
 const shown=papers.filter(doc=>doc.subjectId===chosen).sort((a,b)=>b.year-a.year||a.label.localeCompare(b.label));
 return <section className="study-panel sl-ui sl-stack">
  <h2>Listening practice</h2>
  <p>Practise on the real listening papers. Open one, choose your copy of the recording, and answer on the paper.</p>
  <p className="sl-help">{site.brand} does not have the recordings, transcripts or listening marking schemes. Get the recordings from the <a href="https://www.examinations.ie/" target="_blank" rel="noopener noreferrer">State Examinations Commission</a> or your school.</p>
  {state.status==='loading'?<p role="status">Loading listening papers…</p>:state.status==='error'?<div className="sl-stack"><p role="alert">The exam archive could not be loaded.</p><div className="sl-row"><Button variant="outline" onClick={()=>setAttempt(n=>n+1)}>Retry</Button></div></div>:<>
   <SelectField label="Subject" value={chosen} onChange={setSubject} options={subjects.map(([id,label])=>({id,label}))}/>
   {shown.length?<div className="exam-year-list listening-papers" aria-label="Listening papers">{shown.map(doc=><div key={doc.id} className="exam-paper-row">
     <span>{doc.year} · {doc.label}{doc.language!=='english'?' · '+title(doc.language):''}</span>
     <a className="button primary" href={paperLink(doc)} aria-label={'Open '+doc.subjectName+' '+doc.year+' '+doc.label}>Open</a>
    </div>)}</div>:<p>The archive has no listening paper for this subject.</p>}
  </>}
  {records.length>0&&<details className="sl-disclosure"><summary>Recent listening practice</summary><ul>{records.slice(0,8).map((record,i)=>
   <li key={i}>{describeListeningKey(record.key)} · {record.minutes} min · {record.date}</li>)}</ul></details>}
 </section>;
}
