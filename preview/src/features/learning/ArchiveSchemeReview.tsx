import {useEffect,useState} from 'react';
import {documentUrl,schemeMatches,type PaperDocument} from '../papers/paper-catalogue';
import {loadMaterialArchive} from './archive-material';
import {readArchive,type ArchiveSelection} from './exam-evidence';

/** Mounted only after the learner submits or deliberately reveals the answer. */
export function ArchiveSchemeReview({archive}:{archive:ArchiveSelection}){
 const [scheme,setScheme]=useState<PaperDocument|null>(null),[status,setStatus]=useState<'loading'|'ready'|'error'>('loading');
 const {paperId,schemeId,subjectKey,paperYear,paperPage,paperEndPage,schemePage,schemeEndPage}=archive;
 useEffect(()=>{
  let active=true;const controller=new AbortController();
  setScheme(null);setStatus('loading');
  void(async()=>{
   try{
    const checked=readArchive({paperId,schemeId,subjectKey,paperYear,paperPage,paperEndPage,schemePage,schemeEndPage},subjectKey);
    if(!checked)throw Error('Invalid marking scheme reference.');
    const docs=await loadMaterialArchive(paperId.startsWith('lc/')?'lc':'jc',controller.signal);
    const papers=docs.filter(d=>d.id===paperId),schemes=docs.filter(d=>d.id===schemeId);
    const paper=papers[0],source=schemes[0];
    if(papers.length!==1||schemes.length!==1||!paper||!source||paper.kind!=='paper'||source.kind!=='scheme'||!schemeMatches(paper,docs).some(m=>m.document.id===source.id))throw Error('The saved original scheme is unavailable.');
    if(active){setScheme(source);setStatus('ready');}
   }catch{if(active)setStatus('error');}
  })();
  return()=>{active=false;controller.abort();};
 },[paperId,schemeId,subjectKey,paperYear,paperPage,paperEndPage,schemePage,schemeEndPage]);
 return <section className="sl-card sl-stack" aria-label="Original marking scheme review">
 <h5>Original marking scheme</h5>
 {status==='loading'&&<p role="status">Checking the original scheme reference…</p>}
 {status==='error'&&<p role="status">The scheme could not be verified against the archive. Find the original marking scheme in Past Papers.</p>}
 {scheme&&<><p>Compare your work with the relevant marking guidance for this question. Ignore neighbouring questions.</p>{Array.from({length:(schemeEndPage??schemePage)-schemePage+1},(_,i)=>schemePage+i).map(p=><a key={p} href={documentUrl(scheme)+'#page='+p} target="_blank" rel="noreferrer">Open marking scheme PDF page {p}</a>)}<p className="sl-help">Check the current PDF page numbers and full marking criteria. Self-check does not establish a verified score.</p></>}
 </section>;
}
