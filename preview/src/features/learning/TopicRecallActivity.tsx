import {useEffect,useState} from 'react';
import {NativeButton,NativeTextArea} from '../../ui/native-controls';
/** A local active-recall workspace for legacy topics without a reviewed question
 * bank. It does not assert correctness or save inferred mastery. */
export function TopicRecallActivity({topic,onExitWarning}:{topic:string;onExitWarning:(warning:string|undefined)=>void}){
 const [response,setResponse]=useState(''),[checked,setChecked]=useState(false);
 const dirty=!!response.trim()&&!checked;
 useEffect(()=>{onExitWarning(dirty?'Your unsaved recall notes will be lost if you leave this activity. Continue?':undefined);return()=>onExitWarning(undefined);},[dirty,onExitWarning]);
 return <section className="sl-stack study-topic-recall" aria-label="Topic recall">
  <h4>Recall what you know</h4><p>Without your notes, explain {topic} in your own words. Include key facts, examples and any formulas you remember.</p>
  <label>Your recall notes<NativeTextArea rows={8} maxLength={10000} value={response} onChange={e=>{setResponse(e.currentTarget.value);setChecked(false);}}/></label>
  {!checked?<NativeButton unstyled type="button" className="button primary" disabled={!response.trim()} onClick={()=>setChecked(true)}>Compare with my notes</NativeButton>:<div className="study-recall-feedback"><strong>Check your recall against your class notes.</strong><p>Identify anything missing or incorrect, then retrieve the corrected explanation again without looking. This is a self-check, not an automatic mark.</p><NativeButton unstyled type="button" className="button" onClick={()=>{setResponse('');setChecked(false);}}>Try again</NativeButton></div>}
 </section>;
}
