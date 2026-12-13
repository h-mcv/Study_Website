import { useContext,useEffect, useRef, useState } from 'react';
import {ParityContext} from '../../parity/presentation';
import type { createStudyAiJson } from '../../data/study-ai-json';
import { decodeFormulaMatch, formulaSearchInput, MAX_FORMULA_QUERY } from './formula-ai.ts';
import { Button, TextInput, SelectField, Slider } from '../../ui/controls';
import { pages, sections, entries, entryForPage, searchFormula } from './formula-catalogue.ts';
const images=import.meta.glob('../../../../formula-book/pages/*.jpg',{eager:true,query:'?url',import:'default'}) as Record<string,string>;
function pageImage(page:number){return images['../../../../formula-book/pages/p'+String(page).padStart(3,'0')+'.jpg'];}
export default function FormulaBook({request,embedded=false}:{request?:ReturnType<typeof createStudyAiJson>;embedded?:boolean}={}){
 const parity=!!useContext(ParityContext);
 const [contentsHidden,setContentsHidden]=useState(false);
 const [page,setPage]=useState(pages[0]??9);const [selected,setSelected]=useState('');const [query,setQuery]=useState('');const [searched,setSearched]=useState(false);const [zoom,setZoom]=useState(100);const [error,setError]=useState(false);
 const index=pages.indexOf(page);const entry=entries.find(e=>e.id===selected&&e.page===page)??entryForPage(page);const matches=searched?searchFormula(query):[];
 const [aiStatus,setAiStatus]=useState('');const [searching,setSearching]=useState(false);const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>pending.current?.abort(),[]);
 function cancel(){pending.current?.abort();pending.current=null;setSearching(false);setAiStatus('');}
 function edit(value:string){cancel();setQuery(value.slice(0,MAX_FORMULA_QUERY));setSearched(false);}
 async function aiSearch(){
  const input=formulaSearchInput(query);if(!request||!input||pending.current)return;
  const controller=new AbortController();pending.current=controller;setSearching(true);setAiStatus('');
  try{
   const result=await request(input,decodeFormulaMatch,controller.signal);
   if(pending.current!==controller||controller.signal.aborted)return;
   if(result.status==='ready'){
    if(result.value){go(result.value.page,result.value.id);setAiStatus('AI suggested '+result.value.name+' · page '+result.value.page+'. Check the original booklet page.');}
    else setAiStatus('No matching catalogue entry found. Try a different search.');
   }else if(result.status!=='cancelled')setAiStatus(result.status==='rate-limited'?'AI search is rate limited. Try again later.':'AI search is unavailable or returned an invalid entry. Try again.');
  }catch{if(pending.current===controller)setAiStatus('AI search could not be completed. Try again.');}
  finally{if(pending.current===controller){pending.current=null;setSearching(false);}}
 }
 function go(p:number,id=''){if(pages.includes(p)){setPage(p);setSelected(id);setError(false);}}
 return <section className={parity?"parity-landing parity-formula-book sl-stack":"study-panel sl-stack"} aria-label="Formula book">
 {parity&&<div className="sl-row">{!embedded&&<a href="/tools" className="subject-page-back">← Back to Tools</a>}<Button variant="ghost" aria-expanded={!contentsHidden} onClick={()=>setContentsHidden(value=>!value)}>{contentsHidden?'☰ Show contents list':'✕ Hide contents list'}</Button></div>}
 <p>Browse the existing Formulae and Tables booklet. Page numbering is preserved from the original archive.</p>
 <form className="sl-row" onSubmit={e=>{e.preventDefault();cancel();setSearched(true);const hit=searchFormula(query)[0];if(hit)go(hit.entry.page,hit.entry.id);}}>
 <div className="sl-grow"><TextInput label="Search formula or table" value={query} onChange={e=>edit(e.target.value)} onClear={()=>edit('')}/></div><Button type="submit">Search</Button></form>
 {searched&&<div className="sl-stack" role="status">{matches.length?<><p>Matching entries</p>{matches.slice(0,8).map(({entry:e})=><Button variant="outline" key={e.id} onClick={()=>go(e.page,e.id)}>{e.name} · page {e.page}</Button>)}</>:<><p>No local match.</p>{request&&query.trim()?<div className="sl-row"><Button disabled={searching} onClick={()=>void aiSearch()}>{searching?'Searching…':'Search with AI'}</Button>{searching&&<Button variant="outline" onClick={cancel}>Cancel AI search</Button>}</div>:<p>{query.trim()?'Sign in to use AI-assisted search.':'Enter a formula or table to search.'}</p>}{aiStatus&&<p>{aiStatus}</p>}</>}</div>}
 <div className={parity&&contentsHidden?"formula-layout toc-collapsed":"formula-layout"}>{(!parity||!contentsHidden)&&<aside className="sl-stack formula-toc"><h3>Contents</h3>{sections.map(s=><details key={s.id} className="sl-disclosure"><summary>{s.name}</summary><div className="sl-disclosure-body sl-stack">{entries.filter(e=>e.section===s.id).map(e=><Button size="sm" variant="ghost" key={e.id} aria-pressed={e.id===(parity?entry?.id:selected)} onClick={()=>go(e.page,e.id)}>{e.name}</Button>)}</div></details>)}</aside>}
 <div className="sl-stack"><div className="sl-card sl-stack"><h3>{entry?.name??'Formulae and Tables'}{entry&&entry.page!==page?' (continued)':''}</h3><span>Printed page {page} · {index+1} of {pages.length}</span><div className="sl-row"><Button variant="outline" disabled={index<=0} onClick={()=>go(pages[index-1]??page)}>Previous page</Button><Button variant="outline" disabled={index>=pages.length-1} onClick={()=>go(pages[index+1]??page)}>Next page</Button></div>
 <SelectField label="Printed page" options={pages.map(p=>({id:String(p),label:String(p)}))} value={String(page)} onChange={v=>go(Number(v))}/>
 <Slider label="Page zoom" min={75} max={200} step={25} value={zoom} onChange={setZoom} unit="%"/>
 </div><div className="formula-image-window">{pageImage(page)&&!error?<img src={pageImage(page)} alt={'Formulae and Tables, page '+page+' — '+(entry?.name??'')} style={{width:zoom+'%',maxWidth:'none'}} onError={()=>setError(true)}/>:<p role="status">Page image unavailable.</p>}</div>
 {pageImage(page)&&<a href={pageImage(page)} target="_blank" rel="noreferrer">Open page image</a>}</div></div>
 </section>;
}
