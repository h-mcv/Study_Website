import {useEffect,useRef,useState} from 'react';
import {NativeButton,NativeInput,NativeSelect,NativeTextArea} from '../../ui/native-controls';
import {defaultQuizletOptions,parseQuizletPaste,readQuizletPdf,readReviewedPairs,validQuizletPair,type QuizletOptions,type ReviewedPair} from './quizlet-import.ts';
import type {PastedCard} from './paste-cards.ts';
type Props={restored?:Record<string,string>|undefined;persist:(fields:Record<string,string>)=>void;sections:{label:string;sectionId:string;subId:string}[];busy:boolean;save:(cards:PastedCard[],section:number)=>Promise<boolean>;cancel:()=>void};
export function QuizletImport({restored,persist,sections,busy,save,cancel}:Props){
 const [text,setText]=useState(restored?.pairs??'');
 const [options,setOptions]=useState<QuizletOptions>(()=>{try{return {...defaultQuizletOptions,...JSON.parse(restored?.quizletOptions??'{}')};}catch{return defaultQuizletOptions;}});
 const [cards,setCards]=useState<ReviewedPair[]>(()=>readReviewedPairs(restored?.quizletReview??'[]')??[]);
 const [section,setSection]=useState(restored?.section??'0'),[message,setMessage]=useState(''),[loading,setLoading]=useState(false);
 const pending=useRef<AbortController|null>(null),write=useRef(persist);write.current=persist;
 useEffect(()=>()=>pending.current?.abort(),[]);
 useEffect(()=>{write.current({pairs:text,quizletOptions:JSON.stringify(options),quizletReview:JSON.stringify(cards),section});},[text,options,cards,section]);
 function option<K extends keyof QuizletOptions>(key:K,value:QuizletOptions[K]){setOptions(old=>({...old,[key]:value}));}
 const parsed=parseQuizletPaste(text,options),selected=cards.filter(row=>row.include);
 function review(rows:PastedCard[],notice:string){setCards(rows.map(row=>({...row,include:true})));setMessage(notice);}
 async function pdf(file:File){
  if(pending.current||busy||cards.length)return;
  if(file.size>16*1024*1024){setMessage('Choose a PDF up to 16 MB.');return;}
  const controller=new AbortController();pending.current=controller;setLoading(true);setMessage('');
  try{
   const data=new Uint8Array(await file.arrayBuffer());if(controller.signal.aborted)return;
   const result=await readQuizletPdf(data,controller.signal);
   if(controller.signal.aborted)return;
   if(result.tooLarge||!result.cards.length){setMessage('No usable table, or more than 200 rows. Choose a smaller Quizlet table PDF.');return;}
   review(result.cards,'Review every extracted pair. '+result.skipped.length+' incomplete rows skipped.'+(result.unreadable.length?' Unreadable pages: '+result.unreadable.join(', ')+'.':''));
  }catch(e){if(!controller.signal.aborted)setMessage(e instanceof Error?e.message:'PDF could not be read.');}
  finally{if(pending.current===controller){pending.current=null;setLoading(false);}}
 }
 function change(i:number,patch:Partial<ReviewedPair>){setCards(old=>old.map((row,index)=>index===i?{...row,...patch}:row));}
 return <section aria-label="Quizlet import" className="sl-stack"><h3>Import your Quizlet set</h3><p>Export your own set using matching separators, or print it in table layout and save as PDF. Import is local; no account credentials, AI or remote Quizlet scraping are used.</p>
 <fieldset className="sl-stack" disabled={busy||loading}>
 {!cards.length&&<>
  <label>Between term and definition<NativeSelect value={options.termSep} onChange={event=>option('termSep',event.currentTarget.value as QuizletOptions['termSep'])}><option value="tab">Tab</option><option value="comma">Comma</option><option value="custom">Custom</option><option value="auto">Auto-detect</option></NativeSelect></label>
  {options.termSep==='custom'&&<label>Custom term separator<NativeInput value={options.termCustom} maxLength={100} onChange={event=>option('termCustom',event.currentTarget.value)}/></label>}
  <label>Between rows<NativeSelect value={options.rowSep} onChange={event=>option('rowSep',event.currentTarget.value as QuizletOptions['rowSep'])}><option value="newline">New line</option><option value="semicolon">Semicolon</option><option value="custom">Custom</option></NativeSelect></label>
  {options.rowSep==='custom'&&<label>Custom row separator<NativeInput value={options.rowCustom} maxLength={100} onChange={event=>option('rowCustom',event.currentTarget.value)}/></label>}
  <label><NativeInput type="checkbox" checked={options.joinOrphans} onChange={event=>option('joinOrphans',event.currentTarget.checked)}/> Join wrapped definition lines</label>
  <label>Quizlet export text<NativeTextArea value={text} maxLength={1000000} rows={6} onChange={event=>setText(event.currentTarget.value)}/></label>
  <p>{parsed.cards.length} pairs found{parsed.invalid.length?' · Check rows '+parsed.invalid.slice(0,20).join(', '):''}{parsed.tooLarge?' · Import at most 200 pairs':''}</p>
  <NativeButton type="button" disabled={!parsed.cards.length||parsed.invalid.length>0||parsed.tooLarge} onClick={()=>review(parsed.cards,'Review each pair before saving.')}>Review imported pairs</NativeButton>
  <label>Quizlet table PDF<NativeInput type="file" accept="application/pdf" onChange={event=>{const file=event.currentTarget.files?.[0];event.currentTarget.value='';if(file)void pdf(file);}}/></label>
 </>}
 {cards.length>0&&<><p>{selected.length} selected of {cards.length}</p><NativeButton type="button" onClick={()=>setCards(old=>old.map(row=>({...row,front:row.back,back:row.front})))}>Swap terms and definitions</NativeButton>
  {cards.map((card,i)=><div className="sl-card sl-stack" key={i}><label><NativeInput type="checkbox" checked={card.include} onChange={event=>change(i,{include:event.currentTarget.checked})}/> Include pair {i+1}</label><label>Term {i+1}<NativeTextArea value={card.front} maxLength={2000} onChange={event=>change(i,{front:event.currentTarget.value})}/></label><label>Definition {i+1}<NativeTextArea value={card.back} maxLength={20000} onChange={event=>change(i,{back:event.currentTarget.value})}/></label>{card.include&&!validQuizletPair(card)&&<p>Complete both fields.</p>}</div>)}
  <label>Import into section<NativeSelect value={section} onChange={event=>setSection(event.currentTarget.value)}>{sections.map((s,i)=><option key={i} value={i}>{s.label}</option>)}</NativeSelect></label>
  <NativeButton type="button" disabled={!selected.length||selected.some(row=>!validQuizletPair(row))||!sections[Number(section)]} onClick={()=>void save(selected.map(({front,back})=>({front,back})),Number(section)).then(ok=>{if(!ok)setMessage('Save not confirmed. Your reviewed pairs are retained.');}).catch(()=>setMessage('Save not confirmed. Your reviewed pairs are retained.'))}>Save selected imported pairs</NativeButton>
  <NativeButton type="button" onClick={()=>{if(window.confirm('Discard reviewed pairs and return to the source?')){setCards([]);setMessage('');}}}>Return to source</NativeButton>
 </>}
 <NativeButton type="button" onClick={()=>{if(window.confirm('Discard this unfinished import?'))cancel();}}>Cancel import</NativeButton>
 </fieldset>{loading&&<><p role="status">Reading PDF locally…</p><NativeButton type="button" onClick={()=>{pending.current?.abort();pending.current=null;setLoading(false);setMessage('PDF reading cancelled.');}}>Cancel PDF reading</NativeButton></>}{message&&<p role="status">{message}</p>}</section>;
}
