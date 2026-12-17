import {NativeButton} from '../../ui/native-controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {examPoints} from './exam-points-model';
import {gradeLabel} from './assessment-model';
import {assessmentDate,assessmentSubjectColor,type Assessment,type Sitting} from './legacy-assessment-display';
import {ReviewedSchoolPaper} from './ReviewedSchoolPaper';
import type {SavePlanner} from '../planner/PlannerWorkspace';
import type {createStudyAiJson} from '../../data/study-ai-json';
import {readStudyMaterials} from '../learning/study-materials';
import {markedExamCategories} from './marked-exam-model';
import {variant} from '../../site';
export function completedExam(a:Assessment){return a.group==='Exams'&&a.sittings.length>0&&a.sittings.every(s=>s.result!==null);}
export function ExamPeriodReview({snapshot,assessment:a,close,edit,openSchedule,openResult,request,savePractice}:{snapshot:LegacyStudySnapshot;request?:ReturnType<typeof createStudyAiJson>|undefined;savePractice?:SavePlanner|undefined;assessment:Assessment;close:()=>void;edit?:()=>void;openSchedule:()=>void;openResult?:(s:Sitting)=>void}){
 const points=variant==='lc'?examPoints(snapshot,a.id,true):null;
 const percentages=a.sittings.flatMap(s=>typeof s.result?.percent==='number'&&Number.isFinite(s.result.percent)&&s.result.percent>=0&&s.result.percent<=100?[{s,percent:s.result.percent}]:[]).sort((a,b)=>b.percent-a.percent);
 const average=percentages.length?Math.round(percentages.reduce((n,r)=>n+r.percent,0)/percentages.length*10)/10:null;
 const topics=a.sittings.flatMap(s=>s.topicOutcomes.map(t=>({...t,subject:s.subject}))).filter(t=>t.outcome!==null);
 const library=readStudyMaterials(snapshot);
 const materials=library?.materials.filter(m=>m.kind==='school-exam'&&m.edition==='assessment:'+a.id)??[];
 const questions=library?.questions.filter(q=>materials.some(m=>m.id===q.materialId))??[];
 const losses=markedExamCategories.map(c=>({label:c.label,marks:questions.flatMap(q=>q.losses).filter(l=>l.category===c.id).reduce((n,l)=>n+l.marks,0)})).filter(r=>r.marks>0);
 return <section className="parity-landing legacy-assessments exam-period-review" aria-label="Completed exam review">
 <NativeButton type="button" className="button ghost" onClick={close}>← Back to Tests and Exams</NativeButton>
 <div className="page-header"><div><h1>{a.name} · Results</h1><p className="muted">{assessmentDate(a.start)} – {assessmentDate(a.end,{day:'numeric',month:'short',year:'numeric'})} · All {a.sittings.length} results submitted</p></div><div className="row">{edit&&<NativeButton type="button" className="button" onClick={edit}>Edit exam details</NativeButton>}<NativeButton type="button" className="button" onClick={openSchedule}>View exam timetable</NativeButton></div></div>
 <div className="exam-review-metrics">{variant==='lc'&&<div className="card section"><span className="small">CAO points · best six</span><strong>{points?.status==='ready'?points.total:'—'}</strong><p className="small">{points?.status==='ready'?points.countedCount+' subjects counted · school-exam estimate':'LC grades and levels required for points'}</p></div>}<div className="card section"><span className="small">Average recorded percentage</span><strong>{average===null?'—':average+'%'}</strong><p className="small">{percentages.length} of {a.sittings.length} subjects have percentages</p></div><div className="card section"><span className="small">Results submitted</span><strong>{a.sittings.length}/{a.sittings.length}</strong><p className="small">You can edit any result below.</p></div></div>
 <section className="card section"><h2>Subject results</h2><div className="list">{a.sittings.map(s=>{const p=points?.rows.find(r=>r.id===s.subjectId);const percent=percentages.find(r=>r.s.key===s.key)?.percent;const attached=materials.filter(m=>m.subjectId===s.subjectId);return <div className="exam-review-subject" key={s.key}><div className="row exam-review-row"><strong><i style={{background:assessmentSubjectColor(snapshot,s.subjectId)}}/>{s.subject}</strong><span>{gradeLabel(s.result)}{p?.points!==null&&p?.points!==undefined?' · '+p.points+' pts'+(p.counted?' (counted)':''):''}</span>{openResult&&s.editable&&<NativeButton type="button" className="button" onClick={()=>openResult(s)}>Edit {s.subject} result</NativeButton>}</div>{percent!==undefined&&<div className="exam-review-track"><i style={{width:percent+'%',background:assessmentSubjectColor(snapshot,s.subjectId)}}/></div>}{typeof s.result?.notes==='string'&&s.result.notes&&<p className="small">{s.result.notes}</p>}{attached.map(m=><ReviewedSchoolPaper key={m.id} snapshot={snapshot} material={m} request={request} save={savePractice}/>)}</div>;})}</div></section>
 <div className="exam-review-columns"><section className="card section"><h2>What went well</h2>{percentages[0]?<p>Highest recorded percentage: <strong>{percentages[0].s.subject} · {percentages[0].percent}%</strong></p>:<p>No percentages recorded yet.</p>}{topics.filter(t=>t.outcome==='right').map(t=><p key={t.subject+t.id}>{t.subject} · {t.label}</p>)}</section><section className="card section"><h2>What to work on</h2>{percentages.length>1&&<p>Lowest recorded percentage: <strong>{percentages.at(-1)!.s.subject} · {percentages.at(-1)!.percent}%</strong></p>}{topics.filter(t=>t.outcome!=='right').map(t=><p key={t.subject+t.id}>{t.subject} · {t.label} ({t.outcome==='wrong'?'Incorrect':'Mixed'})</p>)}{losses.map(l=><p key={l.label}>{l.label} · {l.marks} marks lost in reviewed attachments</p>)}{!topics.some(t=>t.outcome!=='right')&&!losses.length&&<p className="small">Add topic feedback or attach marked papers for a more detailed review.</p>}</section></div>
 <p className="small">This review uses recorded results and confirmed feedback; it does not invent an exam grade or infer mastery from a percentage.</p>
 </section>;
}
