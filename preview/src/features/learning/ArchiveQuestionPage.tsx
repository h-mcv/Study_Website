import {useCallback,useEffect,useState} from 'react';
import {Button} from '../../ui/controls';
import {type PaperDocument,documentUrl} from '../papers/paper-catalogue';
import {openRenderedPdf,type RenderedPdf} from '../papers/pdf-renderer';
import {PositionedPdfPage,type PageRenderState} from '../papers/PositionedPdfPage';
import {loadMaterialArchive} from './archive-material';
import {resolveArchiveQuestionPaper} from './archive-question-paper';
import {type ArchiveSelection} from './exam-evidence';

export function ArchiveQuestionPage({archive,onReady}:{archive:ArchiveSelection;onReady:(ready:boolean)=>void}){
 const [paper,setPaper]=useState<PaperDocument|null>(null),[pdf,setPdf]=useState<RenderedPdf|null>(null),[state,setState]=useState<PageRenderState>({status:'loading'}),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 const onState=useCallback((value:PageRenderState)=>{setState(value);onReady(value.status==='ready');},[onReady]);
 const {paperId,schemeId,paperPage,schemePage,subjectKey,paperYear}=archive;
 useEffect(()=>{
  let active=true;let document:RenderedPdf|null=null;
  const controller=new AbortController();
  setPaper(null);setPdf(null);setError('');setState({status:'loading'});onReady(false);
  void(async()=>{
   try{
    const cycle=paperId.startsWith('lc/')?'lc':'jc';
    const docs=await loadMaterialArchive(cycle,controller.signal);
    const selection=resolveArchiveQuestionPaper({paperId,schemeId,...(paperPage===undefined?{}:{paperPage}),schemePage,subjectKey,paperYear},docs);
    if(!selection)throw Error('The saved original paper cannot be verified against the current archive.');
    if(!active)return;
    setPaper(selection.paper);
    document=await openRenderedPdf(selection.paper,controller.signal);
    if(!active){await document.destroy().catch(()=>{});return;}
    if(selection.page>document.numPages)throw Error('The saved question page is outside the current PDF.');
    setPdf(document);
   }catch(e){if(active)setError(e instanceof Error?e.message:'Original examination page unavailable.');}
  })();
  return()=>{active=false;controller.abort();if(document)void document.destroy().catch(()=>{});};
 },[paperId,schemeId,paperPage,schemePage,subjectKey,paperYear,retry,onReady]);
 return <section className="sl-card sl-stack" aria-label="Original examination question page">
  <h5>Original question page</h5><p className="sl-help">Use the original diagrams, tables and any continuation pages. Only the examination paper is opened here, not the marking scheme.</p>
  {paper&&<a href={documentUrl(paper)+'#page='+paperPage} target="_blank" rel="noreferrer">Open verified original paper</a>}
  {pdf&&paperPage!==undefined&&<PositionedPdfPage pdf={pdf} number={paperPage} onState={onState}/>}
  {!error&&state.status==='loading'&&<p role="status">Loading original paper page…</p>}
  {(error||state.status==='error')&&<><p role="status">{error||(state.status==='error'?state.message:'')}</p><Button variant="outline" type="button" onClick={()=>setRetry(n=>n+1)}>Retry original page</Button></>}
 </section>;
}
