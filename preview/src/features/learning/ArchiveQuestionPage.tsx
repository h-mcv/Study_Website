import {useCallback,useEffect,useRef,useState} from 'react';
import {type StudyAiImage} from '../../data/study-ai-json';
import {compressMathsPhoto} from '../assistant/maths-photo';
import {Button} from '../../ui/controls';
import {type PaperDocument,documentUrl} from '../papers/paper-catalogue';
import {openRenderedPdf,type RenderedPdf} from '../papers/pdf-renderer';
import {PositionedPdfPage,type PageRenderState} from '../papers/PositionedPdfPage';
import {loadMaterialArchive} from './archive-material';
import {resolveArchiveQuestionPaper} from './archive-question-paper';
import {type ArchiveSelection} from './exam-evidence';

export function ArchiveQuestionPage({archive,onReady,questionImage,onQuestionImage,disabled=false,allowReferenceImage=true}:{archive:ArchiveSelection;onReady:(ready:boolean)=>void;questionImage:StudyAiImage|null;onQuestionImage:(image:StudyAiImage|null)=>void;disabled?:boolean;allowReferenceImage?:boolean}){
 const [paper,setPaper]=useState<PaperDocument|null>(null),[pdf,setPdf]=useState<RenderedPdf|null>(null),[state,setState]=useState<PageRenderState>({status:'loading'}),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 const canvas=useRef<HTMLCanvasElement|null>(null),generation=useRef(0);
 const [preparing,setPreparing]=useState(false),[imageError,setImageError]=useState('');
 const rememberCanvas=useCallback((value:HTMLCanvasElement)=>{canvas.current=value;},[]);
 const {paperId,schemeId,paperPage,paperEndPage,schemePage,subjectKey,paperYear}=archive;
 const [visiblePage,setVisiblePage]=useState(paperPage??1);
 const multi=paperEndPage!==undefined;
 const onState=useCallback((value:PageRenderState)=>{setState(value);onReady(!multi&&value.status==='ready');},[onReady,multi]);
 useEffect(()=>{
  let active=true;let document:RenderedPdf|null=null;
  const controller=new AbortController();
  canvas.current=null;generation.current++;setPreparing(false);setImageError('');onQuestionImage(null);
  setVisiblePage(paperPage??1);setPaper(null);setPdf(null);setError('');setState({status:'loading'});onReady(false);
  void(async()=>{
   try{
    const cycle=paperId.startsWith('lc/')?'lc':'jc';
    const docs=await loadMaterialArchive(cycle,controller.signal);
    const selection=resolveArchiveQuestionPaper({paperId,schemeId,...(paperPage===undefined?{}:{paperPage}),...(paperEndPage===undefined?{}:{paperEndPage}),schemePage,subjectKey,paperYear},docs);
    if(!selection)throw Error('The saved original paper cannot be verified against the current archive.');
    if(!active)return;
    setPaper(selection.paper);
    document=await openRenderedPdf(selection.paper,controller.signal);
    if(!active){await document.destroy().catch(()=>{});return;}
    if((paperEndPage??selection.page)>document.numPages)throw Error('The saved question page is outside the current PDF.');
    setPdf(document);
   }catch(e){if(active)setError(e instanceof Error?e.message:'Original examination page unavailable.');}
  })();
  return()=>{active=false;generation.current++;canvas.current=null;controller.abort();if(document)void document.destroy().catch(()=>{});};
 },[paperId,schemeId,paperPage,paperEndPage,schemePage,subjectKey,paperYear,retry,onReady,onQuestionImage]);
 async function prepareImage(){
  if(!allowReferenceImage||multi||disabled||preparing||state.status!=='ready'||!canvas.current)return;
  const current=++generation.current,source=canvas.current;
  setPreparing(true);setImageError('');onQuestionImage(null);
  try{
   const blob=await new Promise<Blob|null>(resolve=>source.toBlob(resolve,'image/jpeg',.92));
   if(!blob)throw Error('Could not prepare the original page.');
   const image=await compressMathsPhoto(new File([blob],'reference.jpg',{type:'image/jpeg'}),70000);
   if(current===generation.current)onQuestionImage(image);
  }catch(e){if(current===generation.current)setImageError(e instanceof Error?e.message:'Original page image unavailable.');}
  finally{if(current===generation.current)setPreparing(false);}
 }
 return <section className="sl-card sl-stack" aria-label="Original examination question page">
  <h5>Original question page</h5><p className="sl-help">Use the original diagrams, tables and any continuation pages. Only the examination paper is opened here, not the marking scheme.</p>
  {paper&&<a href={documentUrl(paper)+'#page='+paperPage} target="_blank" rel="noreferrer">Open verified original paper</a>}
  {multi&&paperPage!==undefined&&<><p>Question spans PDF pages {paperPage}–{paperEndPage}. Review every page. Multi-page questions currently use self-check rather than AI marking.</p>{pdf&&<div className="sl-row"><Button type="button" variant="outline" disabled={visiblePage<=paperPage} onClick={()=>{setState({status:'loading'});setVisiblePage(n=>n-1);}}>Previous question page</Button><span>Page {visiblePage} of {paperEndPage}</span><Button type="button" variant="outline" disabled={visiblePage>=paperEndPage!} onClick={()=>{setState({status:'loading'});setVisiblePage(n=>n+1);}}>Next question page</Button></div>}</>}
  {pdf&&paperPage!==undefined&&<PositionedPdfPage key={visiblePage} pdf={pdf} number={visiblePage} onState={onState} onRendered={rememberCanvas}/>}
  {allowReferenceImage&&!multi&&state.status==='ready'&&<><Button type="button" variant="outline" disabled={disabled||preparing} onClick={()=>void prepareImage()}>{preparing?'Preparing page…':questionImage?'Prepare reference again':'Include original page in AI marking'}</Button>{questionImage&&<><p className="sl-help">Check that the compressed reference remains legible. This page will be sent only if you request AI marking.</p><img src={'data:image/jpeg;base64,'+questionImage.data} alt="Prepared original examination reference" style={{maxWidth:'100%',maxHeight:400,objectFit:'contain'}}/><Button type="button" variant="outline" disabled={disabled||preparing} onClick={()=>onQuestionImage(null)}>Remove reference image</Button></>}{imageError&&<p role="status">{imageError}</p>}</>}
  {!error&&state.status==='loading'&&<p role="status">Loading original paper page…</p>}
  {(error||state.status==='error')&&<><p role="status">{error||(state.status==='error'?state.message:'')}</p><Button variant="outline" type="button" disabled={disabled||preparing} onClick={()=>setRetry(n=>n+1)}>Retry original page</Button></>}
 </section>;
}
