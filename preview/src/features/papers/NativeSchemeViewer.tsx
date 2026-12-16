import {useEffect,useState,useCallback} from 'react';
import {NativeButton} from '../../ui/native-controls';
import {documentUrl,type PaperDocument} from './paper-catalogue';
import {openRenderedPdf,type RenderedPdf} from './pdf-renderer';
import {PositionedPdfPage,type PageRenderState} from './PositionedPdfPage';
import {NearbyPaperPage} from './NearbyPaperPage';

export function NativeSchemeViewer({document,title,localFile}:{document:PaperDocument;title:string;localFile?:File|undefined}){
 const [generatedUrl,setGeneratedUrl]=useState('');
 useEffect(()=>{if(!document.generated||!localFile){setGeneratedUrl('');return;}const url=URL.createObjectURL(localFile);setGeneratedUrl(url);return()=>URL.revokeObjectURL(url);},[document,localFile]);
 const [pdf,setPdf]=useState<RenderedPdf|null>(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();
  const {signal}=controller;
  let loaded:RenderedPdf|undefined;
  setPdf(null);setError('');
  void openRenderedPdf(document,signal,localFile).then(result=>{
   if(signal.aborted){void result.destroy().catch(()=>{});return;}
   loaded=result;setPdf(result);
  },()=>{
   if(!signal.aborted)setError('The marking scheme could not be opened.');
  });
  return ()=>{controller.abort();void loaded?.destroy().catch(()=>{});};
 },[document,localFile,attempt]);
 return <section className="parity-paper-scheme-viewer" aria-label={title}>
  <header className="parity-scheme-header"><h3>{title}</h3>
   <span className="small">{document.subjectName} · {document.year} · {document.label}</span>
   {(!document.generated||generatedUrl)&&<a className="button ghost" href={document.generated?generatedUrl:documentUrl(document)} target="_blank" rel="noreferrer">Open PDF in a new tab</a>}
  </header>
  {pdf?<div className="parity-scheme-pages" aria-label="Marking scheme pages" tabIndex={0}>
   {Array.from({length:pdf.numPages},(_,index)=><SchemePage key={index+1} pdf={pdf} number={index+1}/>)}
  </div>:error?<div className="card section"><p role="status">{error}</p><NativeButton type="button" className="button" onClick={()=>setAttempt(value=>value+1)}>Try again</NativeButton></div>:
   <p className="empty" role="status">Opening the marking scheme…</p>}
 </section>;
}
function SchemePage({pdf,number}:{pdf:RenderedPdf;number:number}){
 const [state,setState]=useState<PageRenderState>({status:'loading'});
 const onState=useCallback((value:PageRenderState)=>setState(value),[]);
 return <NearbyPaperPage id={'scheme-pdf-'+number} active={false} onActivate={()=>{}}>
  <div className="parity-scheme-page" style={{aspectRatio:state.status==='ready'?1/state.ratio:1/1.414}}>
   <PositionedPdfPage pdf={pdf} number={number} onState={onState}/>
   {state.status==='error'&&<p role="status">{state.message}</p>}
  </div>
 </NearbyPaperPage>;
}
