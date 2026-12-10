import {useState} from 'react';
import {adminPatchKeys,reviewAdminPatch,validAdminRevision,type ReviewedAdminPatch} from '../../data/admin-state-patch';
import {isRecord} from '../../data/legacy-snapshot';
import {NativeButton,NativeInput,NativeSelect,NativeTextArea} from '../../ui/native-controls';

export function AdminStateEditor({state,revision,target,busy,onSave}:{state:unknown;revision:unknown;target:string;busy:boolean;onSave:(review:ReviewedAdminPatch)=>void}){
 const keys=adminPatchKeys(state);
 const [key,setKey]=useState(''),[text,setText]=useState(''),[review,setReview]=useState<ReviewedAdminPatch|null>(null),[confirmation,setConfirmation]=useState(''),[error,setError]=useState('');
 if(!isRecord(state)||!validAdminRevision(revision)||!keys.length)return <p>There is no verified saved state to edit.</p>;
 function choose(value:string){
  setKey(value);setText(value&&isRecord(state)?JSON.stringify(state[value],null,2)??'':'');setReview(null);setConfirmation('');setError('');
 }
 function prepare(){
  const result=reviewAdminPatch(state,revision,key,text);
  if(result.status==='ready'){setReview(result.review);setError('');setConfirmation('');}
  else {setReview(null);setError(result.message);}
 }
 return <section className="study-panel sl-stack" aria-label="Verified study state editor">
  <h4>Edit one saved study field</h4><p>Changes apply only to the reviewed revision. A history backup is created automatically in the same transaction. Other fields are retained.</p>
  <label>Study field<NativeSelect aria-label="Study field" value={key} onChange={event=>choose(event.target.value)} disabled={busy}><option value="">Choose an existing field</option>{keys.map(name=><option key={name} value={name}>{name}</option>)}</NativeSelect></label>
  {key&&<><label>Proposed field JSON<NativeTextArea rows={8} value={text} onChange={event=>{setText(event.target.value);setReview(null);setConfirmation('');setError('');}} disabled={busy} maxLength={1_000_000}/></label>
  <NativeButton type="button" disabled={busy} onClick={prepare}>Review field edit</NativeButton></>}
  {error&&<p role="status">{error}</p>}
  {review&&<section aria-label="Review study field change" className="sl-stack"><p>Saved revision: {review.revision}</p><div className="app-tool-grid"><div><h5>Before</h5><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxHeight:'20rem',overflow:'auto'}}>{review.before}</pre></div><div><h5>After</h5><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxHeight:'20rem',overflow:'auto'}}>{review.after}</pre></div></div>
  <label>Confirm target account email or ID<NativeInput value={confirmation} onChange={event=>setConfirmation(event.target.value)} autoComplete="off" disabled={busy}/></label>
  <NativeButton type="button" disabled={busy||confirmation!==target} onClick={()=>onSave(review)}>Save reviewed field with backup</NativeButton></section>}
 </section>;
}
