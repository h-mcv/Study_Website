import {useState} from 'react';
import {Button,SelectField} from '../../ui/controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {type CourseSpec} from '../classes/course-catalogue.ts';
import {type CachedCourseSpec} from '../classes/course-progress.ts';
import {type ComponentEvidence} from './curriculum-evidence.ts';
import {readPrerequisites,assessPrerequisites,type PrerequisiteCommand} from './prerequisites.ts';
export function PrerequisiteEditor({snapshot,subjectId,spec,record,components,save}:{snapshot:LegacyStudySnapshot;subjectId:string;spec:CourseSpec;record:CachedCourseSpec;components:ReadonlyMap<string,ComponentEvidence>|undefined;save:((command:PrerequisiteCommand)=>Promise<boolean>)|undefined}){
 const [before,setBefore]=useState(''),[after,setAfter]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const edges=readPrerequisites(snapshot,subjectId,spec);
 const objectives=record.outcomes.flatMap(outcome=>outcome.flashcardSuitability==='non_flashcard'?[]:outcome.subObjectives.filter(o=>o.dimension!=='practical'&&o.flashcardSuitability!=='non_flashcard'));
 const labels=new Map(objectives.map(o=>[o.id,o.text]));
 const options=[{id:'',label:'Choose an objective'},...objectives.map(o=>({id:o.id,label:o.text}))];
 async function change(a:string,b:string,remove=false){
  if(!save||busy||a===b||!a||!b)return;
  setBusy(true);setMessage('');
  try{
   if(await save({kind:'learning-prerequisite',subjectId,specId:spec.id,specSha:spec.sha,before:a,after:b,remove})){setMessage(remove?'Relationship removed.':'Relationship saved.');setBefore('');setAfter('');}
   else setMessage('Relationship was not saved. Check that it does not create a cycle.');
  }catch{setMessage('Relationship save was not confirmed.');}finally{setBusy(false);}
 }
 return <details className="sl-disclosure"><summary>Reviewed prerequisite relationships ({edges?.length??0})</summary><div className="sl-stack">
  <p>Link objectives that genuinely need to be learned first. These are your reviewed relationships, not official curriculum dependencies. Unknown mastery never blocks study.</p>
  {!edges?<p role="status">Saved relationships require recovery before editing.</p>:<>
   {edges.length>0&&<ul>{edges.map(edge=>{
    const current=labels.has(edge.before)&&labels.has(edge.after);
    const assessment=current&&components?assessPrerequisites(edges,components,edge.after):null;
    return <li key={JSON.stringify([edge.before,edge.after])}><p>{labels.get(edge.before)??'Unavailable objective'} → {labels.get(edge.after)??'Unavailable objective'}</p>
     {!current?<p className="sl-help">Stale relationship: not used in readiness calculations.</p>:assessment&&<p className="sl-help">{assessment.unknown.length?'Not enough classified prerequisite evidence.':assessment.weak.length?'Review recommended for a prerequisite.':'No weak prerequisite identified from classified evidence.'}</p>}
     {save&&<Button variant="outline" disabled={busy} onClick={()=>void change(edge.before,edge.after,true)}>Remove relationship</Button>}
    </li>;
   })}</ul>}
   {save&&objectives.length>=2&&<><SelectField label="Learn first" options={options} value={before} onChange={setBefore}/><SelectField label="Needed for" options={options} value={after} onChange={setAfter}/><Button disabled={busy||!before||!after||before===after||!labels.has(before)||!labels.has(after)} onClick={()=>void change(before,after)}>Save reviewed relationship</Button></>}
  </>}
  {message&&<p role="status">{message}</p>}
 </div></details>;
}
