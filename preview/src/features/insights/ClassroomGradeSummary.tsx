import type {LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {isRecord} from '../../data/legacy-snapshot';
import {googleGradeSummary,readGoogleGrades} from '../account/google-grades';
export function ClassroomGradeSummary({snapshot,subjectId}:{snapshot:LegacyStudySnapshot;subjectId?:string}){
 const rows=readGoogleGrades(snapshot).filter(row=>!subjectId||row.subjectId===subjectId);
 if(!rows.length)return null;
 const subjects=Array.isArray(snapshot.subjects)?snapshot.subjects.filter(isRecord):[];
 const groups=[...new Set(rows.map(row=>row.subjectId))].map(id=>({id,name:String(subjects.find(s=>s.id===id)?.name??'Former subject'),rows:rows.filter(row=>row.subjectId===id)}));
 return <section className="card section sl-stack" aria-label="Google Classroom assignment marks">
  <h3>Google Classroom assignment marks</h3>
  <p className="small">Imported teacher-returned assignment marks. Totals are weighted by available points and are separate from exam grades and CAO predictions.</p>
  {groups.map(group=>{const result=googleGradeSummary(group.rows);return <div key={group.id} className="sl-stack">
   {!subjectId&&<strong>{group.name}</strong>}
   <p>{result.percent?.toFixed(1)}% · {result.count} assignment{result.count===1?'':'s'} · {result.earned}/{result.maximum} points</p>
   <details><summary>View assignment marks</summary><div style={{maxHeight:240,overflowY:'auto'}}>{group.rows.map(row=><div className="topic-row" key={row.id}><span>{row.title}<br/><span className="small">Last updated {row.date}</span></span><strong>{row.earned}/{row.maximum}</strong></div>)}</div></details>
  </div>;})}
 </section>;
}
