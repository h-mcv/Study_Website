import {Fragment,useCallback,useContext,useEffect,useId,useMemo,useRef,useState} from 'react';
import {NativeButton,NativeInput,NativeSelect,NativeTextArea} from '../../ui/native-controls';
import {manualFormats,manualRowError,maximumManualRows,readManualRows,readManualSections,type ManualRow,type ManualFormat,type ManualDeckEdit,type ManualSection} from './manual-batch.ts';
import {CreationDestination} from './creation-destination';
import {LegacyDialog} from '../../parity/LegacyDialog';
import {readNotebookImage} from '../classes/NotebookDocument';
import {NotebookDrawingSurface} from '../classes/NotebookDrawingSurface';
import {noteBoardSize,reviseNoteDrawing,restoreNoteShapes,type BoardRevision} from '../classes/note-board';
import '../classes/notebook.css';
import {LegacyBoardPreview} from './LegacyBoardPreview';
import {isRecord} from '../../data/legacy-snapshot';
import {boardSize} from './legacy-board';
import type {createStudyAiJson} from '../../data/study-ai-json';
import {generateSetWorkAnalysis} from './music-analysis';
import {MusicExtractRow,type ExtractServices} from './MusicExtractRow';
import {cardFormats} from './structured-card-editor.ts';
const fresh=():ManualRow=>({key:crypto.randomUUID(),format:'term',front:'',back:'',ordered:false});
const legacyFormats:Record<ManualFormat,string>={term:'📝 Term & definition',list:'📋 List (fill in the boxes)',timeline:'⏳ Timeline / sequence (reorder)',info:'📄 Info card (title + headings)',graph:'📈 Graph / diagram (whiteboard)','music-set-work':'🎼 Music set work','music-extract':'🎧 Music extract'};
const legacyPrompts:Record<Exclude<ManualFormat,'music-extract'>,string>={term:'Term / cover word',list:'List title, e.g. Factors of production',timeline:'e.g. Causes of the First World War',info:'Card title, e.g. Annelida',graph:'e.g. Draw a supply and demand graph showing a price floor','music-set-work':'Set work title'};
const legacyHints:Partial<Record<ManualFormat,string>>={list:'Tested with one box per item — you type each one from memory.',timeline:'Tested by putting the shuffled events back in order.',info:'# starts a heading, - adds a point, indent two spaces for a sub-point.',graph:'You draw the model answer on a whiteboard. In the test the student draws theirs and the AI compares the two.'};
type Existing=Omit<ManualRow,'key'> & {cardId:string;originalBoard?:unknown};
type Section=ManualSection&{subs?:readonly ManualSection[]};
const sectionKey=(sectionId='',subId='')=>JSON.stringify([sectionId,subId]);
type Props={extractServices?:ExtractServices|undefined;aiRequest?:ReturnType<typeof createStudyAiJson>;restored?:Record<string,string>|undefined;persist:(fields:Record<string,string>)=>void;existing:Existing[];newDeck?:{subjects:readonly {id:string;name:string}[];initialSubject?:string|undefined;topics?:readonly string[];existing?:boolean;conflict?:string|undefined}|undefined;legacyMode?:'create'|'edit'|undefined;editDeck?:{subjects:readonly {id:string;name:string}[];subjectId:string;topic:string;sections:readonly {id:string;name:string}[]}|undefined;busy:boolean;stale:boolean;save:(rows:ManualRow[],destination?:{subjectId:string;topic:string},edit?:ManualDeckEdit,sections?:ManualSection[])=>Promise<boolean>;cancel:()=>void;targetSections?:readonly Section[]|undefined};
export function ManualBatchEditor({restored,persist,existing,newDeck,busy,stale,save,cancel,legacyMode,editDeck,targetSections=[],aiRequest,extractServices}:Props){
 const [rows,setRows]=useState<ManualRow[]>(()=>readManualRows(restored?.manualRows??'')??(legacyMode==='edit'?existing.map(row=>({cardId:row.cardId,format:row.format,front:row.front,back:row.back,ordered:row.ordered,...(row.composer===undefined?{}:{composer:row.composer}),...(row.extract?{extract:row.extract}:{}),...(row.sourceNotes===undefined?{}:{sourceNotes:row.sourceNotes}),key:crypto.randomUUID(),...(row.sectionId===undefined?{}:{sectionId:row.sectionId}),...(row.subId===undefined?{}:{subId:row.subId})})):legacyMode==='create'?[fresh(),fresh(),fresh()]:newDeck?[fresh()]:[]));
 const destination=useContext(CreationDestination),topicId=useId();
 const [localSubject,changeSubject]=useState(restored?.subject??newDeck?.initialSubject??editDeck?.subjectId??''),[localTopic,changeTopic]=useState(restored?.topic??editDeck?.topic??''),[selected,setSelected]=useState(''),[message,setMessage]=useState('');
 const subject=destination?.subjectId??localSubject,topic=destination?.topic??localTopic;
 const setSubject=destination?.setSubject??changeSubject,setTopic=destination?.setTopic??changeTopic;
 const [mediaPending,setMediaPending]=useState<string[]>([]);
 const [drawing,setDrawing]=useState<string|null>(null);
 const [removed,setRemoved]=useState<string[]>(()=>existing.filter(card=>restored?.removedCards?.split('\n').includes(card.cardId)).map(card=>card.cardId));
 const [newSections,setNewSections]=useState<ManualSection[]>(()=>readManualSections(restored?.manualSections??'[]')??[]);
 const sections:Section[]=[...targetSections,...newSections];
 const placementOptions=[{label:'No section',sectionId:'',subId:''},...sections.flatMap(section=>[
   {label:section.name,sectionId:section.id,subId:''},
   ...(section.subs??[]).map(sub=>({label:section.name+' › '+sub.name,sectionId:section.id,subId:sub.id})),
 ])];
 const write=useRef(persist);write.current=persist;
 const fields=useMemo(()=>({manualRows:JSON.stringify(rows),subject,topic,
   ...(removed.length?{removedCards:removed.join('\n')}:{}),
   ...(newSections.length?{manualSections:JSON.stringify(newSections)}:{})
 }),[rows,subject,topic,removed,newSections]);
 const lastWrite=useRef(fields);
 useEffect(()=>{
  if(fields===lastWrite.current)return;
  lastWrite.current=fields;
  write.current(fields);
 },[fields]);
 const available=existing.filter(c=>!rows.some(r=>r.cardId===c.cardId));
 const rowsRef=useRef(rows);rowsRef.current=rows;
 const editorRoot=useRef<HTMLElement>(null),focusAdded=useRef<number|null>(null);
 useEffect(()=>{
  if(focusAdded.current===null)return;
  const index=focusAdded.current;focusAdded.current=null;
  editorRoot.current?.querySelectorAll('.fc-editor-card')[index]?.querySelector<HTMLInputElement>('input[data-fc-editor-field="front"]')?.focus();
 },[rows]);
 const selectedRows=legacyMode?rows.filter(row=>row.cardId||row.front.trim()||row.back.trim()||row.extract||row.additions?.length||row.boardShapes?.length):rows;
 const canSave=!newDeck?.conflict&&!mediaPending.length&&!stale&&selectedRows.length>0&&!!readManualRows(JSON.stringify(selectedRows))&&selectedRows.every(r=>!manualRowError(r))&&(!(newDeck??editDeck)||topic.trim()&&((newDeck??editDeck)?.subjects.some(s=>s.id===subject)||editDeck?.subjectId===subject));
 function change(key:string,patch:Partial<ManualRow>){setRows(old=>old.map(r=>r.key===key?{...r,...patch}:r));}
 function move(index:number,step:number){setRows(old=>{const next=old.slice(),other=index+step;if(other<0||other>=next.length)return old;[next[index],next[other]]=[next[other]!,next[index]!];return next;});}
 if (legacyMode) {
  function boardFor(row:ManualRow){return existing.find(card=>card.cardId===row.cardId)?.originalBoard;}
  const drawingRow=rows.find(row=>row.key===drawing);
  function insert(index:number,focus=true) {
   if(rows.length>=maximumManualRows||busy)return;
   if(focus)focusAdded.current=index;
   setRows(old => {
    if(old.length>=maximumManualRows)return old;
    const source=old[index-1]??old[index];
    const next:ManualRow={...fresh(),format:source?.format??'term',...(source?.sectionId===undefined?{}:{sectionId:source.sectionId}),...(source?.subId===undefined?{}:{subId:source.subId})};
    return [...old.slice(0,index),next,...old.slice(index)];
   });
  }
  const addButton=(index:number)=><div className="fc-editor-insert"><NativeButton type="button" className="button ghost icon" disabled={rows.length>=maximumManualRows} aria-label={index===rows.length?'Add a card at the end':'Insert a card here'} onClick={()=>insert(index)}>+</NativeButton></div>;
  const submit=()=>void save(selectedRows,newDeck?{subjectId:subject,topic}:undefined,editDeck?{remove:removed,topic,subjectId:subject}:undefined,newSections).then(ok=>{if(!ok)setMessage('Save not confirmed. All draft cards are retained.');}).catch(()=>setMessage('Save not confirmed. All draft cards are retained.'));
  return <section ref={editorRoot} aria-label={legacyMode==='edit'?'Edit deck cards':'Create flashcards manually'} onKeyDown={event=>{
   if(busy||event.defaultPrevented||rows.length>=maximumManualRows||!(event.target instanceof HTMLElement))return;
   const field=event.target.dataset.fcEditorField;
   if(!field)return;
   const addShortcut=event.key==='Enter'&&(event.metaKey||event.ctrlKey||event.altKey);
   const addOnTab=event.key==='Tab'&&!event.shiftKey&&!event.metaKey&&!event.ctrlKey&&!event.altKey&&field==='back'&&event.target.closest('.fc-editor-card')===editorRoot.current?.querySelectorAll('.fc-editor-card')[rows.length-1];
   if(addShortcut||addOnTab){event.preventDefault();insert(rows.length,true);}
  }}>
   {stale&&<p role="alert">Your account revision changed. Export this form before reopening it.</p>}
   <fieldset disabled={busy}>
    {editDeck&&<p className="small fc-edit-intro">Edit the deck and organise its cards in one place.</p>}
    {(newDeck??editDeck)&&<div className="fc-create-topic"><label className="field"><span>Subject</span><NativeSelect value={subject} onChange={event=>setSubject(event.currentTarget.value)}>{(!(newDeck??editDeck)?.subjects.length||editDeck&&!editDeck.subjects.some(row=>row.id===editDeck.subjectId))&&<option value="">Choose subject</option>}{(newDeck??editDeck)?.subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</NativeSelect></label><label className="field"><span>Deck name</span><NativeInput aria-label="Deck name" value={topic} list={newDeck?.topics?.length?topicId:undefined} placeholder="e.g. Cell Biology" maxLength={120} onChange={event=>setTopic(event.currentTarget.value)}/>{!!newDeck?.topics?.length&&<datalist id={topicId}>{newDeck.topics.map(name=><option key={name} value={name}/>)}</datalist>}</label></div>}
    {newDeck?.conflict&&<p role="status">{newDeck.conflict}</p>}
    {newDeck&&!newDeck.existing&&<label className="fc-check fc-new-private"><NativeInput type="checkbox" checked readOnly disabled/> 🔒 Keep this deck private</label>}
    <div className="fc-section-manager"><div><strong>Sections</strong><span className="small">Optional groups for organising this deck</span></div>
      <div className="fc-section-chips">{!sections.length&&<span className="small">No sections yet</span>}
        {sections.map(section=><span className="fc-section-chip" key={section.id}>{section.name}{newSections.includes(section)&&<NativeButton type="button" aria-label={'Remove '+section.name} onClick={()=>{setNewSections(old=>old.filter(item=>item.id!==section.id));setRows(old=>old.map(row=>row.sectionId===section.id?{...row,sectionId:'',subId:''}:row));}}>×</NativeButton>}</span>)}
        <NativeButton type="button" className="button ghost" onClick={()=>{const name=window.prompt('Section name');if(name?.trim()&&name.length<=100&&newSections.length<100)setNewSections(old=>[...old,{id:crypto.randomUUID(),name:name.trim()}]);}}>+ Add section</NativeButton>
      </div>
    </div>
    <div className="fc-editor-list">{rows.map((row,index)=><Fragment key={row.key}>
      {legacyMode==='edit'&&addButton(index)}
      <div className="topic-row fc-editor-card" onDragOver={event=>event.preventDefault()} onDrop={event=>{
        const key=event.dataTransfer.getData('application/x-studylc-flashcard-row');
        if(!key||key===row.key)return;
        setRows(old=>{const from=old.findIndex(item=>item.key===key),to=old.findIndex(item=>item.key===row.key);if(from<0||to<0)return old;const next=old.slice(),[moved]=next.splice(from,1);if(moved)next.splice(to,0,moved);return next;});
      }}>
       <div className="fc-editor-head" ><span className="fc-editor-number">{index+1}</span><NativeSelect aria-label={'Card '+(index+1)+' format'} value={row.format} disabled={!!row.cardId} onChange={event=>{const format=event.currentTarget.value as ManualFormat;setRows(old=>old.map(item=>item.key===row.key?{key:item.key,front:item.front,back:item.back,ordered:item.ordered,format,...(item.sectionId===undefined?{}:{sectionId:item.sectionId}),...(item.subId===undefined?{}:{subId:item.subId})}:item));}}>{manualFormats.filter(format=>format!=='music-extract'||extractServices||row.format==='music-extract').map(format=><option key={format} value={format}>{legacyFormats[format]}</option>)}</NativeSelect>
        {!!sections.length&&<NativeSelect aria-label="Section" value={sectionKey(row.sectionId,row.subId??existing.find(card=>card.cardId===row.cardId&&card.sectionId===row.sectionId)?.subId)} onChange={event=>{
         const destination=placementOptions.find(item=>sectionKey(item.sectionId,item.subId)===event.currentTarget.value);
         if(destination)change(row.key,{sectionId:destination.sectionId,subId:destination.subId});
        }}>{placementOptions.map(item=><option key={sectionKey(item.sectionId,item.subId)} value={sectionKey(item.sectionId,item.subId)}>{item.label}</option>)}</NativeSelect>}
        <span className="fc-editor-spacer"/>
        {legacyMode==='edit'&&<><NativeButton type="button" className="button ghost icon fc-editor-drag-handle" draggable aria-label="Drag to reorder" onDragStart={event=>{event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('application/x-studylc-flashcard-row',row.key);}}>⠿</NativeButton>
         <NativeButton type="button" className="button ghost icon" aria-label="Move up" disabled={!index} onClick={()=>move(index,-1)}>↑</NativeButton><NativeButton type="button" className="button ghost icon" aria-label="Move down" disabled={index===rows.length-1} onClick={()=>move(index,1)}>↓</NativeButton></>}
        <NativeButton type="button" className="button ghost danger icon" aria-label="Remove" onClick={()=>{if(row.cardId&&!window.confirm('Delete this card when you save the deck? Its previous study history will be retained.'))return;if(row.cardId)setRemoved(old=>[...old,row.cardId!]);setRows(old=>old.filter(item=>item.key!==row.key));}}>✕</NativeButton></div>
       {row.format==='music-extract'?<MusicExtractRow row={row} services={extractServices} change={patch=>change(row.key,patch)}
        pending={active=>setMediaPending(old=>active?[...old,row.key]:old.filter(key=>key!==row.key))}
        questions={drafts=>{
         const [first,...rest]=drafts;
         if(!first||rowsRef.current.length+rest.length>maximumManualRows)return false;
         setRows(old=>old.flatMap(item=>item.key!==row.key?[item]:[{...item,...first},...rest.map(draft=>{
          const {cardId,...source}=item;void cardId;
          return {...source,...draft,key:crypto.randomUUID()};
         })]));
         return true;
        }}/>:<>
       <NativeInput data-fc-editor-field="front" aria-label={'Card '+(index+1)+' prompt'} value={row.front} placeholder={legacyPrompts[row.format]} maxLength={2000} onChange={event=>change(row.key,{front:event.currentTarget.value})}/>
       {row.format==='music-set-work'&&<MusicSetWorkRow row={row} change={patch=>change(row.key,patch)} request={aiRequest}/>}
       {row.format==='graph'?<GraphRow board={boardFor(row)} row={row} open={()=>setDrawing(row.key)}/>:<NativeTextArea data-fc-editor-field="back" aria-label={'Card '+(index+1)+' answer'} value={row.back} placeholder={row.format==='music-set-work'?'Analysis · # headings, - points':row.format==='term'?'Definition':row.format==='list'?'One item per line\nLand\nLabour\nCapital\nEnterprise':row.format==='timeline'?'One event per line, in the CORRECT order. Add a date before a dash:\n1914 - Assassination of Franz Ferdinand\n1914 - Britain declares war':'# Heading\n- point\n  - sub-point\n- another point'} rows={row.format==='term'?2:4} maxLength={20000} onChange={event=>change(row.key,{back:event.currentTarget.value})}/>}
       </>}
       {legacyHints[row.format]&&<div className="small">{legacyHints[row.format]}</div>}
       {row.format==='list'&&<label className="small fc-check"><NativeInput type="checkbox" checked={row.ordered} onChange={event=>change(row.key,{ordered:event.currentTarget.checked})}/> Order matters (items must be typed in this order)</label>}
       {row.front.trim()&&row.back.trim()&&manualRowError(row)&&<p className="small">{manualRowError(row)}</p>}
      </div>
    </Fragment>)}{legacyMode==='edit'&&addButton(rows.length)}</div>
    {legacyMode==='create'&&<NativeButton type="button" className="button ghost fc-editor-add" disabled={rows.length>=maximumManualRows} onClick={()=>insert(rows.length)}>+ Add card</NativeButton>}
   </fieldset>
   <div className="fc-modal-foot"><NativeButton type="button" className="button ghost" disabled={busy} onClick={cancel}>Cancel</NativeButton><NativeButton type="button" className="button primary" disabled={!canSave||busy} onClick={submit}>{legacyMode==='edit'?'Save deck':'Save flashcards'}</NativeButton></div>
   {message&&<p role="status">{message}</p>}
   {drawingRow&&<GraphAnswerEditor row={drawingRow} board={boardFor(drawingRow)} close={()=>setDrawing(null)}
    save={(back,boardShapes)=>{change(drawingRow.key,{back,boardShapes,additions:[]});setDrawing(null);}}/>}
  </section>;
 }
 return <section className="sl-stack" aria-label="Manual flashcard batch"><h3>{newDeck?'Create a deck with multiple cards':'Edit multiple cards'}</h3><p>Prepare up to 100 text, list, timeline or information cards (up to 1 MB per draft) and save them in one revision-guarded update. Graphs and music use the individual editor. Existing cards keep their order and identity. Removing a row from this form does not delete a saved card.</p>
 {stale&&<p role="alert">Your account revision changed. Export this form rather than overwriting newer work.</p>}
 <fieldset className="sl-stack" disabled={busy}>
 {newDeck&&<><label>Batch deck subject<NativeSelect value={subject} onChange={event=>setSubject(event.currentTarget.value)}><option value="">Choose subject</option>{newDeck.subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</NativeSelect></label><label>Batch deck name<NativeInput value={topic} maxLength={120} onChange={event=>setTopic(event.currentTarget.value)}/></label></>}
 {!newDeck&&<div className="sl-stack"><label>Existing card to edit<NativeSelect value={selected} onChange={event=>setSelected(event.currentTarget.value)}><option value="">Select a saved card</option>{available.map(c=><option key={c.cardId} value={c.cardId}>{c.front}</option>)}</NativeSelect></label><NativeButton type="button" disabled={!selected||rows.length>=maximumManualRows} onClick={()=>{const card=available.find(c=>c.cardId===selected);if(card){setRows(old=>[...old,{...card,key:crypto.randomUUID()}]);setSelected('');}}}>Add existing card to batch</NativeButton></div>}
 {rows.map((row,index)=><article className="sl-card sl-stack" key={row.key}><strong>Card {index+1}{row.cardId?' · existing':''}</strong><label>Format {index+1}<NativeSelect aria-label={'Batch format '+(index+1)} value={row.format} disabled={!!row.cardId} onChange={event=>change(row.key,{format:event.currentTarget.value as ManualFormat})}>{manualFormats.filter(format=>format!=='graph'&&format!=='music-set-work'&&format!=='music-extract').map(f=><option key={f} value={f}>{cardFormats[f]}</option>)}</NativeSelect></label><label>Prompt {index+1}<NativeTextArea aria-label={'Batch prompt '+(index+1)} value={row.front} rows={2} maxLength={2000} onChange={event=>change(row.key,{front:event.currentTarget.value})}/></label><label>Answer {index+1}<NativeTextArea aria-label={'Batch answer '+(index+1)} value={row.back} rows={4} maxLength={20000} onChange={event=>change(row.key,{back:event.currentTarget.value})}/></label>
 {row.format==='list'&&<label><NativeInput type="checkbox" checked={row.ordered} onChange={event=>change(row.key,{ordered:event.currentTarget.checked})}/> Keep list order</label>}
 {row.format==='timeline'&&<p className="sl-help">One date - event per line.</p>}{row.format==='info'&&<p className="sl-help">Use # headings, - points and indented subpoints.</p>}
 {manualRowError(row)&&<p className="sl-help">{manualRowError(row)}</p>}
 <div className="study-actions"><NativeButton type="button" aria-label={'Move batch row '+(index+1)+' up'} disabled={!index} onClick={()=>move(index,-1)}>↑</NativeButton><NativeButton type="button" aria-label={'Move batch row '+(index+1)+' down'} disabled={index===rows.length-1} onClick={()=>move(index,1)}>↓</NativeButton><NativeButton type="button" aria-label={'Remove batch row '+(index+1)} onClick={()=>{if(window.confirm('Remove this row from the draft? Saved cards will not be deleted.'))setRows(old=>old.filter(r=>r.key!==row.key));}}>Remove row</NativeButton></div></article>)}
 <NativeButton type="button" disabled={rows.length>=maximumManualRows} onClick={()=>setRows(old=>[...old,fresh()])}>Add manual card row</NativeButton>
 <NativeButton type="button" disabled={!canSave} onClick={()=>void save(rows,newDeck?{subjectId:subject,topic}:undefined).then(ok=>{if(!ok)setMessage('Save not confirmed. All draft rows are retained.');}).catch(()=>setMessage('Save not confirmed. All draft rows are retained.'))}>Save all manual cards</NativeButton>
 <NativeButton type="button" onClick={()=>{if(window.confirm('Discard this unfinished batch?'))cancel();}}>Cancel batch</NativeButton>
 </fieldset>{message&&<p role="status">{message}</p>}</section>;
}

export function GraphRow({board,row,open}:{board:unknown;row:ManualRow;open:()=>void}){
 const original=isRecord(board)&&Array.isArray(board.shapes)?board.shapes:[];
 const shapes=row.boardShapes??[...original,...(row.additions??[])];
 return <>
  {shapes.length>0&&<div className="fc-graph-answer fc-graph-editor-preview"><div className="fc-wb"><LegacyBoardPreview board={{shapes}}/></div>
   {row.back.trim()?<div className="fc-graph-description">{row.back}</div>:<span className="small">No explanation added yet.</span>}</div>}
  <div><NativeButton type="button" className="button" onClick={open}>✏️ {shapes.length?'Edit the model answer and explanation':'Draw the model answer'}</NativeButton></div>
  <div className="small">{row.back.trim()?'Explanation will appear beside the graph.':'You can add an explanation beside the graph in the whiteboard.'}</div>
 </>;
}

export function GraphAnswerEditor({row,board,close,save}:{row:ManualRow;board:unknown;close:()=>void;save:(explanation:string,shapes:unknown[])=>void}){
 const original=isRecord(board)&&Array.isArray(board.shapes)?board:{shapes:[]};
 const initialShapes=row.boardShapes??[...original.shapes as unknown[],...(row.additions??[])];
 const [draft,setDraft]=useState<Record<string,unknown>>(()=>({...original,shapes:initialShapes}));
 const [explain,setExplain]=useState(Boolean(row.back)),[explanation,setExplanation]=useState(row.back);
 const [message,setMessage]=useState(''),[pending,setPending]=useState(false);
 const source=useRef<HTMLDivElement>(null),fileInput=useRef<HTMLInputElement>(null);
 const [reading,setReading]=useState(false);
 const saveShapes=useCallback(async (shapes:unknown[])=>{
  const next=restoreNoteShapes(original,shapes);
  if(!next){setMessage('This drawing change cannot be stored safely.');return false;}
  setMessage('');setDraft(next);return true;
 },[original]);
 async function revise(actions:BoardRevision[]){
  const next=reviseNoteDrawing(draft,actions);
  if(!next||!Array.isArray(next.shapes)){setMessage('This drawing change could not be applied.');return false;}
  return saveShapes(next.shapes);
 }
 const shapes=Array.isArray(draft.shapes)?draft.shapes:[];
 async function image(file:File){
  setReading(true);setMessage('');
  try{
   const {src,width,height}=await readNotebookImage(file,500_000),scale=Math.min(1,420/width,300/height);
   const w=Math.round(width*scale),h=Math.round(height*scale);
   await saveShapes([...shapes,{id:crypto.randomUUID(),t:'image',src,w,h,x:Math.round((boardSize.width-w)/2),y:Math.round((boardSize.height-h)/2),color:'#1f2937'}]);
  }catch(error){setMessage(error instanceof Error?error.message:'Could not open this image.');}
  finally{setReading(false);}
 }
 const dirty=JSON.stringify(shapes)!==JSON.stringify(initialShapes)||(explain?explanation:'')!==row.back;
 const cancel=()=>{if(!reading&&(!(dirty||pending)||window.confirm('Discard these changes to the model answer?')))close();};
 return <LegacyDialog label="Draw the model answer" close={cancel} fullScreen><section className="fc-graph-workspace">
  <header className="fc-modal-head"><h2>Draw the model answer</h2><div className="row">
   <NativeButton type="button" className="button ghost" disabled={pending||reading} onClick={()=>fileInput.current?.click()}>＋ Image</NativeButton>
   <NativeInput ref={fileInput} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden aria-label="Model answer image" onChange={event=>{
    const file=event.currentTarget.files?.[0];event.currentTarget.value='';if(file)void image(file);
   }}/>
   <NativeButton type="button" className="button ghost" disabled={reading} onClick={cancel}>Cancel</NativeButton>
   <NativeButton type="button" className="button primary" disabled={pending||reading} onClick={()=>save(explain?explanation:'',shapes)}>Done</NativeButton>
  </div></header>
  {message&&<p role="status">{message}</p>}
  <div className="fc-graph-workspace-body">
   <div className="notes-workspace fc-graph-canvas"><NotebookDrawingSurface board={draft} size={noteBoardSize(draft)??boardSize} grid={20} blocks={null}
    source={source} editable busy={reading} revise={revise} restore={saveShapes} onTextPending={setPending} ask={undefined} status={setMessage} blocked={false}/></div>
   <aside><label className="fc-check"><NativeInput type="checkbox" checked={explain} onChange={event=>setExplain(event.currentTarget.checked)}/> Add explanation beside the graph</label>
    <p className="small">This explanation appears beside the model diagram when the flashcard answer is shown.</p>
    {explain&&<NativeTextArea aria-label="Model answer explanation" rows={10} value={explanation} maxLength={3000} onChange={event=>setExplanation(event.currentTarget.value)}/>}
   </aside>
  </div>
 </section></LegacyDialog>;
}

function MusicSetWorkRow({row,change,request}:{row:ManualRow;change:(patch:Partial<ManualRow>)=>void;request:ReturnType<typeof createStudyAiJson>|undefined}){
 const controller=useRef<AbortController|null>(null),latest=useRef(row);
 latest.current=row;
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>()=>controller.current?.abort(),[]);
 async function generate(){
  if(!request||controller.current)return;
  if(row.back.trim()&&!window.confirm('Replace the current analysis with a new draft?'))return;
  const abort=new AbortController();controller.current=abort;setBusy(true);setMessage('');
  try{
   const result=await generateSetWorkAnalysis(request,{piece:row.front,composer:row.composer??'',sourceNotes:row.sourceNotes??''},abort.signal);
   if(abort.signal.aborted)return;
   if(row.front!==latest.current.front||row.composer!==latest.current.composer||row.sourceNotes!==latest.current.sourceNotes||row.back!==latest.current.back){
    setMessage('The card changed during generation. Existing edits were retained.');return;
   }
   if(result){change({back:result.analysis});setMessage('Set-work analysis generated. Check it before saving.');}
   else setMessage('The analysis service did not return usable music notes.');
  }catch{if(!abort.signal.aborted)setMessage('The music analysis service could not be reached.');}
  finally{if(controller.current===abort){controller.current=null;if(!abort.signal.aborted)setBusy(false);}}
 }
 return <div className="music-editor">
  <label className="field">Composer (optional)<NativeInput value={row.composer??''} maxLength={200} onChange={event=>change({composer:event.currentTarget.value})}/></label>
  <label className="field">Source notes (optional)<NativeTextArea rows={3} value={row.sourceNotes??''} maxLength={6000} onChange={event=>change({sourceNotes:event.currentTarget.value})}/></label>
  {request&&<NativeButton type="button" className="button" disabled={busy||!row.front.trim()} onClick={()=>void generate()}>{busy?'Generating analysis…':'✨ Generate analysis'}</NativeButton>}
  {message&&<p role="status">{message}</p>}
 </div>;
}
