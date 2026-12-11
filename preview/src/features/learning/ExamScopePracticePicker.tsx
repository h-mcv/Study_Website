import {useState} from 'react';
import {Button,Checkbox,SelectField} from '../../ui/controls';
import type {PlannerData} from '../planner/planner-model';
export function ExamScopePracticePicker({data,subjectId,onStart}:{data:PlannerData;subjectId:string;onStart:(sectionIds:string[])=>boolean}){
 const chapters=data.learningCoverage?.chapters.filter(c=>c.subjectId===subjectId&&c.sections.some(s=>s.status==='covered'))??[];
 const [chapterId,setChapterId]=useState(chapters[0]?.id??''),[selected,setSelected]=useState<string[]>([]),[message,setMessage]=useState('');
 const covered=chapters.flatMap(c=>c.sections.filter(s=>s.status==='covered'));
 const valid=selected.filter(id=>covered.some(s=>s.id===id));
 const chapter=chapters.find(c=>c.id===chapterId);
 if(!chapters.length)return <p className="sl-help">Confirm the chapters and sections you have covered before selecting a reviewed exam question.</p>;
 return <section className="sl-card sl-stack" aria-label="Exam scope practice">
 <h5>Find a reviewed practice question</h5>
 <p>Select the covered sections that your teacher has included in this assessment. The engine will choose a suitable question from your reviewed library that fits the remaining time. It does not infer the examination scope.</p>
 <SelectField label="Choose chapter" value={chapterId} options={chapters.map(c=>({id:c.id,label:c.title+' · '+c.book}))} onChange={v=>{setChapterId(v);setMessage('');}}/>
 {chapter?.sections.filter(s=>s.status==='covered').map(s=><Checkbox key={s.id} label={s.title} checked={valid.includes(s.id)} disabled={!valid.includes(s.id)&&valid.length>=100} onChange={checked=>{setSelected(checked?[...valid,s.id]:valid.filter(id=>id!==s.id));setMessage('');}}/>)}
 <p>{valid.length} covered section{valid.length===1?'':'s'} selected across chapters.</p>
 {valid.length>0&&<Button variant="outline" onClick={()=>{setSelected([]);setMessage('');}}>Clear selection</Button>}
 <Button disabled={!valid.length} onClick={()=>{if(!onStart(valid))setMessage('No eligible reviewed question fits these sections and the remaining time. Choose other confirmed sections or use your own materials.');}}>Start a reviewed question from my exam scope</Button>
 {message&&<p role="status">{message}</p>}
 <p className="sl-help">Previous marks and solutions are not shown before the attempt. Select only assessment material that has actually been covered.</p>
 </section>;
}
