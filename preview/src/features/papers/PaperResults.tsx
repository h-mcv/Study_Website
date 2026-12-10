import {useEffect,useState} from 'react';
import {Button,SelectField,TextInput} from '../../ui/controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readClassRecords} from '../classes/class-records.ts';
import {gradeLabel} from '../assessments/assessment-model.ts';
import {GradeResultEditor} from '../assessments/GradeResultEditor';
import {readPaperResults,type PaperResultSave} from './paper-results.ts';
export function PaperResults({snapshot,subjectId,save,onPendingChange}:{snapshot:LegacyStudySnapshot;subjectId?:string;save?:PaperResultSave;onPendingChange?:((pending:boolean)=>void)|undefined}){
 const subjects=readClassRecords(snapshot);
 const [selected,setSelected]=useState(subjectId??subjects[0]?.id??'');
 const [year,setYear]=useState(String(new Date().getFullYear()-1));
 const [editing,setEditing]=useState<number|null>(null);
 useEffect(()=>{onPendingChange?.(editing!==null);return()=>onPendingChange?.(false);},[editing,onPendingChange]);
 const subject=subjects.find(s=>s.id===selected);
 const records=subject?readPaperResults(snapshot,subject.id):[];
 const yearNumber=Number(year);
 const existing=records.find(r=>r.year===editing);
 return <section className="sl-card sl-stack" aria-label="Past paper results"><h3>Past paper results</h3><p>Record the grade you calculated using the official marking scheme. One result is saved per subject and year, as on the original site.</p>
 {!subjectId&&<SelectField label="Result subject" options={subjects.map(s=>({id:s.id,label:s.name}))} value={selected} disabled={editing!==null} onChange={setSelected}/>}
 {!subject?<p>No available subject.</p>:<>
 <p>{subject.name} · {records.length} recorded {records.length===1?'year':'years'}</p>
 {records.map((r,index)=><div className="sl-row" key={r.year+':'+index}><strong>{r.year}</strong><span>{gradeLabel(r.result)}</span>{typeof r.result.notes==='string'&&r.result.notes&&<span>{r.result.notes}</span>}{save&&r.editable&&<Button variant="outline" disabled={editing!==null} onClick={()=>setEditing(r.year)}>Edit {r.year} result</Button>}{!r.editable&&<span role="status">Duplicate result — review saved data</span>}</div>)}
 {!records.length&&<p>No results recorded yet.</p>}
 {save&&editing===null&&<div className="sl-row"><TextInput label="Paper year" type="number" min={1900} max={2100} step={1} value={year} onChange={e=>setYear(e.target.value)}/><Button disabled={!Number.isInteger(yearNumber)||yearNumber<1900||yearNumber>2100||records.some(r=>r.year===yearNumber&&!r.editable)} onClick={()=>setEditing(yearNumber)}>Record result</Button></div>}
 {save&&editing!==null&&<GradeResultEditor key={subject.id+':'+editing} title={subject.name+' '+editing+' result'} result={existing?.result??null} save={result=>save({subjectId:subject.id,year:editing,result})} close={()=>setEditing(null)}/>}
 </>}
 {!save&&<p className="sl-help">Read-only saved records.</p>}{editing===null&&subjectId&&<a href="/past-papers">Browse exam papers and marking schemes</a>}
 </section>;
}
