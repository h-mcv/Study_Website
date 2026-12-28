import {ClassroomGradeSummary} from './ClassroomGradeSummary';
import { useCallback,useContext, useEffect,useMemo, useState } from 'react';
import {ParityContext} from '../../parity/presentation';
import { type LegacyStudySnapshot } from '../../data/legacy-snapshot';
import { SelectField,Segmented } from '../../ui/controls';
import { LineChart } from '../../../design-system/react-ui/charts';
import { ScatterChart } from '../../../design-system/react-ui/scatter';
import { readLegacyInsights } from './legacy-insights';
import { LearningEvidence } from '../learning/LearningEvidence';
import { MaterialLearningEvidence } from '../learning/MaterialLearningEvidence';
import { ExamLearningEvidence } from '../learning/ExamLearningEvidence';
import { LegacyResultsInsights } from './LegacyResultsInsights';
import { variant } from '../../site';
import {ExamPrepHistory} from '../exam-prep/ExamPrepHistory';
import type {PracticeSection} from '../../workspace-navigation';
import type {ExamPrepSave} from '../exam-prep/exam-prep-history.ts';

import { findCourseSpec } from '../classes/course-catalogue';
import { readClassRecords } from '../classes/class-records';
import { CourseSpecView,type CheckCoverage } from '../classes/CourseSpecView';
import { type CourseSpecReader } from '../classes/course-spec-reader';
import { type CourseSpecImporter } from '../classes/course-spec-importer';

export function InsightsView({snapshot,courseSpecReader,courseSpecImporter,checkCoverage,saveExamPrep,onPracticePendingChange,onCoursePendingChange,practiceSection,viewRequest=0}:{snapshot:LegacyStudySnapshot;courseSpecReader?:CourseSpecReader;courseSpecImporter?:CourseSpecImporter;checkCoverage?:CheckCoverage;saveExamPrep?:ExamPrepSave;onPracticePendingChange?:((pending:boolean)=>void)|undefined;onCoursePendingChange?:((pending:boolean)=>void)|undefined;practiceSection?:PracticeSection|null|undefined;viewRequest?:number}){
 const parity=!!useContext(ParityContext);
 const panelClass=parity?'parity-landing parity-insights sl-stack':'sl-ui sl-tool sl-stack';
 const chartCard=parity?'card section sl-stack':'sl-card sl-stack';
 const [tab,setTab]=useState(practiceSection?'practice':'results'),[curriculumSubject,setCurriculumSubject]=useState('');
 const [practicePending,setPracticePending]=useState(false);
 const [coursePending,setCoursePending]=useState(false);
 const reportCourse=useCallback((pending:boolean)=>{setCoursePending(pending);onCoursePendingChange?.(pending);},[onCoursePendingChange]);
 useEffect(()=>{setTab(practiceSection?'practice':'results');},[practiceSection,viewRequest]);
 const reportPending=useCallback((pending:boolean)=>{setPracticePending(pending);onPracticePendingChange?.(pending);},[onPracticePendingChange]);
 const specs=useMemo(()=>readClassRecords(snapshot).flatMap(subject=>{const spec=findCourseSpec(subject.name);return spec?[{subject,spec}]:[];}),[snapshot]);
 const current=specs.find(item=>item.subject.id===curriculumSubject)??specs[0];
 const result=useMemo(()=>{try{return readLegacyInsights(snapshot);}catch{return null;}},[snapshot]);
 const [selected,setSelected]=useState('');
 const [source,setSource]=useState('');
 const tabs=<Segmented label="Insights workspace" options={[{id:'results',label:'Results'},{id:'practice',label:'Practice & mistakes'},{id:'learning',label:'Learning evidence'},...(variant==='lc'?[{id:'curriculum',label:'Course spec'}]:[])].map(option=>({...option,disabled:(practicePending&&option.id!=='practice')||(coursePending&&option.id!=='curriculum')}))} value={tab} onChange={value=>{if(!practicePending&&!coursePending)setTab(value);}}/>;
 if(tab==='learning')return <section className={panelClass} aria-label="Saved study insights">{tabs}<LearningEvidence snapshot={snapshot}/><ExamLearningEvidence snapshot={snapshot}/><MaterialLearningEvidence snapshot={snapshot}/></section>;
 if(tab==='practice')return <section className={panelClass} aria-label="Saved study insights">{tabs}<ExamPrepHistory snapshot={snapshot} onPendingChange={reportPending} {...(saveExamPrep?{save:saveExamPrep}:{})}/></section>;
 if(variant==='lc'&&tab==='curriculum')return <section className={panelClass} aria-label="Saved study insights"><h3>Course specification insights</h3>{tabs}{current?<><SelectField label="Curriculum subject" options={specs.map(({subject})=>({id:subject.id,label:subject.name}))} value={current.subject.id} disabled={coursePending} onChange={setCurriculumSubject}/><CourseSpecView onPendingChange={reportCourse} key={current.subject.id} spec={current.spec} subjectId={current.subject.id} snapshot={snapshot} {...(courseSpecReader?{reader:courseSpecReader}:{})} {...(courseSpecImporter?{importer:courseSpecImporter}:{})} {...(checkCoverage?{checkCoverage}:{})}/></>:<p>No archived specification matches your active subjects.</p>}</section>;
 // Reached from a practice section, Results keeps the switcher so the other tabs stay one click away.
 if(parity)return <>{practiceSection&&<div className={panelClass}>{tabs}</div>}<LegacyResultsInsights result={result} snapshot={snapshot}/><ClassroomGradeSummary snapshot={snapshot}/></>;
 if(!result)return <section>{tabs}<p role="status">Saved results could not be read safely.</p></section>;
 const subjects=[...new Map(result.observations.map(row=>[row.subjectId,row.subject]))];
 const subject=subjects.some(([id])=>id===selected)?selected:'';
 const filtered=result.observations.filter(row=>(!subject||row.subjectId===subject)&&(!source||row.source===source));
 const recent=filtered.slice(-500);
 const trend=[...new Map(recent.map(row=>[row.subjectId,row.subject]))].map(([id,label])=>({id,label,markers:true,points:recent.flatMap((row,i)=>row.subjectId===id?[{x:i+1,y:row.percent}]:[])}));
 const pairs=filtered.filter(row=>row.source==='exam'&&row.loggedMinutes!==null).slice(-1000);
 return <section className={panelClass} aria-label="Saved study insights">
  {parity?<div className="page-header"><p className="muted">Trends from your own logged data — the more you use the app, the more useful this becomes.</p></div>:<h3>Insights from your saved results</h3>}{tabs}
  {!parity&&<p>Read-only projection of the opened study snapshot. Results are not predictions; grade-band midpoints are labelled as estimates.</p>}
  {variant==='lc'&&<div className={chartCard}>
   {parity?<h2>CAO trajectory over time</h2>:<h4>CAO trajectory over time</h4>}
   {result.cao.length>=2?<LineChart title="Recorded mock and LC points" series={[{id:'cao',label:'Recorded points',markers:true,points:result.cao.slice(-500).map((row,i)=>({x:i+1,y:row.points}))}]}/>:<p className={parity?'empty':undefined}>{parity?'Log complete results from at least 2 mocks/exams to see this.':'Log complete results from at least two eligible exams to see a trajectory.'}</p>}
   {result.cao.length>0&&<details open={!parity}><summary>View recorded CAO totals</summary><div className="sl-table-scroll"><table className="sl-data-table"><caption>Recorded CAO-style totals</caption><thead><tr><th>Date</th><th>Exam</th><th>Points</th><th>Eligible sittings</th></tr></thead><tbody>{result.cao.slice(-500).map(row=><tr key={row.id}><td>{row.date}</td><td>{row.label}</td><td>{row.points}</td><td>{row.eligible}</td></tr>)}</tbody></table></div></details>}
   <p className="sl-help">Uses the original app's stored LC grade-to-points calculation, including its Maths bonus. Fewer than six eligible sittings are a partial total, not a CAO prediction. Incomplete or ambiguous exam records excluded: {result.unavailableCao}.</p>
  </div>}
  <div className="planner-fields"><SelectField label="Results subject" options={[{id:'',label:'All subjects'},...subjects.map(([id,label])=>({id,label}))]} value={subject} onChange={setSelected}/><SelectField label="Results source" options={[{id:'',label:'All recorded results'},{id:'exam',label:'Exams'},{id:'paper',label:'Past papers'}]} value={source} onChange={setSource}/></div>
  <div className={chartCard}>
   {parity?<h2>Subject results over time</h2>:<h4>Subject results over time</h4>}
   {recent.length===0?<p className={parity?'empty':undefined}>{parity&&!subject&&!source?'Log some exam or past-paper results to see this.':'No recorded results for this selection.'}</p>:trend.length>12?<p>Select a subject to view its trend. The shared chart supports up to 12 series.</p>:<LineChart title="Recorded percentages and grade-band estimates" series={trend} inspectable/>}
   <p className="sl-help">The horizontal axis is the chronological observation number; the table gives dates. Estimated past-paper dates use the original app's 30 June fallback when no date was saved.</p>
   <details open={!parity}><summary>View recorded results ({recent.length})</summary><div className="sl-table-scroll"><table className="sl-data-table"><caption>Recorded results ({recent.length} shown)</caption><thead><tr><th>#</th><th>Date</th><th>Subject</th><th>Result</th><th>Source</th></tr></thead><tbody>{recent.map((row,i)=><tr key={row.id}><td>{i+1}</td><td>{row.date}{row.dateEstimated?' (estimated)':''}</td><td>{row.subject}</td><td>{row.percent}%{row.estimated?' (band estimate)':''}</td><td>{row.label}</td></tr>)}</tbody></table></div></details>
   {filtered.length>500&&<p>Showing the latest 500 of {filtered.length} results. Filter by subject or source for a narrower view.</p>}
  </div>
  <div className={chartCard}>{parity?<h2>Study time vs results</h2>:<h4>Study time vs results</h4>}
   {pairs.length>=3?<ScatterChart title="Logged minutes vs recorded percentage" points={pairs.map(row=>({id:row.id,x:row.loggedMinutes,y:row.percent,group:row.subject,label:row.label+' · '+row.date}))}/>:<p className={parity?'empty':undefined}>{parity?'Need a few more logged results with study history behind them.':'Need at least three recorded exam results with readable study history.'}</p>}
   <p className="sl-help">Preserves the original inclusive 21-day look-back window. Only logged study items are counted; zero logged minutes does not mean no study occurred. This is not evidence that study time causes a particular result.</p>
  </div>
  <ClassroomGradeSummary snapshot={snapshot}/>
  {result.ignored>0&&<p role="status">{result.ignored} incomplete or invalid records excluded.</p>}
 </section>;
}
