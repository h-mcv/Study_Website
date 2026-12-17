import {useContext,useEffect,useRef,useState} from 'react';
import {NativeButton,NativeInput,NativeSelect,NativeTextArea} from '../../ui/native-controls';
import {CreationDestination} from './creation-destination';
import {defaultQuizletOptions,parseQuizletPaste,readQuizletPdf,readReviewedPairs,readQuizletOptions,validQuizletPair,type QuizletOptions,type ReviewedPair} from './quizlet-import.ts';
import type {PastedCard} from './paste-cards.ts';
type Props={legacy?:boolean;restored?:Record<string,string>|undefined;persist:(fields:Record<string,string>)=>void;sections:{label:string;sectionId:string;subId:string}[];busy:boolean;newDeck?:{subjects:readonly {id:string;name:string}[];initialSubject?:string|undefined}|undefined;save:(cards:PastedCard[],section:number,destination?:{subjectId:string;topic:string})=>Promise<boolean>;cancel:()=>void};
export function QuizletImport({legacy=false,restored,persist,sections,busy,save,cancel,newDeck}:Props){
 const [text,setText]=useState(restored?.pairs??'');
 const [options,setOptions]=useState<QuizletOptions>(()=>readQuizletOptions(restored?.quizletOptions??'')??defaultQuizletOptions);
 const [cards,setCards]=useState<ReviewedPair[]>(()=>readReviewedPairs(restored?.quizletReview??'[]')??[]);
 const destination=useContext(CreationDestination);
 const [localSubject,changeSubject]=useState(restored?.subject??newDeck?.initialSubject??''),[localTopic,changeTopic]=useState(restored?.topic??'');
 const subject=destination?.subjectId??localSubject,topic=destination?.topic??localTopic;
 const setSubject=destination?.setSubject??changeSubject,setTopic=destination?.setTopic??changeTopic;
 const [section,setSection]=useState(restored?.section??'0'),[notice,setNotice]=useState(restored?.quizletNotice??''),[message,setMessage]=useState(''),[loading,setLoading]=useState(false);
 const [sourceTab,setSourceTab]=useState<'paste'|'pdf'>(restored?.quizletTab==='pdf'?'pdf':'paste'),[swapPdf,setSwapPdf]=useState(restored?.quizletSwap==='true');
 const pdfInput=useRef<HTMLInputElement>(null);
 const pending=useRef<AbortController|null>(null),write=useRef(persist);write.current=persist;
 useEffect(()=>()=>pending.current?.abort(),[]);
 useEffect(()=>{write.current({pairs:text,quizletOptions:JSON.stringify(options),quizletReview:JSON.stringify(cards),section,subject,topic,quizletNotice:notice,quizletTab:sourceTab,quizletSwap:String(swapPdf)});},[text,options,cards,section,subject,topic,notice,sourceTab,swapPdf]);
 function option<K extends keyof QuizletOptions>(key:K,value:QuizletOptions[K]){setOptions(old=>({...old,[key]:value}));}
 const parsed=parseQuizletPaste(text,options),selected=cards.filter(row=>row.include);
 function review(rows:PastedCard[],notice:string){setCards(rows.map(row=>({...row,include:true})));setNotice(notice);setMessage('');}
 async function pdf(file:File){
  if(pending.current||busy||cards.length)return;
  if(file.size>16*1024*1024){setMessage('Choose a PDF up to 16 MB.');return;}
  const controller=new AbortController();pending.current=controller;setLoading(true);setMessage('');
  try{
   const data=new Uint8Array(await file.arrayBuffer());if(controller.signal.aborted)return;
   const result=await readQuizletPdf(data,controller.signal);
   if(controller.signal.aborted)return;
   if(result.tooLarge||!result.cards.length){setMessage('No usable table, or more than 200 rows. Choose a smaller Quizlet table PDF.');return;}
   review(swapPdf&&legacy?result.cards.map(row=>({front:row.back,back:row.front})):result.cards,'Review every extracted pair. '+result.skipped.length+' incomplete rows skipped.'+(result.unreadable.length?' Unreadable pages: '+result.unreadable.join(', ')+'.':''));
  }catch(e){if(!controller.signal.aborted)setMessage(e instanceof Error?e.message:'PDF could not be read.');}
  finally{if(pending.current===controller){pending.current=null;setLoading(false);}}
 }
 function change(i:number,patch:Partial<ReviewedPair>){setCards(old=>old.map((row,index)=>index===i?{...row,...patch}:row));}
 const valid=!!selected.length&&!selected.some(row=>!validQuizletPair(row))&&(newDeck?!!topic.trim()&&newDeck.subjects.some(s=>s.id===subject):!!sections[Number(section)]);
 const savePairs=()=>void save(selected.map(({front,back})=>({front,back})),Number(section),newDeck?{subjectId:subject,topic}:undefined).then(ok=>{if(!ok)setMessage('Save not confirmed. Your reviewed pairs are retained.');}).catch(()=>setMessage('Save not confirmed. Your reviewed pairs are retained.'));
 const back=()=>{if(window.confirm('Discard reviewed pairs and return to the source?')){setCards([]);setNotice('');setMessage('');}};
 const swap=()=>{if(cards.some(row=>row.back.length>2000)){setMessage('A definition is too long to become a term. Shorten it before swapping.');return;}setCards(old=>old.map(row=>({...row,front:row.back,back:row.front})));};
 if(legacy)return <section aria-label="Quizlet import" className="fc-quizlet">
 <fieldset disabled={busy||loading}>
 {!cards.length?<>{newDeck&&<div className="fc-create-topic"><label className="field">Subject<NativeSelect value={subject} onChange={event=>setSubject(event.currentTarget.value)}><option value="">Choose a subject</option>{newDeck.subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</NativeSelect></label><label className="field">Deck name<NativeInput value={topic} placeholder="e.g. Cell Biology" maxLength={120} onChange={event=>setTopic(event.currentTarget.value)}/></label></div>}
 <div className="row fc-quizlet-tabs"><NativeButton type="button" className={'button '+(sourceTab==='paste'?'primary':'ghost')} aria-pressed={sourceTab==='paste'} onClick={()=>setSourceTab('paste')}>📋 Paste text</NativeButton><NativeButton type="button" className={'button '+(sourceTab==='pdf'?'primary':'ghost')} aria-pressed={sourceTab==='pdf'} onClick={()=>setSourceTab('pdf')}>📄 Upload a PDF</NativeButton></div>
 {sourceTab==='paste'?<>
 <p className="small">On Quizlet, open <em>your own</em> set → <strong>⋯ → Export</strong>, copy the text, and paste it below. Pick the same separators you chose on Quizlet (the defaults match Quizlet's).</p>
 <div className="fc-quizlet-separators">
 <div className="field"><label>Between term and definition</label><div className="row" role="group" aria-label="Between term and definition">{(['tab','comma','custom','auto'] as const).map(id=><NativeButton key={id} type="button" className={'button '+(options.termSep===id?'primary':'ghost')} aria-pressed={options.termSep===id} onClick={()=>option('termSep',id)}>{{tab:'Tab',comma:'Comma',custom:'Custom',auto:'Auto-detect'}[id]}</NativeButton>)}</div>{options.termSep==='custom'&&<NativeInput aria-label="Custom term separator" placeholder="e.g. -" value={options.termCustom} maxLength={100} onChange={event=>option('termCustom',event.currentTarget.value)}/>}</div>
 <div className="field"><label>Between rows</label><div className="row" role="group" aria-label="Between rows">{(['newline','semicolon','custom'] as const).map(id=><NativeButton key={id} type="button" className={'button '+(options.rowSep===id?'primary':'ghost')} aria-pressed={options.rowSep===id} onClick={()=>option('rowSep',id)}>{{newline:'New line',semicolon:'Semicolon',custom:'Custom'}[id]}</NativeButton>)}</div>{options.rowSep==='custom'&&<NativeInput aria-label="Custom row separator" placeholder="Custom separator" value={options.rowCustom} maxLength={100} onChange={event=>option('rowCustom',event.currentTarget.value)}/>}</div>
 </div>
 <label className="fc-check"><NativeInput type="checkbox" checked={options.joinOrphans} onChange={event=>option('joinOrphans',event.currentTarget.checked)}/> Join lines that have no separator onto the card above (for definitions that run over several lines)</label>
 <NativeTextArea className="fc-quizlet-paste" aria-label="Quizlet export text" placeholder={'Mitochondria\tThe powerhouse of the cell\nNucleus\tControl centre of the cell'} value={text} maxLength={1000000} rows={6} onChange={event=>setText(event.currentTarget.value)}/>
 <p className="small">{parsed.cards.length?<>Found <strong>{parsed.cards.length}</strong> card{parsed.cards.length===1?'':'s'}{parsed.invalid.length?' · Check rows '+parsed.invalid.slice(0,20).join(', '):''}. First: <em>{parsed.cards[0]?.front}</em> → {parsed.cards[0]?.back.slice(0,60)}</>:text?'No cards found yet — check the separators above.':'Paste your cards above.'}{parsed.tooLarge?' · Import at most 200 pairs':''}</p>
 </>:<>
 <div className="alert fc-quizlet-pdf-help"><strong>Importing someone else's set?</strong> Quizlet only gives the text export to the set's owner, so use Quizlet's print option instead:<ol><li>Open the set on Quizlet → <strong>⋯ (More) → Print</strong>.</li><li><strong>Choose a layout:</strong> table.</li><li>Leave <strong>Flip terms and definitions</strong> and <strong>Print images</strong> un-ticked.</li><li>Choose <strong>Save as PDF</strong> and upload that PDF here.</li></ol></div>
 <NativeInput ref={pdfInput} hidden aria-label="Quizlet table PDF" type="file" accept="application/pdf" onChange={event=>{const file=event.currentTarget.files?.[0];event.currentTarget.value='';if(file)void pdf(file);}}/>
 <NativeButton type="button" className="button primary" onClick={()=>pdfInput.current?.click()} disabled={loading}>{loading?'Reading PDF…':'📄 Choose the PDF'}</NativeButton>
 <label className="fc-check"><NativeInput type="checkbox" checked={swapPdf} onChange={event=>setSwapPdf(event.currentTarget.checked)}/> I ticked "Flip terms and definitions" (swap them back)</label>
 <p className="small">It's read straight from the PDF's text, so no AI is used and nothing is invented. If your PDF is a scan or photo, use the photo option instead.</p>
 </>}
 </>:<>
 {notice&&<div className="alert">{notice}</div>}
 <div className="row fc-quizlet-review-head"><p className="small">Untick or edit anything that's wrong, then add them.</p><NativeButton type="button" className="button ghost" onClick={swap}>⇄ Swap terms and definitions</NativeButton></div>
 <div className="list fc-generated-review">{cards.map((card,i)=><div className="topic-row" key={i}><NativeInput type="checkbox" aria-label={'Include pair '+(i+1)} checked={card.include} onChange={event=>change(i,{include:event.currentTarget.checked})}/><div><NativeInput aria-label={'Term '+(i+1)} value={card.front} maxLength={2000} onChange={event=>change(i,{front:event.currentTarget.value})}/><NativeTextArea aria-label={'Definition '+(i+1)} value={card.back} maxLength={20000} rows={2} onChange={event=>change(i,{back:event.currentTarget.value})}/>{card.include&&!validQuizletPair(card)&&<p className="small">Complete both fields.</p>}</div></div>)}</div>
 {!newDeck&&<label className="field">Import into section<NativeSelect value={section} onChange={event=>setSection(event.currentTarget.value)}>{sections.map((s,i)=><option key={i} value={i}>{s.label}</option>)}</NativeSelect></label>}
 {newDeck&&(!topic.trim()||!newDeck.subjects.some(s=>s.id===subject))&&<div className="fc-create-topic"><label className="field">Subject<NativeSelect value={subject} onChange={event=>setSubject(event.currentTarget.value)}><option value="">Choose a subject</option>{newDeck.subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</NativeSelect></label><label className="field">Deck name<NativeInput value={topic} maxLength={120} onChange={event=>setTopic(event.currentTarget.value)}/></label></div>}
 </>}
 <div className="fc-modal-foot">{cards.length?<><NativeButton type="button" className="button ghost" onClick={back}>Back</NativeButton><NativeButton type="button" className="button primary" disabled={!valid} onClick={savePairs}>Add ticked cards</NativeButton></>:<><NativeButton type="button" className="button ghost" onClick={cancel}>Cancel</NativeButton>{sourceTab==='paste'&&<NativeButton type="button" className="button primary" disabled={!parsed.cards.length||parsed.invalid.length>0||parsed.tooLarge} onClick={()=>review(parsed.cards,'Review each pair before saving.')}>Review {parsed.cards.length||''} card{parsed.cards.length===1?'':'s'}</NativeButton>}</>}</div>
 </fieldset>{loading&&<p role="status">Reading PDF locally…</p>}{message&&<p role="status">{message}</p>}</section>;
 return <section aria-label="Quizlet import" className="sl-stack"><h3>Import your Quizlet set</h3><p>Export your own set using matching separators, or print it in table layout and save as PDF. Import is local; no account credentials, AI or remote Quizlet scraping are used.</p>
 <fieldset className="sl-stack" disabled={busy||loading}>
 {newDeck&&<><label>{destination?'Subject':'New deck subject'}<NativeSelect value={subject} onChange={event=>setSubject(event.currentTarget.value)}><option value="">Choose a subject</option>{newDeck.subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</NativeSelect></label><label>{destination?'Deck name':'New deck name'}<NativeInput value={topic} maxLength={120} onChange={event=>setTopic(event.currentTarget.value)}/></label></>}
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
 {cards.length>0&&<><p>{selected.length} selected of {cards.length}</p><NativeButton type="button" onClick={()=>{if(cards.some(row=>row.back.length>2000)){setMessage('A definition is too long to become a term. Shorten it before swapping.');return;}setCards(old=>old.map(row=>({...row,front:row.back,back:row.front})));}}>Swap terms and definitions</NativeButton>
  {cards.map((card,i)=><div className="sl-card sl-stack" key={i}><label><NativeInput type="checkbox" aria-label={'Include pair '+(i+1)} checked={card.include} onChange={event=>change(i,{include:event.currentTarget.checked})}/> Include pair {i+1}</label><label>Term {i+1}<NativeTextArea aria-label={'Term '+(i+1)} value={card.front} maxLength={2000} onChange={event=>change(i,{front:event.currentTarget.value})}/></label><label>Definition {i+1}<NativeTextArea aria-label={'Definition '+(i+1)} value={card.back} maxLength={20000} onChange={event=>change(i,{back:event.currentTarget.value})}/></label>{card.include&&!validQuizletPair(card)&&<p>Complete both fields.</p>}</div>)}
  {!newDeck&&<label>Import into section<NativeSelect value={section} onChange={event=>setSection(event.currentTarget.value)}>{sections.map((s,i)=><option key={i} value={i}>{s.label}</option>)}</NativeSelect></label>}
  <NativeButton type="button" disabled={!selected.length||selected.some(row=>!validQuizletPair(row))||(newDeck?!topic.trim()||!newDeck.subjects.some(s=>s.id===subject):!sections[Number(section)])} onClick={()=>void save(selected.map(({front,back})=>({front,back})),Number(section),newDeck?{subjectId:subject,topic}:undefined).then(ok=>{if(!ok)setMessage('Save not confirmed. Your reviewed pairs are retained.');}).catch(()=>setMessage('Save not confirmed. Your reviewed pairs are retained.'))}>Save selected imported pairs</NativeButton>
  <NativeButton type="button" onClick={()=>{if(window.confirm('Discard reviewed pairs and return to the source?')){setCards([]);setNotice('');setMessage('');}}}>Return to source</NativeButton>
 </>}
 <NativeButton type="button" onClick={()=>{if(window.confirm('Discard this unfinished import?'))cancel();}}>Cancel import</NativeButton>
 </fieldset>{loading&&<><p role="status">Reading PDF locally…</p><NativeButton type="button" onClick={()=>{pending.current?.abort();pending.current=null;setLoading(false);setMessage('PDF reading cancelled.');}}>Cancel PDF reading</NativeButton></>}{notice&&<p>{notice}</p>}{message&&<p role="status">{message}</p>}</section>;
}
