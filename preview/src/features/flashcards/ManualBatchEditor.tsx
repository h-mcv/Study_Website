import {useEffect,useRef,useState} from 'react';
import {NativeButton,NativeInput,NativeSelect,NativeTextArea} from '../../ui/native-controls';
import {manualFormats,manualRowError,maximumManualRows,readManualRows,type ManualRow,type ManualFormat} from './manual-batch.ts';
import {cardFormats} from './structured-card-editor.ts';
const fresh=():ManualRow=>({key:crypto.randomUUID(),format:'term',front:'',back:'',ordered:false});
type Existing=Omit<ManualRow,'key'> & {cardId:string};
type Props={restored?:Record<string,string>|undefined;persist:(fields:Record<string,string>)=>void;existing:Existing[];newDeck?:{subjects:readonly {id:string;name:string}[]}|undefined;busy:boolean;stale:boolean;save:(rows:ManualRow[],destination?:{subjectId:string;topic:string})=>Promise<boolean>;cancel:()=>void};
export function ManualBatchEditor({restored,persist,existing,newDeck,busy,stale,save,cancel}:Props){
 const [rows,setRows]=useState<ManualRow[]>(()=>readManualRows(restored?.manualRows??'')??(newDeck?[fresh()]:[]));
 const [subject,setSubject]=useState(restored?.subject??''),[topic,setTopic]=useState(restored?.topic??''),[selected,setSelected]=useState(''),[message,setMessage]=useState('');
 const write=useRef(persist);write.current=persist;
 useEffect(()=>{write.current({manualRows:JSON.stringify(rows),subject,topic});},[rows,subject,topic]);
 const available=existing.filter(c=>!rows.some(r=>r.cardId===c.cardId));
 const canSave=!stale&&rows.length>0&&!!readManualRows(JSON.stringify(rows))&&rows.every(r=>!manualRowError(r))&&(!newDeck||topic.trim()&&newDeck.subjects.some(s=>s.id===subject));
 function change(key:string,patch:Partial<ManualRow>){setRows(old=>old.map(r=>r.key===key?{...r,...patch}:r));}
 function move(index:number,step:number){setRows(old=>{const next=old.slice(),other=index+step;if(other<0||other>=next.length)return old;[next[index],next[other]]=[next[other]!,next[index]!];return next;});}
 return <section className="sl-stack" aria-label="Manual flashcard batch"><h3>{newDeck?'Create a deck with multiple cards':'Edit multiple cards'}</h3><p>Prepare up to 100 text, list, timeline or information cards (up to 1 MB per draft) and save them in one revision-guarded update. Graphs and music use the individual editor. Existing cards keep their order and identity. Removing a row from this form does not delete a saved card.</p>
 {stale&&<p role="alert">Your account revision changed. Export this form rather than overwriting newer work.</p>}
 <fieldset className="sl-stack" disabled={busy}>
 {newDeck&&<><label>Batch deck subject<NativeSelect value={subject} onChange={event=>setSubject(event.currentTarget.value)}><option value="">Choose subject</option>{newDeck.subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</NativeSelect></label><label>Batch deck name<NativeInput value={topic} maxLength={120} onChange={event=>setTopic(event.currentTarget.value)}/></label></>}
 {!newDeck&&<div className="sl-stack"><label>Existing card to edit<NativeSelect value={selected} onChange={event=>setSelected(event.currentTarget.value)}><option value="">Select a saved card</option>{available.map(c=><option key={c.cardId} value={c.cardId}>{c.front}</option>)}</NativeSelect></label><NativeButton type="button" disabled={!selected||rows.length>=maximumManualRows} onClick={()=>{const card=available.find(c=>c.cardId===selected);if(card){setRows(old=>[...old,{...card,key:crypto.randomUUID()}]);setSelected('');}}}>Add existing card to batch</NativeButton></div>}
 {rows.map((row,index)=><article className="sl-card sl-stack" key={row.key}><strong>Card {index+1}{row.cardId?' · existing':''}</strong><label>Format {index+1}<NativeSelect aria-label={'Batch format '+(index+1)} value={row.format} disabled={!!row.cardId} onChange={event=>change(row.key,{format:event.currentTarget.value as ManualFormat})}>{manualFormats.map(f=><option key={f} value={f}>{cardFormats[f]}</option>)}</NativeSelect></label><label>Prompt {index+1}<NativeTextArea aria-label={'Batch prompt '+(index+1)} value={row.front} rows={2} maxLength={2000} onChange={event=>change(row.key,{front:event.currentTarget.value})}/></label><label>Answer {index+1}<NativeTextArea aria-label={'Batch answer '+(index+1)} value={row.back} rows={4} maxLength={20000} onChange={event=>change(row.key,{back:event.currentTarget.value})}/></label>
 {row.format==='list'&&<label><NativeInput type="checkbox" checked={row.ordered} onChange={event=>change(row.key,{ordered:event.currentTarget.checked})}/> Keep list order</label>}
 {row.format==='timeline'&&<p className="sl-help">One date - event per line.</p>}{row.format==='info'&&<p className="sl-help">Use # headings, - points and indented subpoints.</p>}
 {manualRowError(row)&&<p className="sl-help">{manualRowError(row)}</p>}
 <div className="study-actions"><NativeButton type="button" aria-label={'Move batch row '+(index+1)+' up'} disabled={!index} onClick={()=>move(index,-1)}>↑</NativeButton><NativeButton type="button" aria-label={'Move batch row '+(index+1)+' down'} disabled={index===rows.length-1} onClick={()=>move(index,1)}>↓</NativeButton><NativeButton type="button" aria-label={'Remove batch row '+(index+1)} onClick={()=>{if(window.confirm('Remove this row from the draft? Saved cards will not be deleted.'))setRows(old=>old.filter(r=>r.key!==row.key));}}>Remove row</NativeButton></div></article>)}
 <NativeButton type="button" disabled={rows.length>=maximumManualRows} onClick={()=>setRows(old=>[...old,fresh()])}>Add manual card row</NativeButton>
 <NativeButton type="button" disabled={!canSave} onClick={()=>void save(rows,newDeck?{subjectId:subject,topic}:undefined).then(ok=>{if(!ok)setMessage('Save not confirmed. All draft rows are retained.');}).catch(()=>setMessage('Save not confirmed. All draft rows are retained.'))}>Save all manual cards</NativeButton>
 <NativeButton type="button" onClick={()=>{if(window.confirm('Discard this unfinished batch?'))cancel();}}>Cancel batch</NativeButton>
 </fieldset>{message&&<p role="status">{message}</p>}</section>;
}
