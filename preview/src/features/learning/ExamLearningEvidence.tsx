import {useMemo} from 'react';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readExamEvidence} from './exam-evidence.ts';
export function ExamLearningEvidence({snapshot}:{snapshot:LegacyStudySnapshot}){
 const evidence=useMemo(()=>readExamEvidence(snapshot,Date.now()),[snapshot]);
 return <section className="sl-card sl-stack" aria-label="Exam marking evidence">
  <h3>Exam marking evidence</h3>
  <p>Estimated practice marks, with the original mark breakdown and archive context when available. These results do not prove independent examination transfer or predict an official grade.</p>
  {evidence.status==='unavailable'?<p>No readable exam marking history is available.</p>:<>
   <p>{evidence.results.length} classified marking results · {evidence.results.filter(row=>row.mark.archive).length} with archive context · {evidence.unclassified} older results without marking provenance.</p>
   {evidence.groups.length>0&&<div className="sl-table-scroll" role="region" aria-label="Exam marking evidence by topic"><table className="sl-data-table"><caption>Recorded AI-estimated marks by topic (includes repeated practice)</caption><thead><tr><th scope="col">Topic</th><th scope="col">Target year</th><th scope="col">Marks</th><th scope="col">Attempts</th><th scope="col">Archive-linked</th></tr></thead><tbody>{evidence.groups.slice(0,100).map(row=><tr key={JSON.stringify([row.subject,row.topic,row.targetYear])}><th scope="row">{row.subject} · {row.topic}</th><td>{row.targetYear}</td><td>{Math.round(row.earned*1000)/1000} / {Math.round(row.available*1000)/1000}</td><td>{row.attempts}</td><td>{row.archiveLinked}</td></tr>)}</tbody></table></div>}
   {evidence.results.slice(0,20).map(row=><details key={row.mark.attemptId} className="sl-disclosure"><summary>{row.topic} · {row.mark.earned}/{row.mark.max} · {new Date(row.at).toLocaleDateString('en-IE')} {row.mark.independence==='repeat'?' · repeat':''}</summary>
    {row.mark.archive&&<p>Selected archive paper: {row.mark.archive.paperYear} · {row.mark.archive.paperId.split('/').at(-1)} · marking scheme page {row.mark.archive.schemePage}</p>}
    <ul>{row.mark.points.map(point=><li key={point.criterion}>{point.criterion}: {point.awarded}/{point.available}</li>)}</ul>
   </details>)}
   {evidence.ignored>0&&<p role="status">{evidence.ignored} invalid or duplicate marking records excluded.</p>}
  </>}
 </section>;
}
